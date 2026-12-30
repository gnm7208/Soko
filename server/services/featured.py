"""Featured shops: chosen by an admin for a number of days, and listed before the others."""

from datetime import datetime, timedelta

from server.extensions import db
from server.models import Promotion, Shop
from server.utils.errors import APIError, NotFound

MAX_DAYS = 90


def featured_first():
    """For order_by. Shops that are not featured, or no longer, sort after those that are."""
    return db.case((Shop.featured_until > datetime.utcnow(), 0), else_=1)


def _shop(shop_id):
    shop = db.session.query(Shop).filter_by(id=shop_id).first()
    if not shop:
        raise NotFound("Shop not found", status_code=404)
    return shop


def _clear(shop):
    db.session.query(Promotion).filter_by(shop_id=shop.id, type="featured").delete()


def feature_shop(shop_id, days):
    if isinstance(days, bool) or not isinstance(days, int) or not 1 <= days <= MAX_DAYS:
        raise APIError(f"Choose between 1 and {MAX_DAYS} days")
    shop = _shop(shop_id)
    if shop.status != "approved":
        raise APIError("Only an approved shop can be featured", status_code=409)
    _clear(shop)
    now = datetime.utcnow()
    db.session.add(
        Promotion(
            shop_id=shop.id, type="featured", starts_at=now, ends_at=now + timedelta(days=days)
        )
    )
    db.session.commit()
    return shop


def unfeature_shop(shop_id):
    shop = _shop(shop_id)
    _clear(shop)
    db.session.commit()
    return shop
