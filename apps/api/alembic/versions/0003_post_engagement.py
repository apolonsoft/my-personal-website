"""Add post engagement counters, post_views, and post_votes tables.

Revision ID: 0003_post_engagement
Revises: 0002_auth_and_profile
Create Date: 2026-12-07 00:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel

revision: str = "0003_post_engagement"
down_revision: Union[str, Sequence[str], None] = "0002_auth_and_profile"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add counter columns on posts and create post_views and post_votes tables."""
    for col in ("view_count", "like_count", "dislike_count"):
        op.add_column(
            "posts",
            sa.Column(col, sa.Integer(), nullable=False, server_default="0"),
        )

    op.create_table(
        "post_views",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("post_id", sa.Integer(), nullable=False),
        sa.Column("visitor_hash", sqlmodel.sql.sqltypes.AutoString(length=64), nullable=False),
        sa.Column("view_date", sqlmodel.sql.sqltypes.AutoString(length=10), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["post_id"], ["posts.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "post_id",
            "visitor_hash",
            "view_date",
            name="uq_post_views_visitor_day",
        ),
    )
    op.create_index(op.f("ix_post_views_post_id"), "post_views", ["post_id"], unique=False)

    op.create_table(
        "post_votes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("post_id", sa.Integer(), nullable=False),
        sa.Column("visitor_hash", sqlmodel.sql.sqltypes.AutoString(length=64), nullable=False),
        sa.Column("value", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["post_id"], ["posts.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("post_id", "visitor_hash", name="uq_post_votes_visitor"),
    )
    op.create_index(op.f("ix_post_votes_post_id"), "post_votes", ["post_id"], unique=False)


def downgrade() -> None:
    """Drop post_votes, post_views, and counter columns on posts."""
    op.drop_index(op.f("ix_post_votes_post_id"), table_name="post_votes")
    op.drop_table("post_votes")
    op.drop_index(op.f("ix_post_views_post_id"), table_name="post_views")
    op.drop_table("post_views")
    with op.batch_alter_table("posts") as batch_op:
        for col in ("dislike_count", "like_count", "view_count"):
            batch_op.drop_column(col)
