"""
GenEstate — Dashboard Schemas

Pydantic response models for the Dashboard feature.
"""

from datetime import datetime

from pydantic import BaseModel


class RecentListing(BaseModel):
    id: str
    address: str
    price: int
    style: str | None
    created_at: datetime


class DashboardStats(BaseModel):
    total_listings: int
    credits_remaining: int
    credits_used: int
    subscription_tier: str
    recent_listings: list[RecentListing]
