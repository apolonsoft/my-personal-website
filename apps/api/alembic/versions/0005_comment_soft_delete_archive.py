"""Add soft-delete and archive lifecycle columns to post_comments.

Revision ID: 0005_comment_soft_delete_archive
Revises: 0004_post_comments
Create Date: 2026-12-13 00:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel

revision: str = "0005_comment_soft_delete_archive"
down_revision: Union[str, Sequence[str], None] = "0004_post_comments"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add archived_at, deleted_at, and deleted_by columns plus indexes to post_comments."""
    op.add_column(
        "post_comments",
        sa.Column("archived_at", sa.DateTime(), nullable=True),
    )
    op.add_column(
        "post_comments",
        sa.Column("deleted_at", sa.DateTime(), nullable=True),
    )
    op.add_column(
        "post_comments",
        sa.Column("deleted_by", sqlmodel.sql.sqltypes.AutoString(length=16), nullable=True),
    )
    op.create_index(
        op.f("ix_post_comments_archived_at"), "post_comments", ["archived_at"], unique=False
    )
    op.create_index(
        op.f("ix_post_comments_deleted_at"), "post_comments", ["deleted_at"], unique=False
    )


def downgrade() -> None:
    """Drop lifecycle indexes and columns from post_comments."""
    op.drop_index(op.f("ix_post_comments_deleted_at"), table_name="post_comments")
    op.drop_index(op.f("ix_post_comments_archived_at"), table_name="post_comments")
    with op.batch_alter_table("post_comments") as batch_op:
        batch_op.drop_column("deleted_by")
        batch_op.drop_column("deleted_at")
        batch_op.drop_column("archived_at")
