"""Columns worked out from other tables. Kept apart because they need every model to exist first."""

from sqlalchemy import func, select
from sqlalchemy.orm import column_property

from server.models.listing import Listing
from server.models.order import Order
from server.models.order_item import OrderItem
from server.models.promotion import Promotion
from server.models.review import Review
from server.models.shop import Shop

# May lie in the past. Shop.featured says whether it still counts.
Shop.featured_until = column_property(
    select(func.max(Promotion.ends_at))
    .where(Promotion.shop_id == Shop.id, Promotion.type == "featured")
    .correlate_except(Promotion)
    .scalar_subquery()
)

Shop.rating_count = column_property(
    select(func.count(Review.id))
    .where(Review.shop_id == Shop.id)
    .correlate_except(Review)
    .scalar_subquery()
)

Shop.rating_avg = column_property(
    select(func.coalesce(func.avg(Review.rating), 0))
    .where(Review.shop_id == Shop.id)
    .correlate_except(Review)
    .scalar_subquery()
)

Listing.sold = column_property(
    select(func.coalesce(func.sum(OrderItem.qty), 0))
    .join(Order, Order.id == OrderItem.order_id)
    .where(OrderItem.listing_id == Listing.id, Order.status == "delivered")
    .correlate_except(OrderItem, Order)
    .scalar_subquery()
)
