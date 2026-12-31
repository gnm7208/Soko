from flask import request

MAX_PER_PAGE = 100


def page_args():
    """The page asked for, kept to sizes the database can answer quickly."""
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)
    return max(page, 1), min(max(per_page, 1), MAX_PER_PAGE)
