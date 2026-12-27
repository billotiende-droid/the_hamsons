from fastapi import APIRouter

from app.api.v1.routes import catalog, cohorts, health, meta, quality, research

router = APIRouter(prefix="/api/v1")
for module in (health, meta, research, cohorts, catalog, quality):
    router.include_router(module.router)
