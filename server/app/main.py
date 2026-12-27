"""Create the app. Run with: uvicorn app.main:app --port 8000"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import router
from app.core import logging
from app.core.config import Settings
from app.core.database import Database
from app.core.errors import add_error_handlers
from app.repositories.clinical_repository import ClinicalRepository
from app.services.catalog_service import CatalogService


@asynccontextmanager
async def lifespan(app: FastAPI):
    url = app.state.settings.database_url
    if url is None:
        raise RuntimeError("Set DATABASE_URL to the api_reader address")
    database = Database(url.get_secret_value())
    app.state.repository = ClinicalRepository(database)
    app.state.catalog = CatalogService(app.state.repository)
    database.open()
    try:
        yield
    finally:
        database.close()


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    logging.configure(settings.log_level)
    app = FastAPI(title="The Hamsons API", version="1.0.0", lifespan=lifespan, redirect_slashes=False,
                  description="Counts of synthetic patients. Never returns a patient row or a count under 10.")
    app.state.settings = settings
    add_error_handlers(app)
    app.include_router(router)
    app.add_middleware(logging.RequestLog)
    app.add_middleware(CORSMiddleware, allow_origins=settings.origins, allow_methods=["GET", "POST"],
                       allow_headers=["Content-Type"], expose_headers=["X-Request-ID"])  # outermost
    return app


app = create_app()
