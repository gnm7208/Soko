import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["JWT_SECRET_KEY"] = "test-secret-key"
os.environ["ENV"] = "testing"
os.environ["CORS_ORIGINS"] = "http://localhost:3000"


@pytest.fixture(autouse=True, scope="session")
def quick_passwords():
    """Hashing is slow on purpose. Tests sign in hundreds of times and are not about that."""
    import bcrypt

    real = bcrypt.gensalt
    bcrypt.gensalt = lambda: real(rounds=4)
    yield
    bcrypt.gensalt = real


@pytest.fixture
def app():
    from server.app import create_app

    app = create_app()
    app.config["TESTING"] = True
    with app.app_context():
        from server.extensions import db

        db.create_all()
    return app


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def approve_new_shops(app):
    """Shops wait for an admin before they can sell. Tests about something else skip the wait."""
    from sqlalchemy import event

    from server.models import Shop

    def approve(mapper, connection, shop):
        shop.status = "approved"

    event.listen(Shop, "before_insert", approve)
    yield
    event.remove(Shop, "before_insert", approve)
