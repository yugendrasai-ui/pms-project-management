"""Add priority column to notifications

Revision ID: 0004_notification_priority
Revises: 0003_multi_assignees_and_remarks
Create Date: 2026-12-05 18:18:00
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0004_notification_priority"
down_revision: Union[str, None] = "0003_multi_assignees_and_remarks"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "notifications",
        sa.Column("priority", sa.String(length=24), nullable=False, server_default="Medium"),
    )


def downgrade() -> None:
    op.drop_column("notifications", "priority")
