"""Add task_assignees join table and reassignment_remarks column

Revision ID: 0003_multi_assignees_and_remarks
Revises: 0002_notifications
Create Date: 2026-12-05 14:30:00
"""
from datetime import datetime, timezone
from typing import Sequence, Union
import uuid

from alembic import op
import sqlalchemy as sa


revision: str = "0003_multi_assignees_and_remarks"
down_revision: Union[str, None] = "0002_notifications"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "tasks",
        sa.Column("reassignment_remarks", sa.Text(), nullable=False, server_default=""),
    )
    op.create_table(
        "task_assignees",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("task_id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("assigned_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["task_id"], ["tasks.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("task_id", "user_id", name="uq_task_assignee_task_user"),
    )
    op.create_index("ix_task_assignees_user_task", "task_assignees", ["user_id", "task_id"], unique=False)

    conn = op.get_bind()
    rows = conn.execute(sa.text("SELECT id, assignee_id FROM tasks WHERE assignee_id IS NOT NULL")).fetchall()
    now = datetime.now(timezone.utc)
    for task_id, assignee_id in rows:
        conn.execute(
            sa.text(
                "INSERT INTO task_assignees (id, task_id, user_id, assigned_at) "
                "VALUES (:id, :task_id, :user_id, :assigned_at)"
            ),
            {
                "id": str(uuid.uuid4()),
                "task_id": task_id,
                "user_id": assignee_id,
                "assigned_at": now,
            },
        )


def downgrade() -> None:
    op.drop_index("ix_task_assignees_user_task", table_name="task_assignees")
    op.drop_table("task_assignees")
    op.drop_column("tasks", "reassignment_remarks")
