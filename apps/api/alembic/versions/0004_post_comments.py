"""Add post comment_count, comments_enabled, and post_comments table.

Revision ID: 0004_post_comments
Revises: 0003_post_engagement
Create Date: 2026-12-12 00:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel

revision: str = "0004_post_comments"
down_revision: Union[str, Sequence[str], None] = "0003_post_engagement"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add comment columns on posts and create post_comments table."""
    op.add_column(
        "posts",
        sa.Column("comment_count", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "posts",
        sa.Column("comments_enabled", sa.Boolean(), nullable=False, server_default="1"),
    )

    op.create_table(
        "post_comments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("post_id", sa.Integer(), nullable=False),
        sa.Column("visitor_hash", sqlmodel.sql.sqltypes.AutoString(length=64), nullable=True),
        sa.Column("author_name", sqlmodel.sql.sqltypes.AutoString(length=80), nullable=False),
        sa.Column("body", sqlmodel.sql.sqltypes.AutoString(length=2000), nullable=False),
        sa.Column("is_author", sa.Boolean(), nullable=False, server_default="0"),
        sa.Column(
            "status",
            sqlmodel.sql.sqltypes.AutoString(length=16),
            nullable=False,
            server_default="pending",
        ),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.Column("edited_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["post_id"], ["posts.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_post_comments_post_id"), "post_comments", ["post_id"], unique=False)
    op.create_index(
        op.f("ix_post_comments_visitor_hash"), "post_comments", ["visitor_hash"], unique=False
    )
    op.create_index(op.f("ix_post_comments_status"), "post_comments", ["status"], unique=False)
    op.create_index(
        op.f("ix_post_comments_created_at"), "post_comments", ["created_at"], unique=False
    )


def downgrade() -> None:
    """Drop post_comments and comment columns on posts."""
    op.drop_index(op.f("ix_post_comments_created_at"), table_name="post_comments")
    op.drop_index(op.f("ix_post_comments_status"), table_name="post_comments")
    op.drop_index(op.f("ix_post_comments_visitor_hash"), table_name="post_comments")
    op.drop_index(op.f("ix_post_comments_post_id"), table_name="post_comments")
    op.drop_table("post_comments")
    with op.batch_alter_table("posts") as batch_op:
        batch_op.drop_column("comments_enabled")
        batch_op.drop_column("comment_count")
