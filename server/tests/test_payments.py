import hashlib
import hmac
import json
import time

import pytest

pytestmark = pytest.mark.usefixtures("approve_new_shops")


def get_auth_token(client, email, password, role="buyer"):
    client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": password,
            "full_name": email.split("@")[0],
            "role": role,
        },
    )
    resp = client.post(
        "/api/v1/auth/login",
        json={
            "email": email,
            "password": password,
        },
    )
    return resp.get_json()["access_token"]


@pytest.fixture
def buyer_token(client):
    return get_auth_token(client, "buyer_p3@test.com", "password123")


@pytest.fixture
def retailer_token(client):
    return get_auth_token(client, "retailer_p3@test.com", "password123", role="retailer")


@pytest.fixture
def shop_id(client, retailer_token):
    resp = client.post(
        "/api/v1/shops",
        headers={"Authorization": f"Bearer {retailer_token}"},
        json={
            "name": "Payment Shop",
            "category": "electronics",
        },
    )
    assert resp.status_code == 201
    return resp.get_json()["id"]


@pytest.fixture
def listing_id(client, retailer_token, shop_id):
    resp = client.post(
        "/api/v1/listings",
        headers={"Authorization": f"Bearer {retailer_token}"},
        json={
            "title": "Payment Product",
            "price": 2000,
        },
    )
    assert resp.status_code == 201
    return resp.get_json()["id"]


@pytest.fixture
def order_id(client, buyer_token, shop_id, listing_id):
    resp = client.post(
        "/api/v1/orders",
        headers={"Authorization": f"Bearer {buyer_token}"},
        json={
            "shop_id": shop_id,
            "items": [{"listing_id": listing_id, "qty": 1}],
            "delivery_method": "pickup",
            "payment_method": "stripe",
        },
    )
    assert resp.status_code == 201
    return resp.get_json()["id"]


def test_create_payment_intent_success(client, buyer_token, order_id):
    resp = client.post(
        "/api/v1/payments/intent",
        headers={"Authorization": f"Bearer {buyer_token}"},
        json={
            "order_id": order_id,
            "provider": "stripe",
        },
    )
    assert resp.status_code == 201
    data = resp.get_json()
    assert "id" in data
    assert data["order_id"] == order_id
    assert data["provider"] == "stripe"
    assert data["amount"] == 2000
    assert data["status"] == "pending"


def test_create_payment_intent_unauthorized(client, order_id):
    resp = client.post(
        "/api/v1/payments/intent",
        json={
            "order_id": order_id,
            "provider": "stripe",
        },
    )
    assert resp.status_code == 401


def test_create_payment_intent_forbidden(client, order_id):
    other_buyer_token = get_auth_token(client, "other_p4@test.com", "password123")
    resp = client.post(
        "/api/v1/payments/intent",
        headers={"Authorization": f"Bearer {other_buyer_token}"},
        json={
            "order_id": order_id,
            "provider": "stripe",
        },
    )
    assert resp.status_code == 403


def test_create_payment_intent_invalid_provider(client, buyer_token, order_id):
    resp = client.post(
        "/api/v1/payments/intent",
        headers={"Authorization": f"Bearer {buyer_token}"},
        json={
            "order_id": order_id,
            "provider": "invalid_provider",
        },
    )
    assert resp.status_code == 400


def test_create_payment_intent_order_not_found(client, buyer_token):
    resp = client.post(
        "/api/v1/payments/intent",
        headers={"Authorization": f"Bearer {buyer_token}"},
        json={
            "order_id": "nonexistent-order",
            "provider": "stripe",
        },
    )
    assert resp.status_code == 404


def _setup_payment(client, order_id, provider, provider_ref):
    from server.extensions import db
    from server.models import Payment

    with client.application.app_context():
        payment = Payment(
            order_id=order_id,
            provider=provider,
            provider_ref=provider_ref,
            amount=2000,
            status="pending",
        )
        db.session.add(payment)
        db.session.commit()
        return payment.id


def sign(provider, payload, secret, stamp=None):
    if provider == "stripe":
        stamp = stamp or int(time.time())
        mac = hmac.new(secret.encode(), f"{stamp}.".encode() + payload, hashlib.sha256).hexdigest()
        return {"Stripe-Signature": f"t={stamp},v1={mac}"}
    if provider == "flutterwave":
        return {"verif-hash": secret}
    return {"X-Paystack-Signature": hmac.new(secret.encode(), payload, hashlib.sha512).hexdigest()}


def message(provider, ref, amount):
    return json.dumps(
        {
            "stripe": {
                "type": "payment_intent.succeeded",
                "data": {"object": {"id": ref, "amount": amount}},
            },
            "flutterwave": {"status": "successful", "tx_ref": ref, "amount": amount},
            "paystack": {"event": "charge.success", "data": {"reference": ref, "amount": amount}},
        }[provider]
    ).encode()


def order_state(client, token, order_id):
    order = client.get(
        f"/api/v1/orders/{order_id}", headers={"Authorization": f"Bearer {token}"}
    ).get_json()
    return order["status"], order["payment_status"]


# Stripe and Paystack count in cents, Flutterwave in shillings. The order costs 2000.
@pytest.mark.parametrize(
    "provider,setting,full",
    [
        ("stripe", "STRIPE_WEBHOOK_SECRET", 200000),
        ("flutterwave", "FLUTTERWAVE_WEBHOOK_SECRET", 2000),
        ("paystack", "PAYSTACK_SECRET_KEY", 200000),
    ],
)
def test_webhook_marks_paid_only_when_signed(
    client, buyer_token, retailer_token, order_id, provider, setting, full
):
    _setup_payment(client, order_id, provider, "ref-1")
    client.patch(
        f"/api/v1/orders/{order_id}/status",
        headers={"Authorization": f"Bearer {retailer_token}"},
        json={"status": "confirmed"},
    )

    def post(payload, headers):
        return client.post(
            f"/api/v1/webhooks/{provider}",
            data=payload,
            content_type="application/json",
            headers=headers,
        ).status_code

    paid = message(provider, "ref-1", full)
    # Nobody has set a secret yet, so nothing can be checked and nothing is believed.
    assert post(paid, sign(provider, paid, "")) == 503

    client.application.config[setting] = "whsec"
    assert post(paid, {}) == 400
    assert post(paid, sign(provider, paid, "guess")) == 400
    short = message(provider, "ref-1", full - 1)
    assert post(short, sign(provider, short, "whsec")) == 400
    unknown = message(provider, "ref-2", full)
    assert post(unknown, sign(provider, unknown, "whsec")) == 404
    assert order_state(client, buyer_token, order_id) == ("confirmed", "pending")

    assert post(paid, sign(provider, paid, "whsec")) == 200
    assert order_state(client, buyer_token, order_id) == ("paid", "paid")
    assert post(paid, sign(provider, paid, "whsec")) == 200  # providers send twice


def test_stripe_webhook_refuses_old_messages(client):
    client.application.config["STRIPE_WEBHOOK_SECRET"] = "whsec"
    paid = message("stripe", "ref-1", 1)
    resp = client.post(
        "/api/v1/webhooks/stripe",
        data=paid,
        headers=sign("stripe", paid, "whsec", stamp=int(time.time()) - 3600),
    )
    assert resp.status_code == 400
