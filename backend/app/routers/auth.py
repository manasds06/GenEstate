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

import asyncio
import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.ext.asyncio import AsyncSession
from supabase_auth.errors import AuthApiError, AuthWeakPasswordError

from app.database import get_db
from app.dependencies import get_current_user, get_or_create_user
from app.models.user import User
from app.services.supabase_auth import new_auth_client

logger = logging.getLogger("genestate.routers.auth")

CONFIRM_MESSAGE = "Account created! Please check your email to confirm your account, then log in."


def _unavailable(e: Exception) -> HTTPException:
    """Supabase unreachable or broken: say so instead of blaming the password."""
    logger.error(f"Auth service unavailable: {type(e).__name__}: {e}")
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="The sign-in service is unavailable right now. Please try again shortly.",
    )


def _is_outage(e: Exception) -> bool:
    return not isinstance(e, (AuthApiError, AuthWeakPasswordError)) or (e.status or 0) >= 500


def _user_dict(user: User) -> dict:
    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "credits": user.credits,
        "subscription_tier": user.subscription_tier,
    }

router = APIRouter(
    prefix="/api/v1/auth",
    tags=["Authentication"],
)


# =============================================================================
# Request / Response Models
# =============================================================================

class SignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=72)
    full_name: str | None = Field(default=None, max_length=255)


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
    db: AsyncSession = Depends(get_db, scope="function"),
):
    """
    Register a new user via Supabase Auth and create a local User row.

    If Supabase has email confirmation enabled, the response will NOT
    include tokens — the user must confirm their email first, then log in.
    """
    try:
        auth_response = await asyncio.to_thread(new_auth_client().auth.sign_up, {
            "email": request.email,
            "password": request.password,
            "options": {"data": {"full_name": request.full_name or ""}},
        })
    except Exception as e:
        if _is_outage(e):
            raise _unavailable(e)
        logger.warning(f"Signup rejected: {e}")
        if getattr(e, "status", None) == 429:
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS,
                                "Too many sign-up attempts. Please wait a few minutes and try again.")
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Registration failed: {e.message}")

    account = auth_response.user
    if not account:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Registration failed. Please try again.")

    if not auth_response.session:
        # Email confirmation is on. The local row is created at first login: for an
        # address that is already registered, Supabase returns a made-up user here
        # so that sign-up cannot be used to find out who has an account.
        return SignupResponse(
            message=CONFIRM_MESSAGE,
            requires_confirmation=True,
            user={"email": request.email},
        )

    user = await get_or_create_user(db, UUID(str(account.id)), account.email, request.full_name)
    logger.info(f"✅ New user registered: id={user.id}")
    return SignupResponse(
        message="Account created successfully!",
        access_token=auth_response.session.access_token,
        refresh_token=auth_response.session.refresh_token,
        user=_user_dict(user),
    )


@router.post(
    "/login",
    response_model=AuthResponse,
    summary="Authenticate user",
)
async def login(
    request: LoginRequest,
    db: AsyncSession = Depends(get_db, scope="function"),
):
    """
    Log in a user via Supabase Auth and return tokens.

    If the user doesn't have a local User row yet (e.g., signed up
    directly through Supabase dashboard), we create one on first login.
    """
    try:
        auth_response = await asyncio.to_thread(new_auth_client().auth.sign_in_with_password, {
            "email": request.email,
            "password": request.password,
        })
    except Exception as e:
        if _is_outage(e):
            raise _unavailable(e)
        logger.warning(f"Login rejected: {e}")
        if getattr(e, "code", None) == "email_not_confirmed":
            raise HTTPException(status.HTTP_401_UNAUTHORIZED,
                                "Please confirm your email first, using the link we sent you.")
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password.")

    account, session = auth_response.user, auth_response.session
    if not account or not session:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password.")

    user = await get_or_create_user(
        db, UUID(str(account.id)), account.email, account.user_metadata.get("full_name") or None)
    return AuthResponse(access_token=session.access_token,
                        refresh_token=session.refresh_token, user=_user_dict(user))


@router.post(
    "/refresh",
    response_model=AuthResponse,
    summary="Refresh access token",
)
async def refresh_token(
    request: RefreshRequest,
    db: AsyncSession = Depends(get_db, scope="function"),
):
    """Refresh an expired access token using a refresh token."""
    try:
        auth_response = await asyncio.to_thread(
            new_auth_client().auth.refresh_session, request.refresh_token)
    except Exception as e:
        if _is_outage(e):
            raise _unavailable(e)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Your session has expired. Please log in again.")

    account, session = auth_response.user, auth_response.session
    if not account or not session:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Your session has expired. Please log in again.")

    user = await get_or_create_user(db, UUID(str(account.id)), account.email)
    return AuthResponse(access_token=session.access_token,
                        refresh_token=session.refresh_token, user=_user_dict(user))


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
