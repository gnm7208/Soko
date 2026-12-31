"""count ratings from the reviews themselves

The two columns were filled in by the sample data and never changed when somebody wrote a review.

Revision ID: abc126
Revises: abc125
Create Date: 2026-12-31
"""

import sqlalchemy as sa
from alembic import op

revision = "abc126"
down_revision = "abc125"
branch_labels = None
depends_on = None


def upgrade():
    op.drop_column("shops", "rating_avg")
    op.drop_column("shops", "rating_count")


def downgrade():
    op.add_column("shops", sa.Column("rating_avg", sa.Float, nullable=False, server_default="0"))
    op.add_column(
        "shops", sa.Column("rating_count", sa.Integer, nullable=False, server_default="0")
    )
