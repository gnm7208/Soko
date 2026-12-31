from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required

from server.extensions import db
from server.models import Order, Review
from server.schemas.review import ReviewCreateSchema, ReviewSchema
from server.services.notifications import tell
from server.utils.auth import buyer_required, get_current_profile
from server.utils.errors import APIError, Forbidden, NotFound, unexpected
from server.utils.pagination import page_args

bp = Blueprint("reviews", __name__)


@bp.route("/reviews", methods=["POST"])
@jwt_required()
@buyer_required
def create_review():
    try:
        profile = get_current_profile()
        if not profile:
            raise NotFound("Profile not found")
        data = request.get_json() or {}
        schema = ReviewCreateSchema()
        validated = schema.load(data)
        order = db.session.query(Order).filter_by(id=validated["order_id"]).first()
        if not order:
            raise NotFound("Order not found")
        if order.buyer_id != profile.id:
            raise Forbidden("You can only review your own orders")
        if order.status != "delivered":
            raise APIError("You can review an order once it is delivered", status_code=409)
        existing = db.session.query(Review).filter_by(order_id=validated["order_id"]).first()
        if existing:
            raise APIError("Review already exists for this order", status_code=409)
        review = Review(
            order_id=validated["order_id"],
            shop_id=order.shop_id,
            buyer_id=profile.id,
            rating=validated["rating"],
            comment=validated.get("comment"),
        )
        db.session.add(review)
        stars = "1 star" if review.rating == 1 else f"{review.rating} stars"
        tell(order.shop.owner_id, "system", f"A buyer gave you {stars}", review.comment)
        db.session.commit()
        return jsonify(ReviewSchema().dump(review)), 201
    except APIError as e:
        return jsonify(e.to_dict()), e.status_code
    except Exception as e:
        return unexpected(e)


@bp.route("/shops/<shop_id>/reviews", methods=["GET"])
def list_shop_reviews(shop_id):
    try:
        page, per_page = page_args()
        query = db.session.query(Review).filter_by(shop_id=shop_id)
        total = query.count()
        items = (
            query.order_by(Review.created_at.desc())
            .offset((page - 1) * per_page)
            .limit(per_page)
            .all()
        )
        schema = ReviewSchema(many=True)
        return (
            jsonify(
                {
                    "items": schema.dump(items),
                    "page": page,
                    "per_page": per_page,
                    "total": total,
                    "total_pages": (total + per_page - 1) // per_page,
                }
            ),
            200,
        )
    except APIError as e:
        return jsonify(e.to_dict()), e.status_code
    except Exception as e:
        return unexpected(e)
