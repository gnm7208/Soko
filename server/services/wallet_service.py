"""Money Soko holds for sellers. The balance falls when an admin approves a payout, not when it is asked for."""

from sqlalchemy import func

from server.extensions import db
from server.models import Wallet, WalletTransaction
from server.services.notifications import tell
from server.utils.errors import APIError, NotFound


def _waiting(wallet):
    """What the seller has already asked for and nobody has answered."""
    return int(
        db.session.query(func.coalesce(func.sum(WalletTransaction.amount), 0))
        .filter_by(wallet_id=wallet.id, type="payout", status="pending")
        .scalar()
    )


def available(wallet):
    return max(0, wallet.balance - _waiting(wallet))


def request_payout(owner_id, amount):
    # Locked, so that two requests sent at once are counted one after the other.
    wallet = db.session.query(Wallet).filter_by(owner_id=owner_id).with_for_update().first()
    if not wallet:
        raise NotFound("Wallet not found")
    if amount > available(wallet):
        raise APIError("That is more than you have left to ask for", status_code=400)
    payout = WalletTransaction(
        wallet_id=wallet.id, type="payout", amount=amount, ref="payout-request", status="pending"
    )
    db.session.add(payout)
    db.session.commit()
    return payout


def settle_payout(payout_id, status):
    if status not in ("approved", "rejected"):
        raise APIError("A payout is either approved or rejected", status_code=400)
    payout = db.session.query(WalletTransaction).filter_by(id=payout_id, type="payout").first()
    if not payout:
        raise NotFound("Payout not found")
    wallet = db.session.query(Wallet).filter_by(id=payout.wallet_id).with_for_update().first()
    db.session.refresh(payout)  # another admin may have answered while this waited for the lock
    if payout.status != "pending":
        raise APIError(f"This payout was already {payout.status}", status_code=409)
    if status == "approved":
        if payout.amount > wallet.balance:
            raise APIError("The wallet holds less than this payout", status_code=409)
        wallet.balance -= payout.amount
    payout.status = status
    news = "Your payout was approved" if status == "approved" else "Your payout was turned down"
    tell(wallet.owner_id, "system", news, f"KSh {payout.amount:,}")
    db.session.commit()
    return payout
