"""Application errors and their HTTP responses. No response repeats a submitted value or a database message."""
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.schemas.common import ErrorCode, ErrorResponse


class ApiError(Exception):
    status, code, message = 500, "internal_error", "Something went wrong."


class NotFound(ApiError):
    status, code, message = 404, "not_found", "Not found."


class BadInputTestsNotRun(NotFound):
    message = "The bad-input tests have not been run."


class NoDataset(ApiError):
    status, code, message = 503, "no_dataset", "No dataset has been published yet."


class DatabaseUnavailable(ApiError):
    status, code, message = 503, "database_unavailable", "The database can't be reached. Try again shortly."


def error_response(status: int, code: ErrorCode, message: str) -> JSONResponse:
    return JSONResponse(ErrorResponse(code=code, message=message).model_dump(), status_code=status)


def _validation_message(error: dict) -> str:
    """Built from the kind of error only: the field name or value may be something the caller typed."""
    if error["type"] == "extra_forbidden":
        return "The request contains a field that is not allowed."
    if error["type"] == "json_invalid":
        return "The request body is not valid JSON."
    if error["type"] == "value_error":  # raised by our own validators, with fixed wording
        return str(error["ctx"]["error"])
    location = error["loc"]
    if len(location) > 1:  # not an extra field, so this is a name from our own schema
        return f"The field '{location[1]}' is not valid."
    return "The request body is missing or is not a JSON object."


def add_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    def api_error(request: Request, error: ApiError):
        return error_response(error.status, error.code, error.message)

    @app.exception_handler(RequestValidationError)
    def validation_error(request: Request, error: RequestValidationError):
        # Report an unknown field first: it is the clearest thing to fix.
        errors = sorted(error.errors(), key=lambda e: e["type"] != "extra_forbidden")
        return error_response(422, "validation_error", _validation_message(errors[0]))

    @app.exception_handler(HTTPException)
    def http_error(request: Request, error: HTTPException):
        if error.status_code in (404, 405):  # the contract has no separate code for a wrong method
            return error_response(404, "not_found", "There is no such route.")
        if error.status_code < 500:
            return error_response(422, "validation_error", "The request could not be read.")
        return error_response(500, ApiError.code, ApiError.message)
