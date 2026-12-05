import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { createProject, fetchProjects } from "../api/projects";
import { fetchWorkspaceActivity } from "../api/tasks";
import type { ActivityEntry, Project, ProjectStatus } from "../api/types";
import { AppShell } from "../components/AppShell";
import { Avatar } from "../components/Avatar";
import { IconFolder, IconPlus, IconSearch } from "../components/Icons";
import { ProjectModal } from "../components/ProjectModal";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export function ProjectsPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async (query?: string) => {
    setLoading(true);
    setError(null);
    try {
      const [list, act] = await Promise.all([fetchProjects(query), fetchWorkspaceActivity(20)]);
      setProjects(list);
      setActivityLog(act);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load projects.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load("");
  }, [load]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    load(search);
  };

  const handleCreate = async (values: {
    key: string;
    name: string;
    description: string;
    status: ProjectStatus;
  }) => {
    const created = await createProject({
      key: values.key,
      name: values.name,
      description: values.description,
    });
    pushToast({ kind: "success", title: `Created project ${created.key}` });
    await load(search);
  };

  return (
    <AppShell
      title="Projects"
      subtitle="Showing projects you own or have allocated tasks in. View other allocations across the workspace in the Activity Log bar."
      sectionLabel="Projects"
      backFallback="/dashboard"
      actions={
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <IconPlus />
          <span>New project</span>
        </button>
      }
    >
      <form
        onSubmit={handleSearchSubmit}
        style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem", marginBottom: "1.25rem" }}
      >
        <label htmlFor="project-search" className="skip-link">
          Search projects
        </label>
        <div className="search-field" style={{ flex: "1 1 260px" }}>
          <span className="search-field-icon">
            <IconSearch />
          </span>
          <input
            id="project-search"
            type="search"
            className="input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects by name, key, or description..."
          />
        </div>
        <button type="submit" className="btn">
          Search
        </button>
        {search && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setSearch("");
              load("");
            }}
          >
            Clear
          </button>
        )}
      </form>

      {loading && <LoadingState label="Loading accessible projects..." />}
      {!loading && error && <ErrorState message={error} onRetry={() => load(search)} />}

      {!loading && !error && (
        <div className="projects-workspace">
          <div>
            {projects.length === 0 ? (
              <EmptyState
                title="No matching projects"
                description={
                  search
                    ? "No projects matched your search query. Try clearing the search filter."
                    : "You do not own or have allocated tasks in any projects yet. Create a project or inspect the Activity Log bar."
                }
                action={
                  <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
                    Create project
                  </button>
                }
              />
            ) : (
              <div className="projects-grid">
                {projects.map((project) => {
                  const isOwner = user?.id === project.owner_id;
                  return (
                    <article
                      key={project.id}
                      className="panel project-card"
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        gap: "1rem",
                      }}
                    >
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                          <span className="mono tag tag-low" style={{ gap: "0.35rem" }}>
                            <IconFolder size={13} />
                            {project.key}
                          </span>
                          <div style={{ display: "flex", gap: "0.35rem" }}>
                            {isOwner && <span className="tag tag-completed">Owner</span>}
                            <span className={`tag ${project.status === "Active" ? "tag-progress" : "tag-todo"}`}>
                              {project.status}
                            </span>
                          </div>
                        </div>

                        <h2 style={{ marginTop: "0.75rem" }}>
                          <Link to={`/projects/${project.id}`} style={{ color: "inherit" }}>
                            {project.name}
                          </Link>
                        </h2>
                        <p className="field-hint" style={{ marginTop: "0.35rem" }}>
                          {project.description || "No project description provided."}
                        </p>

                        <div style={{ marginTop: "0.85rem" }}>
                          <div className="progress-track">
                            <div
                              className="progress-fill-done"
                              style={{
                                width: `${
                                  project.task_count > 0
                                    ? Math.round((project.completed_task_count / project.task_count) * 100)
                                    : 0
                                }%`,
                              }}
                            />
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          borderTop: "1px solid var(--border-hairline)",
                          paddingTop: "0.85rem",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "0.75rem",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
                          {project.members.slice(0, 4).map((m) => (
                            <Avatar key={m.user_id} name={m.full_name} size={26} />
                          ))}
                          {project.members.length > 4 && (
                            <span className="field-hint tabular">+{project.members.length - 4}</span>
                          )}
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                          <span className="field-hint tabular">
                            {project.completed_task_count}/{project.task_count} done
                          </span>
                          <Link to={`/projects/${project.id}`} className="btn btn-sm btn-secondary">
                            Open
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          <aside className="dashboard-right-rail" aria-label="Workspace activity log bar">
            <section>
              <div className="panel-header" style={{ marginBottom: "0.85rem" }}>
                <h2>Activity Log</h2>
                <span className="field-hint tabular">{activityLog.length}</span>
              </div>
              <p className="field-hint" style={{ marginBottom: "0.9rem" }}>
                Recent allocations, project updates, and handoffs across all workspace projects.
              </p>

              {activityLog.length === 0 ? (
                <p className="field-hint">No workspace activity logged yet.</p>
              ) : (
                <ol
                  style={{
                    listStyle: "none",
                    margin: 0,
                    padding: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.85rem",
                  }}
                >
                  {activityLog.map((entry) => (
                    <li key={entry.id} style={{ display: "flex", alignItems: "flex-start", gap: "0.65rem" }}>
                      <Avatar name={entry.actor_name} size={28} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: "0.82rem", fontWeight: 500, lineHeight: 1.38 }}>{entry.summary}</div>
                        <div className="field-hint tabular" style={{ fontSize: "0.74rem", marginTop: "0.15rem" }}>
                          {entry.actor_name} at {new Date(entry.created_at).toLocaleString()}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </aside>
        </div>
      )}

      <ProjectModal
        open={modalOpen}
        mode="create"
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreate}
      />
    </AppShell>
  );
}
