from fastapi import APIRouter, HTTPException

from app.database import db_store
from app.schemas import AgentPlanResponse
from app.services.agents import run_agentic_response_pipeline
from app.services.damage_assessor import compute_damage_assessment

router = APIRouter(prefix="/api/agents", tags=["Agentic AI Planning"])


@router.post("/run/{mission_id}", response_model=AgentPlanResponse)
def execute_agentic_pipeline(mission_id: str):
    mission = db_store.missions.get(mission_id)
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found")

    dets = [d for d in db_store.detections.values() if d["mission_id"] == mission_id]
    media = [a for a in db_store.media_assets.values() if a["mission_id"] == mission_id]
    dmg = db_store.damage_assessments.get(mission_id) or compute_damage_assessment(mission, dets)
    db_store.damage_assessments[mission_id] = dmg

    run_result = run_agentic_response_pipeline(
        mission=mission,
        media_assets=media,
        detections=dets,
        damage_assessment=dmg,
        emergency_resources=list(db_store.emergency_resources.values()),
    )
    db_store.agent_runs[mission_id] = run_result
    db_store.add_audit("agentic_orchestrator", "RUN_AGENTIC_PIPELINE", "mission", mission_id, {"run_id": run_result["run_id"]})
    return AgentPlanResponse(**run_result)


@router.get("/runs/{mission_id}", response_model=AgentPlanResponse)
def get_latest_agent_run(mission_id: str):
    mission = db_store.missions.get(mission_id)
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found")
    existing = db_store.agent_runs.get(mission_id)
    if existing:
        return AgentPlanResponse(**existing)
    return execute_agentic_pipeline(mission_id)
