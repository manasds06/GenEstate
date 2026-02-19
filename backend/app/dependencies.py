"""
GenEstate - FastAPI Dependencies

Reusable dependency injection functions for routes.
These are the "gates" that every protected endpoint passes through.

Usage in routers:
    @router.post("/generate", dependencies=[Depends(check_credits(1))])
    async def generate_listing(
        user: User = Depends(get_current_user),
        db: AsyncSession = Depends(get_db),
    ):
        ...
"""

import logging
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from supabase import create_client

from app.config import get_settings
from app.database import get_db
from app.models.user import User

logger = logging.getLogger("genestate.dependencies")
settings = get_settings()

# Shared Supabase client for token verification
_supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)


# =============================================================================
# 1. AUTHENTICATION — get_current_user
# =============================================================================

async def get_current_user(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    Extract and validate the current user from the request.

    Uses Supabase's auth.get_user() to verify the JWT — this is more
    reliable than manual JWT decoding because it validates against
    Supabase's auth server directly.

    Returns:
        User: The authenticated user's database record.

    Raises:
        HTTPException 401: If authentication fails.
    """
    # -------------------------------------------------------------------------
    # Step 1: Extract token from header
    # -------------------------------------------------------------------------
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization header. Expected: Bearer <token>",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = auth_header.split("Bearer ")[1].strip()

    # -------------------------------------------------------------------------
    # Step 2: Verify token via Supabase Auth API
    # -------------------------------------------------------------------------
    try:
        auth_user = _supabase.auth.get_user(token)
    except Exception as e:
        logger.warning(f"Token verification failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not auth_user or not auth_user.user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = auth_user.user.id
    user_email = auth_user.user.email or ""

    # -------------------------------------------------------------------------
    # Step 3: Look up user by Supabase UID
    # -------------------------------------------------------------------------
    try:
        user_uuid = UUID(user_id) if isinstance(user_id, str) else user_id
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user identifier in token.",
        )

    result = await db.execute(
        select(User).where(User.id == user_uuid)
    )
    user = result.scalar_one_or_none()

    if not user:
        # User authenticated with Supabase but no local row yet
        # Auto-create one (handles edge case of direct Supabase signups)
        user = User(
            id=user_uuid,
            email=user_email,
            credits=50,
        )
        db.add(user)
        await db.flush()
        logger.info(f"🆕 Auto-created User row for {user_email} on first authenticated request")

    return user


# =============================================================================
# 2. CREDIT GATE — check_credits
# =============================================================================

def check_credits(required_credits: int):
    """
    Factory that creates a dependency to verify a user has enough credits.

    This uses a closure pattern so you can parameterize the credit cost
    per-route:

        @router.post("/stage", dependencies=[Depends(check_credits(20))])
        @router.post("/generate", dependencies=[Depends(check_credits(1))])

    Args:
        required_credits: Number of credits this operation costs.

    Returns:
        A FastAPI dependency function.
    """

    async def _verify_credits(
        user: User = Depends(get_current_user),
        db: AsyncSession = Depends(get_db),
    ) -> None:
        """
        Inner dependency that checks/deducts credits for the current user.
        Raises 402 Payment Required if insufficient balance.
        """
        # Agency tier gets unlimited credits
        if user.subscription_tier == "agency":
            logger.info(
                f"💳 Credit gate: {user.email} | "
                f"cost={required_credits} | "
                f"tier=agency | status=PASS (unlimited)"
            )
            return None

        # Check balance
        if user.credits < required_credits:
            logger.warning(
                f"💳 Credit gate: {user.email} | "
                f"cost={required_credits} | "
                f"balance={user.credits} | "
                f"status=DENIED"
            )
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail=(
                    f"Insufficient credits. This action costs {required_credits} "
                    f"credit{'s' if required_credits != 1 else ''}, "
                    f"but you only have {user.credits}. "
                    f"Please upgrade your plan or purchase more credits."
                ),
            )

        # Deduct credits
        user.credits -= required_credits
        db.add(user)
        await db.flush()

        logger.info(
            f"💳 Credit gate: {user.email} | "
            f"cost={required_credits} | "
            f"balance={user.credits} (was {user.credits + required_credits}) | "
            f"status=PASS"
        )
        return None

    return _verify_credits
