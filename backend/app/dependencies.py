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
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User

logger = logging.getLogger("genestate.dependencies")


# =============================================================================
# 1. AUTHENTICATION — get_current_user
# =============================================================================

async def get_current_user(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    Extract and validate the current user from the request.

    CURRENT BEHAVIOR (Stub):
        Returns a mock user for development. No auth required.

    FUTURE BEHAVIOR:
        1. Extract JWT from Authorization header (Bearer token)
        2. Verify token with Supabase Auth
        3. Look up User record by Supabase Auth UID
        4. Raise 401 if token invalid or user not found

    TODO:
        - Integrate Supabase Auth JWT verification
        - Add token expiry checking
        - Add role-based access (admin vs. standard user)

    Returns:
        User: The authenticated user's database record.

    Raises:
        HTTPException 401: If authentication fails (future).
    """
    # -------------------------------------------------------------------------
    # STUB: Return a mock user for development
    # Remove this block when Supabase Auth is integrated
    # -------------------------------------------------------------------------
    mock_user = User(
        id=UUID("00000000-0000-0000-0000-000000000001"),
        email="dev@genestate.io",
        full_name="Dev User",
        credits=999,
    )
    logger.debug("🔓 Auth stub: returning mock user (dev@genestate.io)")
    return mock_user
    # -------------------------------------------------------------------------
    # END STUB
    # -------------------------------------------------------------------------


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

    CURRENT BEHAVIOR:
        Pass-through — always allows the request. Logs the credit cost.

    FUTURE BEHAVIOR:
        1. Check user.credits >= required_credits
        2. If insufficient: raise 402 Payment Required
        3. If sufficient: deduct credits and proceed
        4. On route failure: refund credits (compensation pattern)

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
        """
        # ---------------------------------------------------------------------
        # STUB: Pass-through for development
        # TODO: Implement actual credit check and deduction
        #
        # Future implementation:
        #   if user.credits < required_credits:
        #       raise HTTPException(
        #           status_code=status.HTTP_402_PAYMENT_REQUIRED,
        #           detail={
        #               "error": "Insufficient credits",
        #               "required": required_credits,
        #               "available": user.credits,
        #               "purchase_url": "/billing/credits",
        #           },
        #       )
        #
        #   # Deduct credits
        #   user.credits -= required_credits
        #   db.add(user)
        #   await db.flush()
        # ---------------------------------------------------------------------

        logger.info(
            f"💳 Credit gate: {user.email} | "
            f"cost={required_credits} | "
            f"balance={user.credits} | "
            f"status=PASS (stub)"
        )
        return None

    return _verify_credits
