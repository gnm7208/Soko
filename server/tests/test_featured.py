import io
from datetime import datetime, timedelta

import pytest

from server.extensions import db, limiter
from server.models import Listing, Order, OrderItem, Profile, Promotion, Shop
from server.tests.test_promotions import create_listing, create_shop, get_auth_token


def auth(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def market(app, client, monkeypatch):
    """Two shops, the second made later, with one listing each. Both approved."""
    monkeypatch.setattr(limiter, "enabled", False)  # more sign-ups than a minute allows
    tokens = {
        name: get_auth_token(client, f"{name}@example.com", "password123", role=role)
        for name, role in (("asha", "retailer"), ("brian", "retailer"), ("buyer", "buyer"))
    }
    shops = {
        name: create_shop(client, tokens[name], name=f"{name} shop") for name in ("asha", "brian")
    }
    items = {
        name: create_listing(client, tokens[name], shops[name], title=f"{name} item")
        for name in shops
    }
    get_auth_token(client, "admin@example.com", "password123")
    with app.app_context():
        db.session.query(Profile).filter_by(user_id="admin@example.com").one().role = "admin"
        now = datetime.utcnow()
        for age, name in enumerate(("brian", "asha")):
            shop = db.session.get(Shop, shops[name])
            shop.status = "approved"
            shop.created_at = now - timedelta(days=age)
        db.session.commit()
    login = {"email": "admin@example.com", "password": "password123"}
    tokens["admin"] = client.post("/api/v1/auth/login", json=login).get_json()["access_token"]
    return {"tokens": tokens, "shops": shops, "items": items}


def names(client, path="/api/v1/shops"):
    return [item.get("name") or item["title"] for item in client.get(path).get_json()["items"]]


def feature(client, market, shop="asha", days=7, who="admin"):
    return client.put(
        f"/api/v1/admin/shops/{market['shops'][shop]}/feature",
        headers=auth(market["tokens"][who]),
        json={"days": days},
    )


def test_a_featured_shop_and_its_items_come_first_until_the_time_is_up(app, client, market):
    assert names(client) == ["brian shop", "asha shop"]
    response = feature(client, market)
    assert response.status_code == 200
    assert response.get_json()["featured"] is True
    assert names(client) == ["asha shop", "brian shop"]
    items = client.get("/api/v1/search").get_json()["items"]
    assert [(item["title"], item["featured"]) for item in items] == [
        ("asha item", True),
        ("brian item", False),
    ]

    with app.app_context():
        promotion = db.session.query(Promotion).filter_by(type="featured").one()
        promotion.ends_at = datetime.utcnow() - timedelta(minutes=1)
        db.session.commit()
    shops = client.get("/api/v1/shops").get_json()["items"]
    assert [(shop["name"], shop["featured"]) for shop in shops] == [
        ("brian shop", False),
        ("asha shop", False),
    ]


def test_featuring_again_replaces_the_old_time_and_it_can_be_stopped(app, client, market):
    feature(client, market, days=30)
    feature(client, market, days=1)
    with app.app_context():
        promotion = db.session.query(Promotion).filter_by(type="featured").one()
        assert promotion.ends_at < datetime.utcnow() + timedelta(days=2)
    path = f"/api/v1/admin/shops/{market['shops']['asha']}/feature"
    response = client.delete(path, headers=auth(market["tokens"]["admin"]))
    assert response.get_json()["featured"] is False


@pytest.mark.parametrize("days", [0, 91, "7", True, None])
def test_the_number_of_days_is_checked(client, market, days):
    assert feature(client, market, days=days).status_code == 400


def test_only_an_admin_can_feature_and_only_an_approved_shop(app, client, market):
    assert feature(client, market, who="asha").status_code == 403
    with app.app_context():
        db.session.get(Shop, market["shops"]["asha"]).status = "suspended"
        db.session.commit()
    assert feature(client, market).status_code == 409


def test_a_shop_that_is_not_approved_sells_nothing(app, client, market):
    with app.app_context():
        db.session.get(Shop, market["shops"]["asha"]).status = "pending"
        db.session.commit()
    assert names(client) == ["brian shop"]
    assert names(client, "/api/v1/search") == ["brian item"]
    assert names(client, "/api/v1/listings") == ["brian item"]
    order = {
        "shop_id": market["shops"]["asha"],
        "items": [{"listing_id": market["items"]["asha"], "qty": 1}],
        "payment_method": "cash",
    }
    response = client.post("/api/v1/orders", headers=auth(market["tokens"]["buyer"]), json=order)
    assert response.status_code == 409
    # The seller still sees their own shelf.
    mine = client.get("/api/v1/listings/mine", headers=auth(market["tokens"]["asha"])).get_json()
    assert [item["title"] for item in mine] == ["asha item"]


def test_sold_counts_only_what_was_delivered(app, client, market):
    listing_id = market["items"]["asha"]
    with app.app_context():
        buyer = db.session.query(Profile).filter_by(role="buyer").first()
        for status, qty in (("delivered", 2), ("delivered", 1), ("cancelled", 5)):
            order = Order(
                buyer_id=buyer.id,
                shop_id=market["shops"]["asha"],
                status=status,
                total=1000 * qty,
                payment_method="cash",
            )
            db.session.add(order)
            db.session.flush()
            item = OrderItem(
                order_id=order.id,
                listing_id=listing_id,
                title_snapshot="x",
                price_snapshot=1000,
                qty=qty,
            )
            db.session.add(item)
        db.session.commit()
        assert db.session.get(Listing, listing_id).sold == 3
    assert client.get(f"/api/v1/listings/{listing_id}").get_json()["sold"] == 3


def test_a_new_photo_replaces_the_old_one(client, market, tmp_path, monkeypatch):
    monkeypatch.setenv("STORAGE_PATH", str(tmp_path))
    path = f"/api/v1/listings/{market['items']['asha']}/images"

    def send(who="asha"):
        data = {"file": (io.BytesIO(b"picture"), "photo.png")}
        return client.post(path, headers=auth(market["tokens"][who]), data=data)

    assert send().status_code == 201
    second = send().get_json()["url"]
    assert send("brian").status_code != 201
    listing = client.get(f"/api/v1/listings/{market['items']['asha']}").get_json()
    assert listing["image_url"] == second
    assert [file.name for file in (tmp_path / "listings").iterdir()] == [second.split("/")[-1]]


def test_health_reports_a_working_database(client):
    assert client.get("/api/health").get_json()["database"] == "ok"


def test_a_seller_sees_what_buyers_write_and_reading_it_is_noted(client, market):
    asked = client.post(
        "/api/v1/conversations",
        headers=auth(market["tokens"]["buyer"]),
        json={
            "shop_id": market["shops"]["asha"],
            "listing_id": market["items"]["asha"],
            "body": "Is it still there?",
        },
    )
    assert asked.status_code == 201

    def inbox(who):
        return client.get("/api/v1/conversations", headers=auth(market["tokens"][who])).get_json()

    [chat] = inbox("asha")
    assert (chat["with_name"], chat["listing_title"], chat["unread_count"]) == (
        "User",
        "asha item",
        1,
    )
    assert inbox("buyer")[0]["with_name"] == "asha shop"
    assert inbox("brian") == []
    path = f"/api/v1/conversations/{chat['id']}"
    assert client.get(path, headers=auth(market["tokens"]["brian"])).status_code != 200
    client.get(path, headers=auth(market["tokens"]["asha"]))
    assert inbox("asha")[0]["unread_count"] == 0


def test_a_buyer_who_opens_a_shop_can_sell_at_once(client, market):
    shop = {"shop_name": "New shop", "category": "Home", "address": None}
    path = "/api/v1/auth/upgrade-retailer"
    response = client.post(path, headers=auth(market["tokens"]["buyer"]), json=shop)
    assert response.status_code == 201
    token = response.get_json()["access_token"]
    assert client.get("/api/v1/listings/mine", headers=auth(token)).get_json() == []


def test_each_side_is_told_and_goods_are_counted(client, market):
    def news(who):
        path = "/api/v1/notifications"
        items = client.get(path, headers=auth(market["tokens"][who])).get_json()["items"]
        return [item["title"] for item in items]

    def left():
        path = f"/api/v1/listings/{market['items']['asha']}"
        return client.get(path).get_json()["stock"]

    def order(qty):
        return client.post(
            "/api/v1/orders",
            headers=auth(market["tokens"]["buyer"]),
            json={
                "shop_id": market["shops"]["asha"],
                "items": [{"listing_id": market["items"]["asha"], "qty": qty}],
                "payment_method": "cash",
            },
        )

    had = left()
    too_many = order(had + 1)
    assert too_many.status_code == 409
    assert "left" in too_many.get_json()["error"]
    assert (left(), news("asha")) == (had, [])

    order_id = order(had).get_json()["id"]
    assert left() == 0
    assert news("asha") == ["New order: asha item"]
    assert order(1).status_code == 409

    path = f"/api/v1/orders/{order_id}"
    seller = auth(market["tokens"]["asha"])
    client.patch(f"{path}/status", headers=seller, json={"status": "confirmed"})
    assert news("buyer") == ["The seller accepted your order"]
    client.post(f"{path}/cancel", headers=auth(market["tokens"]["buyer"]))
    assert left() == had
    assert "The buyer cancelled an order" in news("asha")
    # A second cancel is refused and must not add the goods again.
    client.post(f"{path}/cancel", headers=auth(market["tokens"]["buyer"]))
    assert left() == had
