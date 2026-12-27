"""One log line per request: ID, route, status and duration. Never the body, query string or error text."""
import logging
import time
import uuid

from app.core.errors import ApiError, error_response

log = logging.getLogger("hamsons.api")


def configure(level: str) -> None:
    logging.basicConfig(format="%(asctime)s %(levelname)s %(name)s %(message)s")
    log.setLevel(level)
    logging.getLogger("uvicorn.access").disabled = True  # it would log query strings


class RequestLog:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        request_id, started, status = str(uuid.uuid4()), time.perf_counter(), None

        async def send_with_id(message):
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                message["headers"] = [*message.get("headers", []), (b"x-request-id", request_id.encode())]
            await send(message)

        try:
            await self.app(scope, receive, send_with_id)
        except Exception as error:
            # Only the type: a database message can quote a value.
            log.error("request_id=%s unexpected=%s", request_id, type(error).__name__)
            if status is None:
                await error_response(500, ApiError.code, ApiError.message)(scope, receive, send_with_id)
        # Only known routes are named. None has a variable part, so the path can't hold anything typed by a user.
        route = scope["path"] if scope.get("route") else "unmatched"
        log.info("request_id=%s route=%s status=%s ms=%.1f", request_id, route, status,
                 (time.perf_counter() - started) * 1000)
