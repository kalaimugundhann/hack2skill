from typing import List
from fastapi import APIRouter

from app.database import db_store
from app.schemas import EvaluationRunOut
from app.services.evaluator import evaluate_against_ground_truth_fixture

router = APIRouter(prefix="/api/evaluation", tags=["Accuracy & Evaluation"])


@router.get("/metrics", response_model=List[EvaluationRunOut])
def get_evaluation_history():
    if not db_store.evaluation_runs:
        initial = evaluate_against_ground_truth_fixture()
        db_store.evaluation_runs.append(initial)
    return [EvaluationRunOut(**e) for e in db_store.evaluation_runs]


@router.post("/run-benchmark", response_model=EvaluationRunOut)
def run_benchmark():
    result = evaluate_against_ground_truth_fixture()
    db_store.evaluation_runs.insert(0, result)
    db_store.add_audit("evaluator", "RUN_EVALUATION_BENCHMARK", "evaluation", result["id"], {"meets_target": result["meets_target"]})
    return EvaluationRunOut(**result)
