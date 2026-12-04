import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { createProject, fetchProjects } from "../api/projects";
import type { Project, ProjectStatus } from "../api/types";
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
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async (query?: string) => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchProjects(query);
      setProjects(list);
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
      subtitle="Visible projects are filtered by PBAC-PROJ-01 (membership required)."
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

      {!loading && !error && projects.length === 0 && (
        <EmptyState
          title="No matching projects"
          description={
            search
              ? "No projects matched your search query. Try clearing the search filter."
              : "You are not a member of any projects yet. Create a project to get started."
          }
          action={
            <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
              Create project
            </button>
          }
        />
      )}

      {!loading && !error && projects.length > 0 && (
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

      <ProjectModal
        open={modalOpen}
        mode="create"
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreate}
      />
    </AppShell>
  );
}
