from fastapi import APIRouter

from llm_obs_api.db import get_collection
from llm_obs_api.models.project import Project, ProjectList, ProjectUpdate

router = APIRouter(prefix="/projects")


@router.get("", response_model=ProjectList)
async def list_projects():
    spans_col = get_collection("spans")
    projects_col = get_collection("projects")

    # Aggregate distinct project_ids with stats from spans
    pipeline = [
        {"$group": {
            "_id": "$project_id",
            "span_count": {"$sum": 1},
            "trace_ids": {"$addToSet": "$trace_id"},
            "last_active": {"$max": "$end_time"},
        }},
        {"$sort": {"last_active": -1}},
    ]
    agg_cursor = await spans_col.aggregate(pipeline)
    results = await agg_cursor.to_list(length=500)

    # Load metadata from projects collection
    meta_cursor = projects_col.find({})
    meta_docs = await meta_cursor.to_list(length=500)
    meta_map = {d["project_id"]: d for d in meta_docs}

    projects = []
    for row in results:
        pid = row["_id"] or "default"
        meta = meta_map.get(pid, {})
        projects.append(Project(
            project_id=pid,
            name=meta.get("name", pid),
            description=meta.get("description"),
            span_count=row["span_count"],
            trace_count=len(row["trace_ids"]),
            last_active=row["last_active"],
        ))

    return ProjectList(projects=projects)


@router.put("/{project_id}", response_model=Project)
async def update_project(project_id: str, update: ProjectUpdate):
    projects_col = get_collection("projects")

    update_dict = {}
    if update.name is not None:
        update_dict["name"] = update.name
    if update.description is not None:
        update_dict["description"] = update.description

    if update_dict:
        await projects_col.update_one(
            {"project_id": project_id},
            {"$set": {**update_dict, "project_id": project_id}},
            upsert=True,
        )

    return Project(
        project_id=project_id,
        name=update.name or project_id,
        description=update.description,
    )
