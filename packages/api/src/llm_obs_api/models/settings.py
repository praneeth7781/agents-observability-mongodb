"""Pydantic models for application settings."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel


class ModelCostConfig(BaseModel):
    """Cost configuration for a specific LLM model."""

    model_name: str
    match_type: Literal["exact", "regex"] = "exact"
    input_cost_per_token: float
    output_cost_per_token: float


class ModelCostConfigList(BaseModel):
    """List of model cost configurations."""

    configs: list[ModelCostConfig]
