"""
GenEstate - User Model

Core user model for authentication, credit-based billing, and Stripe integration.
Each user has a credit balance that gates access to AI features.

Credit Costs (planned):
    - Listing Generation:   1 credit
    - Virtual Staging:      20 credits
    - CMA Report:           5 credits
    - Market Analysis:      3 credits

Subscription Tiers:
    - free:   50 starting credits, basic access
    - pro:    500 credits/month, priority generation
    - agency: Unlimited credits, team features, white-label
"""

import enum
import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, Enum, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class SubscriptionTier(str, enum.Enum):
    """User subscription tiers for monetization."""
    FREE = "free"
    PRO = "pro"
    AGENCY = "agency"


class User(Base):
    """
    GenEstate user account.

    Linked to Supabase Auth — the `id` will match the Supabase Auth UID
    once we wire up authentication. For now, it's a standalone record.

    Attributes:
        id:                  UUID matching Supabase Auth UID
        email:               User's email address (unique)
        full_name:           Display name
        stripe_customer_id:  Stripe customer ID for payment processing
        subscription_tier:   Current plan (free, pro, agency)
        credits:             Current credit balance for AI feature usage
        created_at:          Account creation timestamp
        updated_at:          Last modification timestamp
    """

    __tablename__ = "users"

    # Primary key — will match Supabase Auth UID
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    # Account info
    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        nullable=False,
        index=True,
    )
    full_name: Mapped[str] = mapped_column(
        String(255),
        nullable=True,
    )

    # -------------------------------------------------------------------------
    # Billing & Monetization (Stripe-ready)
    # -------------------------------------------------------------------------

    # Stripe customer ID — populated when user first initiates payment
    # Index for fast lookup during webhook processing
    stripe_customer_id: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
        index=True,
        unique=True,
    )

    # Subscription tier controls feature access and credit allotments
    subscription_tier: Mapped[str] = mapped_column(
        String(20),
        default=SubscriptionTier.FREE.value,
        server_default=SubscriptionTier.FREE.value,
        nullable=False,
    )

    # Credit system
    # New users start with 50 free credits
    credits: Mapped[int] = mapped_column(
        Integer,
        default=50,
        server_default="50",
        nullable=False,
    )

    # Tracks the starting balance so credits_used = initial_credits - credits
    # Updated when credits are purchased or a subscription tier changes
    initial_credits: Mapped[int] = mapped_column(
        Integer,
        default=50,
        server_default="50",
        nullable=False,
    )

    # Timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    def __repr__(self) -> str:
        return (
            f"<User(id={self.id}, email={self.email}, "
            f"tier={self.subscription_tier}, credits={self.credits})>"
        )
