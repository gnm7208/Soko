import os
from datetime import timedelta

DEV_SECRET = "dev-secret"


class Config:
    SECRET_KEY = os.getenv("JWT_SECRET_KEY", DEV_SECRET)
    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL", "postgresql://soko:soko_password@localhost:5432/soko"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", DEV_SECRET)
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(seconds=int(os.getenv("JWT_ACCESS_TOKEN_EXPIRES", 900)))
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(
        seconds=int(os.getenv("JWT_REFRESH_TOKEN_EXPIRES", 2592000))
    )
    JWT_TOKEN_LOCATION = ["cookies", "headers"]
    JWT_HEADER_NAME = "Authorization"
    JWT_HEADER_TYPE = "Bearer"
    # Cross-origin deploys (frontend and backend on different domains) need
    # Secure + SameSite=None for the auth cookie to survive at all; local dev
    # (same-origin via the Vite proxy) keeps the safer Lax/non-Secure defaults.
    JWT_COOKIE_SECURE = os.getenv("JWT_COOKIE_SECURE", "false").lower() == "true"
    JWT_COOKIE_SAMESITE = os.getenv("JWT_COOKIE_SAMESITE", "Lax")
    # The double-submit CSRF cookie is unreadable by frontend JS once the
    # frontend and backend are on different origins (document.cookie can never
    # see another origin's cookie — that's a hard browser boundary, not a config
    # issue). The client already sends every mutating request with a Bearer
    # token, which CSRF can't forge, so cookie-CSRF protection is both broken
    # and redundant cross-origin. Same-origin dev keeps it enabled by default.
    JWT_COOKIE_CSRF_PROTECT = os.getenv("JWT_COOKIE_CSRF_PROTECT", "true").lower() == "true"
    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:5173")
    ENV = os.getenv("ENV", "development")
    PORT = int(os.getenv("PORT", 5000))
    LOG_LEVEL = os.getenv("LOG_LEVEL", "info")
    RATELIMIT_HEADERS_ENABLED = True

    STRIPE_SECRET_KEY = os.getenv("STRIPE_SECRET_KEY", "")
    STRIPE_WEBHOOK_SECRET = os.getenv("STRIPE_WEBHOOK_SECRET", "")
    FLUTTERWAVE_SECRET_KEY = os.getenv("FLUTTERWAVE_SECRET_KEY", "")
    FLUTTERWAVE_WEBHOOK_SECRET = os.getenv("FLUTTERWAVE_WEBHOOK_SECRET", "")
    PAYSTACK_SECRET_KEY = os.getenv("PAYSTACK_SECRET_KEY", "")
    PAYSTACK_WEBHOOK_SECRET = os.getenv("PAYSTACK_WEBHOOK_SECRET", "")

    # Absolute, because send_from_directory() resolves a relative directory
    # against the Flask app's root_path (the server/ package dir), while
    # upload_image() below resolves the same relative path against the
    # process's cwd (repo root) — a mismatch that silently 404s every
    # uploaded file. Resolving once to an absolute path makes both agree.
    STORAGE_PATH = os.path.abspath(os.getenv("STORAGE_PATH", "./uploads"))
    CLOUDINARY_URL = os.getenv("CLOUDINARY_URL", "")

    RESEND_API_KEY = os.getenv("RESEND_API_KEY", "")
    EXPO_PUSH_ACCESS_TOKEN = os.getenv("EXPO_PUSH_ACCESS_TOKEN", "")

    SENTRY_DSN = os.getenv("SENTRY_DSN", "")

    API_TITLE = "Soko API"
    API_VERSION = "v1"
    OPENAPI_VERSION = "3.0.2"
    OPENAPI_URL_PREFIX = "/api"
    OPENAPI_SWAGGER_UI_PATH = "/docs"
    OPENAPI_SWAGGER_UI_URL = "https://cdn.jsdelivr.net/npm/swagger-ui-dist/"


class TestingConfig(Config):
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL", "sqlite:///:memory:")
    JWT_COOKIE_SECURE = False
    JWT_COOKIE_CSRF_PROTECT = False
    JWT_TOKEN_LOCATION = ["headers"]
    TESTING = True


config_by_name = {
    "development": Config,
    "staging": Config,
    "production": Config,
    "testing": TestingConfig,
}
