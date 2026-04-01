import re

from fastapi import APIRouter, HTTPException

from llm_obs_api.db import get_collection
from llm_obs_api.models.settings import ModelCostConfig, ModelCostConfigList

router = APIRouter(prefix="/settings")

COST_COLLECTION = "model_costs"


@router.get("/model-costs", response_model=ModelCostConfigList)
async def list_model_costs():
    collection = get_collection(COST_COLLECTION)
    cursor = collection.find({}).sort("model_name", 1)
    docs = await cursor.to_list(length=500)
    configs = []
    for doc in docs:
        doc.pop("_id", None)
        configs.append(ModelCostConfig(**doc))
    return ModelCostConfigList(configs=configs)


@router.put("/model-costs", response_model=ModelCostConfig)
async def upsert_model_cost(config: ModelCostConfig):
    if config.match_type == "regex":
        try:
            re.compile(config.model_name)
        except re.error as e:
            raise HTTPException(status_code=422, detail=f"Invalid regex pattern: {e}")

    collection = get_collection(COST_COLLECTION)
    await collection.update_one(
        {"model_name": config.model_name},
        {"$set": config.model_dump()},
        upsert=True,
    )
    return config


@router.delete("/model-costs/{model_name}")
async def delete_model_cost(model_name: str):
    collection = get_collection(COST_COLLECTION)
    result = await collection.delete_one({"model_name": model_name})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail=f"Model cost config '{model_name}' not found")
    return {"deleted": model_name}
