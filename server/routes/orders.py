from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required

from server.extensions import db
from server.models import Listing, Order, OrderItem, Shop
from server.schemas.order import OrderCreateSchema, OrderSchema
from server.services.notifications import tell
from server.services.order_state_machine import OrderStateMachine
from server.utils.auth import buyer_required, get_current_profile
from server.utils.errors import APIError, Forbidden, NotFound

bp = Blueprint("orders", __name__)


# What a buyer is told as their order moves on. The seller marking it paid is not news to the buyer.
BUYER_NEWS = {
    "confirmed": "The seller accepted your order",
    "preparing": "Your order is being prepared",
    "out_for_delivery": "Your order is on the way",
    "delivered": "Your order was delivered",
    "cancelled": "The seller could not take your order",
}


def order_title(order):
    return order.items[0].title_snapshot if order.items else None


def put_back(order):
    """A cancelled order gives its goods back to the shop."""
    for item in order.items:
        listing = db.session.query(Listing).filter_by(id=item.listing_id).with_for_update().first()
        if listing:
            listing.stock += item.qty


@bp.route("/orders", methods=["GET"])
@jwt_required()
def list_orders():
    try:
        profile = get_current_profile()
        if not profile:
            raise NotFound("Profile not found")
        page = request.args.get("page", 1, type=int)
        per_page = request.args.get("per_page", 20, type=int)
        status = request.args.get("status")
        query = db.session.query(Order)
        if profile.role == "buyer":
            query = query.filter_by(buyer_id=profile.id)
        elif profile.role == "retailer":
            query = query.filter_by(shop_id=profile.shop.id if profile.shop else None)
        elif profile.role != "admin":
            raise Forbidden("Insufficient permissions")
        if status:
            query = query.filter_by(status=status)
        total = query.count()
        items = (
            query.order_by(Order.created_at.desc())
            .limit(per_page)
            .offset((page - 1) * per_page)
            .all()
        )
        total_pages = (total + per_page - 1) // per_page if per_page > 0 else 0
        schema = OrderSchema(many=True)
        return jsonify(
            {
                "items": schema.dump(items),
                "page": page,
                "per_page": per_page,
                "total": total,
                "total_pages": total_pages,
            }
        ), 200
    except APIError as e:
        return jsonify(e.to_dict()), e.status_code
    except Exception as e:
        return jsonify({"error": "server_error", "message": str(e)}), 500


@bp.route("/orders/<order_id>", methods=["GET"])
@jwt_required()
def get_order(order_id):
    try:
        profile = get_current_profile()
        if not profile:
            raise NotFound("Profile not found")
        order = db.session.query(Order).filter_by(id=order_id).first()
        if not order:
            raise NotFound("Order not found")
        if (
            profile.role != "admin"
            and order.buyer_id != profile.id
            and order.shop.owner_id != profile.id
        ):
            raise Forbidden("Not authorized")
        schema = OrderSchema()
        return jsonify(schema.dump(order)), 200
    except APIError as e:
        return jsonify(e.to_dict()), e.status_code
    except Exception as e:
        return jsonify({"error": "server_error", "message": str(e)}), 500


@bp.route("/orders", methods=["POST"])
@jwt_required()
@buyer_required
def create_order():
    try:
        profile = get_current_profile()
        if not profile:
            raise NotFound("Profile not found")
        data = request.get_json() or {}
        schema = OrderCreateSchema()
        validated = schema.load(data)
        shop = db.session.query(Shop).filter_by(id=validated["shop_id"]).first()
        if not shop:
            raise NotFound("Shop not found")
        total = 0
        items = []
        for item in validated["items"]:
            # Locked until the order is saved, so two buyers cannot both get the last one.
            listing = (
                db.session.query(Listing).filter_by(id=item["listing_id"]).with_for_update().first()
            )
            if not listing or listing.shop_id != shop.id:
                raise NotFound(f"Listing {item['listing_id']} not found in shop")
            if listing.status != "active" or shop.status != "approved":
                raise APIError(f"{listing.title} is not on sale right now", status_code=409)
            if listing.stock < item["qty"]:
                left = f"Only {listing.stock} left" if listing.stock else "None left"
                raise APIError(f"{left} of {listing.title}", status_code=409)
            listing.stock -= item["qty"]
            item_total = listing.price * item["qty"]
            total += item_total
            items.append(
                OrderItem(
                    listing_id=listing.id,
                    title_snapshot=listing.title,
                    price_snapshot=listing.price,
                    qty=item["qty"],
                )
            )
        order = Order(
            buyer_id=profile.id,
            shop_id=shop.id,
            total=total,
            delivery_method=validated.get("delivery_method", "pickup"),
            delivery_address=validated.get("delivery_address"),
            delivery_lat=validated.get("delivery_lat"),
            delivery_lng=validated.get("delivery_lng"),
            payment_method=validated["payment_method"],
        )
        db.session.add(order)
        db.session.flush()
        for item in items:
            item.order_id = order.id
            db.session.add(item)
        tell(
            shop.owner_id,
            "order",
            f"New order: {items[0].title_snapshot}",
            "Open your shop to accept or decline it.",
        )
        db.session.commit()
        schema_out = OrderSchema()
        return jsonify(schema_out.dump(order)), 201
    except APIError as e:
        db.session.rollback()
        return jsonify(e.to_dict()), e.status_code
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": "server_error", "message": str(e)}), 500


@bp.route("/orders/<order_id>/status", methods=["PATCH"])
@jwt_required()
def update_order_status(order_id):
    try:
        profile = get_current_profile()
        if not profile:
            raise NotFound("Profile not found")
        data = request.get_json() or {}
        status = data.get("status")
        if not status:
            raise APIError("status is required", status_code=400)
        order = db.session.query(Order).filter_by(id=order_id).first()
        if not order:
            raise NotFound("Order not found")
        if profile.role != "admin" and order.shop.owner_id != profile.id:
            raise Forbidden("Not authorized")
        order = OrderStateMachine.advance(order, status)
        if status == "cancelled":
            put_back(order)
        if status in BUYER_NEWS:
            tell(order.buyer_id, "order", BUYER_NEWS[status], order_title(order))
        db.session.commit()
        schema = OrderSchema()
        return jsonify(schema.dump(order)), 200
    except APIError as e:
        db.session.rollback()
        return jsonify(e.to_dict()), e.status_code
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": "server_error", "message": str(e)}), 500


@bp.route("/orders/<order_id>/cancel", methods=["POST"])
@jwt_required()
def cancel_order(order_id):
    try:
        profile = get_current_profile()
        if not profile:
            raise NotFound("Profile not found")
        order = db.session.query(Order).filter_by(id=order_id).first()
        if not order:
            raise NotFound("Order not found")
        if (
            profile.role != "admin"
            and order.buyer_id != profile.id
            and order.shop.owner_id != profile.id
        ):
            raise Forbidden("Not authorized")
        order = OrderStateMachine.advance(order, "cancelled")
        put_back(order)
        by_buyer = order.buyer_id == profile.id
        tell(
            order.shop.owner_id if by_buyer else order.buyer_id,
            "order",
            "The buyer cancelled an order" if by_buyer else BUYER_NEWS["cancelled"],
            order_title(order),
        )
        db.session.commit()
        schema = OrderSchema()
        return jsonify(schema.dump(order)), 200
    except APIError as e:
        db.session.rollback()
        return jsonify(e.to_dict()), e.status_code
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": "server_error", "message": str(e)}), 500
