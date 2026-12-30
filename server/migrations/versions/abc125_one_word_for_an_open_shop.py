"""one word for an open shop

The sample data called an open shop "active" while an admin's approval writes "approved".
Buyers now see approved shops only, so the older word is brought into line.

Revision ID: abc125
Revises: abc124
Create Date: 2026-12-31
"""

from alembic import op

revision = "abc125"
down_revision = "abc124"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("UPDATE shops SET status = 'approved' WHERE status = 'active'")


def downgrade():
    # Which shops used the older word is not known any more, and both meant the same.
    pass
