def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.get_json()
    assert data["status"] == "ok"
    assert "database" in data


def test_a_crash_tells_the_caller_nothing_about_the_inside(client, monkeypatch):
    from server.services.auth_service import AuthService

    def crash(data):
        raise RuntimeError("password_hash column missing in table profiles")

    monkeypatch.setattr(AuthService, "login", crash)
    response = client.post("/api/v1/auth/login", json={})
    assert response.status_code == 500
    assert "profiles" not in response.get_data(as_text=True)


def test_bad_input_is_explained(client):
    response = client.post(
        "/api/v1/auth/register", json={"email": "no", "password": "password123", "full_name": "A B"}
    )
    assert response.status_code == 400
    assert response.get_json()["error"] == "Email: Not a valid email address."


def test_huge_pages_are_cut_down(client):
    assert client.get("/api/v1/listings?per_page=100000&page=-4").get_json()["per_page"] == 100


def test_will_not_go_live_with_the_secret_from_this_repository(monkeypatch):
    import pytest

    from server.app import create_app
    from server.config import DEV_SECRET, Config

    monkeypatch.setenv("ENV", "production")
    monkeypatch.setattr(Config, "JWT_SECRET_KEY", DEV_SECRET)
    with pytest.raises(RuntimeError, match="JWT_SECRET_KEY"):
        create_app()


def test_sample_data_stays_out_of_a_database_elsewhere():
    import pytest

    from server.seed import check_target

    check_target("sqlite:///:memory:", None)
    check_target("postgresql://soko:x@localhost:5432/soko", None)
    with pytest.raises(SystemExit):
        check_target("postgresql://soko:x@db.example.com/soko", None)
    with pytest.raises(SystemExit):
        check_target("postgresql://soko:x@db.example.com/soko", "admin123")
    check_target("postgresql://soko:x@db.example.com/soko", "a long enough one")
