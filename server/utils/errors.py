from flask import current_app, jsonify
from marshmallow import ValidationError
from werkzeug.exceptions import HTTPException


class APIError(Exception):
    status_code = 400

    def __init__(self, message, status_code=None, payload=None):
        super().__init__()
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        self.payload = payload or {}

    def to_dict(self):
        rv = dict(self.payload)
        rv["error"] = self.message
        return rv


class NotFound(APIError):
    status_code = 404


class Forbidden(APIError):
    status_code = 403


def _first_problem(messages):
    """The first message in marshmallow's nested answer, with the field it is about."""
    field = None
    while isinstance(messages, dict):
        key, messages = next(iter(messages.items()))
        field = key if isinstance(key, str) and key != "_schema" else field
    text = messages[0] if isinstance(messages, list) and messages else str(messages)
    return f"{field.replace('_', ' ').capitalize()}: {text}" if field else text


def unexpected(error):
    """Answers for anything a route did not expect. What went wrong goes to the log, never to the caller."""
    from server.extensions import db

    db.session.rollback()
    if isinstance(error, ValidationError):
        return jsonify({"error": _first_problem(error.messages), "fields": error.messages}), 400
    if isinstance(error, HTTPException):
        return jsonify({"error": error.description or error.name}), error.code
    current_app.logger.exception("Request failed", exc_info=error)
    return jsonify({"error": "Something went wrong on our side. Please try again."}), 500


def register_error_handlers(app):
    @app.errorhandler(APIError)
    def handle_api_error(error):
        response = jsonify(error.to_dict())
        response.status_code = error.status_code
        return response

    @app.errorhandler(400)
    @app.errorhandler(401)
    @app.errorhandler(403)
    @app.errorhandler(404)
    @app.errorhandler(409)
    @app.errorhandler(422)
    @app.errorhandler(500)
    def handle_http_error(error):
        return jsonify(
            {"error": error.name.lower(), "message": error.description or str(error)}
        ), error.code
