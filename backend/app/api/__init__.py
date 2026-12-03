from fastapi import APIRouter
from app.api.routes.health import router as health_router
from app.api.routes.practice import router as practice_router
from app.api.routes.grammar import router as grammar_router
from app.api.routes.documents import router as documents_router
from app.api.routes.vocabulary import router as vocabulary_router
from app.api.routes.vocabulary_sync import router as vocabulary_sync_router
from app.api.routes.correction import router as correction_router

api_router = APIRouter(prefix="/api")
api_router.include_router(health_router)
api_router.include_router(practice_router)
api_router.include_router(grammar_router)
api_router.include_router(documents_router)
api_router.include_router(vocabulary_router)
api_router.include_router(vocabulary_sync_router)
api_router.include_router(correction_router)
