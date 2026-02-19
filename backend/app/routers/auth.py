"""
GenEstate — Auth Router

Handles user registration, login, token refresh, and profile retrieval.
Supabase Auth does the heavy lifting — we proxy calls and maintain
our own User table for credits/billing.

Endpoints:
    POST /api/v1/auth/signup  — register a new user
    POST /api/v1/auth/login   — authenticate and return tokens
    POST /api/v1/auth/refresh — refresh an expired access token
    GET  /api/v1/auth/me      — return current user profile + credits
"""

import logging

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from supabase import create_client

from app.config import get_settings
from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User

logger = logging.getLogger("genestate.routers.auth")
settings = get_settings()

# Initialize Supabase client for auth operations
supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)

router = APIRouter(
    prefix="/api/v1/auth",
    tags=["Authentication"],
)


# =============================================================================
# Request / Response Models
# =============================================================================

class SignupRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str | None = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class AuthResponse(BaseModel):
    access_token: str
    refresh_token: str
    user: dict


class SignupResponse(BaseModel):
    """Response for signup — may or may not include tokens depending on email confirmation."""
    message: str
    requires_confirmation: bool = False
    access_token: str | None = None
    refresh_token: str | None = None
    user: dict


class UserProfile(BaseModel):
    id: str
    email: str
    full_name: str | None
    subscription_tier: str
    credits: int


# =============================================================================
# ENDPOINTS
# =============================================================================

@router.post(
    "/signup",
    response_model=SignupResponse,
    summary="Register a new user",
    status_code=status.HTTP_201_CREATED,
)
async def signup(
    request: SignupRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Register a new user via Supabase Auth and create a local User row.

    If Supabase has email confirmation enabled, the response will NOT
    include tokens — the user must confirm their email first, then log in.
    """
    try:
        # Step 1: Register with Supabase Auth
        auth_response = supabase.auth.sign_up({
            "email": request.email,
            "password": request.password,
            "options": {
                "data": {
                    "full_name": request.full_name or "",
                },
            },
        })

        if not auth_response.user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Registration failed. Email may already be in use.",
            )

        supabase_uid = auth_response.user.id

        # Step 2: Create local User row (or find existing)
        existing = await db.execute(
            select(User).where(User.id == supabase_uid)
        )
        user = existing.scalar_one_or_none()

        if not user:
            user = User(
                id=supabase_uid,
                email=request.email,
                full_name=request.full_name,
                credits=50,  # Starter credits
            )
            db.add(user)
            await db.flush()

        logger.info(f"✅ New user registered: {request.email} (id={supabase_uid})")

        # Step 3: Check if session exists (no session = email confirmation required)
        if auth_response.session:
            return SignupResponse(
                message="Account created successfully!",
                requires_confirmation=False,
                access_token=auth_response.session.access_token,
                refresh_token=auth_response.session.refresh_token,
                user={
                    "id": str(user.id),
                    "email": user.email,
                    "full_name": user.full_name,
                    "credits": user.credits,
                    "subscription_tier": user.subscription_tier,
                },
            )
        else:
            # Email confirmation is enabled — no session yet
            return SignupResponse(
                message="Account created! Please check your email to confirm your account, then log in.",
                requires_confirmation=True,
                user={
                    "id": str(user.id),
                    "email": user.email,
                },
            )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Signup failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Registration failed: {str(e)}",
        )


@router.post(
    "/login",
    response_model=AuthResponse,
    summary="Authenticate user",
)
async def login(
    request: LoginRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Log in a user via Supabase Auth and return tokens.

    If the user doesn't have a local User row yet (e.g., signed up
    directly through Supabase dashboard), we create one on first login.
    """
    try:
        # Authenticate with Supabase
        auth_response = supabase.auth.sign_in_with_password({
            "email": request.email,
            "password": request.password,
        })

        if not auth_response.user or not auth_response.session:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )

        supabase_uid = auth_response.user.id

        # Ensure local User row exists
        existing = await db.execute(
            select(User).where(User.id == supabase_uid)
        )
        user = existing.scalar_one_or_none()

        if not user:
            # First login — create User row
            user = User(
                id=supabase_uid,
                email=request.email,
                full_name=auth_response.user.user_metadata.get("full_name", ""),
                credits=50,
            )
            db.add(user)
            await db.flush()
            logger.info(f"🆕 Created User row on first login: {request.email}")

        logger.info(f"🔓 Login successful: {request.email}")

        return AuthResponse(
            access_token=auth_response.session.access_token,
            refresh_token=auth_response.session.refresh_token,
            user={
                "id": str(user.id),
                "email": user.email,
                "full_name": user.full_name,
                "credits": user.credits,
                "subscription_tier": user.subscription_tier,
            },
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Login failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )


@router.post(
    "/refresh",
    response_model=AuthResponse,
    summary="Refresh access token",
)
async def refresh_token(
    request: RefreshRequest,
    db: AsyncSession = Depends(get_db),
):
    """Refresh an expired access token using a refresh token."""
    try:
        auth_response = supabase.auth.refresh_session(request.refresh_token)

        if not auth_response.user or not auth_response.session:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired refresh token.",
            )

        supabase_uid = auth_response.user.id

        existing = await db.execute(
            select(User).where(User.id == supabase_uid)
        )
        user = existing.scalar_one_or_none()

        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User account not found.",
            )

        return AuthResponse(
            access_token=auth_response.session.access_token,
            refresh_token=auth_response.session.refresh_token,
            user={
                "id": str(user.id),
                "email": user.email,
                "full_name": user.full_name,
                "credits": user.credits,
                "subscription_tier": user.subscription_tier,
            },
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Token refresh failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token refresh failed.",
        )


@router.get(
    "/me",
    response_model=UserProfile,
    summary="Get current user profile",
)
async def get_me(
    user: User = Depends(get_current_user),
):
    """Return the authenticated user's profile, credits, and subscription tier."""
    return UserProfile(
        id=str(user.id),
        email=user.email,
        full_name=user.full_name,
        subscription_tier=user.subscription_tier,
        credits=user.credits,
    )
