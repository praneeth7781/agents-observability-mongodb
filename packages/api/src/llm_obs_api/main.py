"""FastAPI application for LLM trace observability."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from llm_obs_api.config import APIConfig
from llm_obs_api.db import connect, disconnect
from llm_obs_api.routes import health, traces, spans, settings, projects

config = APIConfig()

import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect(config.mongodb_uri, config.db_name)
    yield
    await disconnect()


app = FastAPI(
    title="LLM Observability API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.cors_origins.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/api/v1")
app.include_router(traces.router, prefix="/api/v1")
app.include_router(spans.router, prefix="/api/v1")
app.include_router(settings.router, prefix="/api/v1")
app.include_router(projects.router, prefix="/api/v1")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("llm_obs_api.main:app", host="0.0.0.0", port=config.api_port, reload=True)
