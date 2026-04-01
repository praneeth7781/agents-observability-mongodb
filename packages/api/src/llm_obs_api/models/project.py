"""Pydantic models for projects."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class Project(BaseModel):
    project_id: str
    name: str
    description: str | None = None
    span_count: int = 0
    trace_count: int = 0
    last_active: datetime | None = None


class ProjectList(BaseModel):
    projects: list[Project]


class ProjectUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
