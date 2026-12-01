from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.database import db_store
from app.routers import admin, agents, auth, dashboard, evaluation, gis, media, missions
from app.services.detector import detector_service

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Agentic AI-Powered Disaster Assessment & Response System REST API",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded & annotated imagery/videos
app.mount("/storage", StaticFiles(directory=str(settings.UPLOAD_DIR.parent)), name="storage")

app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(missions.router)
app.include_router(media.router)
app.include_router(gis.router)
app.include_router(agents.router)
app.include_router(evaluation.router)
app.include_router(admin.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "storage_mode": db_store.storage_mode,
        "ai_mode": "live_yolo_v8" if detector_service.live_yolo_available else "demo_simulated",
        "is_demo_ai_mode": not detector_service.live_yolo_available,
    }
