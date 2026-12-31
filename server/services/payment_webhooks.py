import hashlib
import hmac
import json
import time

from server.services.order_state_machine import OrderStateMachine
from server.utils.errors import APIError


def _same(given, wanted):
    return hmac.compare_digest((given or "").encode(), wanted.encode())


def _need(secret):
    if not secret:
        raise APIError("This payment provider is not connected", status_code=503)


def check_stripe(payload, header, secret, now=None):
    """Stripe signs "<time>.<body>" and sends "t=<time>,v1=<signature>"."""
    _need(secret)
    parts = [p.split("=", 1) for p in (header or "").split(",") if "=" in p]
    stamp = next((v for k, v in parts if k == "t"), "")
    wanted = hmac.new(secret.encode(), stamp.encode() + b"." + payload, hashlib.sha256).hexdigest()
    signed = any(_same(v, wanted) for k, v in parts if k == "v1")
    # An old message caught on the way must not be usable again later.
    if not signed or not stamp.isdigit() or abs((now or time.time()) - int(stamp)) > 300:
        raise APIError("Bad signature", status_code=400)


def check_flutterwave(payload, header, secret):
    _need(secret)
    if not _same(header, secret):
        raise APIError("Bad signature", status_code=400)


def check_paystack(payload, header, secret):
    _need(secret)
    if not _same(header, hmac.new(secret.encode(), payload, hashlib.sha512).hexdigest()):
        raise APIError("Bad signature", status_code=400)


class PaymentWebhookService:
    @staticmethod
    def _parse_payload(payload):
        if isinstance(payload, bytes):
            payload = payload.decode("utf-8")
        if isinstance(payload, str):
            payload = json.loads(payload)
        return payload

    @staticmethod
    def handle_stripe(payload, signature, secret):
        check_stripe(payload, signature, secret)
        event = PaymentWebhookService._parse_payload(payload)
        if event.get("type") == "payment_intent.succeeded":
            provider_ref = event.get("data", {}).get("object", {}).get("id")
            amount = event.get("data", {}).get("object", {}).get("amount")
            PaymentWebhookService._mark_paid("stripe", provider_ref, amount, parts=100)
        return True

    @staticmethod
    def handle_flutterwave(payload, signature, secret):
        check_flutterwave(payload, signature, secret)
        event = PaymentWebhookService._parse_payload(payload)
        if event.get("status") == "successful":
            provider_ref = event.get("tx_ref")
            amount = event.get("amount")
            PaymentWebhookService._mark_paid("flutterwave", provider_ref, amount)
        return True

    @staticmethod
    def handle_paystack(payload, signature, secret):
        check_paystack(payload, signature, secret)
        event = PaymentWebhookService._parse_payload(payload)
        if event.get("event") == "charge.success":
            provider_ref = event.get("data", {}).get("reference")
            amount = event.get("data", {}).get("amount")
            PaymentWebhookService._mark_paid("paystack", provider_ref, amount, parts=100)
        return True

    @staticmethod
    def _mark_paid(provider, provider_ref, amount, parts=1):
        """`parts` is how many of the provider's units make one shilling. Stripe and Paystack count in cents."""
        from server.extensions import db
        from server.models import Order, Payment

        payment = (
            db.session.query(Payment)
            .filter_by(provider=provider, provider_ref=provider_ref)
            .with_for_update()
            .first()
        )
        if not payment:
            raise APIError("Payment not found", status_code=404)
        if payment.status == "success":
            return
        if float(amount or 0) < payment.amount * parts:
            raise APIError("Paid less than the order costs", status_code=400)
        payment.status = "success"
        order = db.session.query(Order).filter_by(id=payment.order_id).first()
        if order:
            OrderStateMachine.advance(order, "paid")
            order.payment_status = "paid"
        db.session.commit()
