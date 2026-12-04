use std::collections::HashSet;

use chrono::{DateTime, Utc};
use serde::Serialize;
use serde_json::Value;
use sqlx::{FromRow, PgPool};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

use super::{collaborators, projects, validation};

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct WorkflowSummary {
    id: Uuid,
    project_id: Uuid,
    name: String,
    created_at: DateTime<Utc>,
    updated_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, FromRow)]
pub struct Workflow {
    #[serde(flatten)]
    #[sqlx(flatten)]
    summary: WorkflowSummary,
    graph: Value,
}

/// Workflows of a project the caller can read (owner or supervisor).
pub async fn list(db: &PgPool, user: Uuid, project_id: Uuid) -> AppResult<Vec<WorkflowSummary>> {
    projects::ensure_readable(db, user, project_id).await?;
    Ok(sqlx::query_as(&format!(
        "SELECT w.id, w.project_id, w.name, w.created_at, w.updated_at
         FROM workflows w JOIN projects p ON p.id = w.project_id
         WHERE w.project_id = $1 AND {}
         ORDER BY w.updated_at DESC, w.id",
        projects::can_read(2)
    ))
    .bind(project_id)
    .bind(user)
    .fetch_all(db)
    .await?)
}

pub async fn create(
    db: &PgPool,
    owner: Uuid,
    project_id: Uuid,
    name: &str,
    graph: &Value,
) -> AppResult<Workflow> {
    sqlx::query_as(
        "INSERT INTO workflows (id, project_id, name, graph)
         SELECT $3, p.id, $4, $5 FROM projects p
         WHERE p.id = $1 AND p.owner_id = $2
         FOR KEY SHARE
         RETURNING id, project_id, name, graph, created_at, updated_at",
    )
    .bind(project_id)
    .bind(owner)
    .bind(Uuid::new_v4())
    .bind(name)
    .bind(graph)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}

/// Readable by the owner, supervisors (see `supervision`) and invited
/// classmates (see `collaborators`).
pub async fn find(db: &PgPool, user: Uuid, project_id: Uuid, id: Uuid) -> AppResult<Workflow> {
    sqlx::query_as(&format!(
        "SELECT w.id, w.project_id, w.name, w.graph, w.created_at, w.updated_at
         FROM workflows w JOIN projects p ON p.id = w.project_id
         WHERE w.project_id = $1 AND ({} OR {}) AND w.id = $3",
        projects::can_read(2),
        collaborators::invited_sql(2, false)
    ))
    .bind(project_id)
    .bind(user)
    .bind(id)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}

/// Owner of a workflow the caller can read (owner, supervisor or invited).
pub async fn owner_of(db: &PgPool, user: Uuid, id: Uuid) -> AppResult<Uuid> {
    sqlx::query_scalar(&format!(
        "SELECT p.owner_id FROM workflows w JOIN projects p ON p.id = w.project_id
         WHERE w.id = $1 AND ({} OR {})",
        projects::can_read(2),
        collaborators::invited_sql(2, false)
    ))
    .bind(id)
    .bind(user)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}

/// The owner, a supervisor helping them live or an invited editor saves the graph.
pub async fn update(
    db: &PgPool,
    user: Uuid,
    project_id: Uuid,
    id: Uuid,
    name: Option<&str>,
    graph: &Value,
) -> AppResult<Workflow> {
    sqlx::query_as(&format!(
        "UPDATE workflows w
         SET name = COALESCE($4, w.name), graph = $5, updated_at = clock_timestamp()
         FROM projects p
         WHERE p.id = w.project_id AND p.id = $1 AND w.id = $3
           AND (p.owner_id = $2 OR {} OR {})
         RETURNING w.id, w.project_id, w.name, w.graph, w.created_at, w.updated_at",
        super::supervision::supervises_sql(2, "p.owner_id"),
        collaborators::invited_sql(2, true)
    ))
    .bind(project_id)
    .bind(user)
    .bind(id)
    .bind(name)
    .bind(graph)
    .fetch_optional(db)
    .await?
    .ok_or(AppError::NotFound)
}

pub async fn delete(db: &PgPool, owner: Uuid, project_id: Uuid, id: Uuid) -> AppResult<()> {
    let deleted = sqlx::query(
        "DELETE FROM workflows w
         USING projects p
         WHERE p.id = w.project_id AND p.id = $1 AND p.owner_id = $2 AND w.id = $3",
    )
    .bind(project_id)
    .bind(owner)
    .bind(id)
    .execute(db)
    .await?
    .rows_affected();
    if deleted == 0 {
        return Err(AppError::NotFound);
    }
    Ok(())
}

pub fn validate_graph(graph: &Value) -> AppResult<()> {
    let nodes = graph["nodes"]
        .as_array()
        .ok_or_else(|| AppError::Validation("graph.nodes must be an array".into()))?;
    let edges = graph["edges"]
        .as_array()
        .ok_or_else(|| AppError::Validation("graph.edges must be an array".into()))?;

    let mut node_ids = HashSet::with_capacity(nodes.len());
    for (index, node) in nodes.iter().enumerate() {
        let id = graph_id(node, "nodes", index, "id")?;
        if !node_ids.insert(id) {
            return Err(AppError::Validation("graph node IDs must be unique".into()));
        }
    }

    let mut edge_ids = HashSet::with_capacity(edges.len());
    for (index, edge) in edges.iter().enumerate() {
        let id = graph_id(edge, "edges", index, "id")?;
        if !edge_ids.insert(id) {
            return Err(AppError::Validation("graph edge IDs must be unique".into()));
        }
        for field in ["source", "target"] {
            let endpoint = graph_id(edge, "edges", index, field)?;
            if !node_ids.contains(endpoint) {
                return Err(AppError::Validation(format!(
                    "graph.edges[{index}].{field} must reference a node"
                )));
            }
        }
    }
    validate_json_strings(graph)
}

fn graph_id<'a>(
    item: &'a Value,
    collection: &str,
    index: usize,
    field: &str,
) -> AppResult<&'a str> {
    item[field]
        .as_str()
        .filter(|id| !id.trim().is_empty())
        .ok_or_else(|| {
            AppError::Validation(format!(
                "graph.{collection}[{index}].{field} must be a non-empty string"
            ))
        })
}

pub fn validate_name(name: &str) -> AppResult<String> {
    validate_no_nul(name)?;
    validation::text("name", name, 1, 120)
}

fn validate_no_nul(value: &str) -> AppResult<()> {
    if value.contains('\0') {
        return Err(AppError::Validation("strings cannot contain NUL".into()));
    }
    Ok(())
}

// PostgreSQL rejects NUL even when it is escaped in a JSONB string.
fn validate_json_strings(value: &Value) -> AppResult<()> {
    match value {
        Value::String(value) => validate_no_nul(value),
        Value::Array(values) => values.iter().try_for_each(validate_json_strings),
        Value::Object(fields) => {
            for (key, value) in fields {
                validate_no_nul(key)?;
                validate_json_strings(value)?;
            }
            Ok(())
        }
        _ => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn accepts_empty_canvas_and_graphlab_fields() {
        validate_graph(&json!({"nodes": [], "edges": []})).unwrap();
        validate_graph(&json!({
            "nodes": [
                {"id": "p", "type": "prompt", "position": {"x": 0, "y": 2}, "data": {"text": "test"}},
                {"id": "g", "type": "generate", "data": {}}
            ],
            "edges": [{"id": "e", "source": "p", "target": "g", "targetHandle": "prompt"}],
            "nodeCounters": {"prompt": 1},
            "viewport": {"x": 1, "y": 2, "zoom": 0.8}
        }))
        .unwrap();
    }

    #[test]
    fn rejects_invalid_graphs() {
        for graph in [
            json!(null),
            json!({"nodes": []}),
            json!({"nodes": [], "edges": {}}),
            json!({"nodes": ["node"], "edges": []}),
            json!({"nodes": [{"id": " "}], "edges": []}),
            json!({"nodes": [{"id": "n"}, {"id": "n"}], "edges": []}),
            json!({"nodes": [{"id": "n"}], "edges": [{"id": "e", "source": "n"}]}),
            json!({"nodes": [{"id": "n"}], "edges": [{"id": "e", "source": "n", "target": "absent"}]}),
            json!({
                "nodes": [{"id": "n"}],
                "edges": [
                    {"id": "e", "source": "n", "target": "n"},
                    {"id": "e", "source": "n", "target": "n"}
                ]
            }),
            json!({"nodes": [], "edges": [], "extra": ["bad\0value"]}),
        ] {
            assert!(
                matches!(validate_graph(&graph), Err(AppError::Validation(_))),
                "{graph}"
            );
        }
    }
}
