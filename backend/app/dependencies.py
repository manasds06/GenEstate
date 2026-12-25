"""
GenEstate - FastAPI Dependencies

Reusable dependency injection functions for routes.
These are the "gates" that every protected endpoint passes through.

Usage in routers:
    @router.post("/generate", dependencies=[Depends(check_credits(1))])
    async def generate_listing(
        user: User = Depends(get_current_user),
        db: AsyncSession = Depends(get_db, scope="function"),
    ):
        ...
"""

import asyncio
import logging
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from supabase_auth.errors import AuthApiError

from app.config import get_settings
from app.database import get_db
from app.models.user import User
from app.services.supabase_auth import verifier

logger = logging.getLogger("genestate.dependencies")
settings = get_settings()

STARTER_CREDITS = 50


async def get_or_create_user(
    db: AsyncSession, user_id: UUID, email: str, full_name: str | None = None
) -> User:
    """
    Return the local row for a Supabase account, creating it on first sight.
    ON CONFLICT makes two simultaneous first requests safe.
    """
    user = await db.get(User, user_id)
    if user:
        return user
    await db.execute(
        insert(User)
        .values(id=user_id, email=email, full_name=full_name, credits=STARTER_CREDITS)
        .on_conflict_do_nothing(index_elements=[User.id])
    )
    return (await db.execute(select(User).where(User.id == user_id))).scalar_one()


# =============================================================================
# 1. AUTHENTICATION — get_current_user
# =============================================================================

async def get_current_user(
    request: Request,
    db: AsyncSession = Depends(get_db, scope="function"),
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

    token = auth_header.removeprefix("Bearer ").strip()

    # -------------------------------------------------------------------------
    # Step 2: Verify token via Supabase Auth API
    # -------------------------------------------------------------------------
    try:
        auth_user = await asyncio.to_thread(verifier().auth.get_user, token)
    except Exception as e:
        # Supabase being down is not a bad token: a 401 would sign the user out.
        if not isinstance(e, AuthApiError) or (e.status or 0) >= 500:
            logger.error(f"Auth service unavailable: {type(e).__name__}: {e}")
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="The sign-in service is unavailable right now. Please try again shortly.",
            )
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

    return await get_or_create_user(db, user_uuid, user_email)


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
        db: AsyncSession = Depends(get_db, scope="function"),
    ) -> None:
        """
        Inner dependency that checks/deducts credits for the current user.
        Raises 402 Payment Required if insufficient balance.
        """
        # Agency tier gets unlimited credits
        if user.subscription_tier == "agency":
            logger.info(
                f"💳 Credit gate: {user.id} | "
                f"cost={required_credits} | "
                f"tier=agency | status=PASS (unlimited)"
            )
            return None

        # Check and deduct in one statement, so parallel requests cannot spend
        # the same credits. If the request then fails, get_db rolls this back.
        result = await db.execute(
            update(User)
            .where(User.id == user.id, User.credits >= required_credits)
            .values(credits=User.credits - required_credits)
        )
        await db.refresh(user)
        if result.rowcount == 0:
            logger.warning(
                f"💳 Credit gate: {user.id} | cost={required_credits} | "
                f"balance={user.credits} | status=DENIED"
            )
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail=(
                    f"Not enough credits. This costs {required_credits} "
                    f"credit{'s' if required_credits != 1 else ''} and you have {user.credits}."
                ),
            )

        logger.info(
            f"💳 Credit gate: {user.id} | "
            f"cost={required_credits} | "
            f"balance={user.credits} (was {user.credits + required_credits}) | "
            f"status=PASS"
        )
        return None

    return _verify_credits


# =============================================================================
# 3. ADMIN GATE — require_admin
# =============================================================================

async def require_admin(user: User = Depends(get_current_user)) -> User:
    """
    Allow only the accounts in ADMIN_EMAILS. The knowledge base and market data
    feed every user's generated copy, so ordinary accounts must not change them.
    """
    if user.email.lower() not in {e.lower() for e in settings.ADMIN_EMAILS}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This area is for administrators.",
        )
    return user
