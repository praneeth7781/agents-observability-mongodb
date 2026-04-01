from fastapi import APIRouter

from llm_obs_api.db import get_db

router = APIRouter()


@router.get("/health")
async def health_check():
    try:
        await get_db().command("ping")
        return {"status": "ok", "database": "connected"}
    except Exception as e:
        return {"status": "error", "database": str(e)}
