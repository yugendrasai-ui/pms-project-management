import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { fetchDashboard } from "../api/dashboard";
import { createProject } from "../api/projects";
import { formatTaskStatus, type DashboardSummary, type Member, type ProjectStatus } from "../api/types";
import { AppShell } from "../components/AppShell";
import { Avatar } from "../components/Avatar";
import {
  IconActivity,
  IconCheckCircle,
  IconChecklist,
  IconClock,
  IconFolder,
  IconPlus,
} from "../components/Icons";
import { ProjectModal } from "../components/ProjectModal";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";
import { useToast } from "../context/ToastContext";

function statusClass(status: string): string {
  if (status === "Completed") return "tag tag-completed";
  if (status === "In Progress") return "tag tag-progress";
  return "tag tag-todo";
}

function priorityClass(priority: string): string {
  if (priority === "High") return "tag tag-high";
  if (priority === "Medium") return "tag tag-medium";
  return "tag tag-low";
}

function TaskStatusDonut({
  todo,
  inProgress,
  completed,
}: {
  todo: number;
  inProgress: number;
  completed: number;
}) {
  const total = todo + inProgress + completed;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  const segments = [
    { label: "Completed", count: completed, color: "#16a34a" },
    { label: "In Progress", count: inProgress, color: "#4f46e5" },
    { label: "Yet to Do", count: todo, color: "#334155" },
  ];

  let cumulativeOffset = 0;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "1.35rem", flexWrap: "wrap" }}>
      <svg width="118" height="118" viewBox="0 0 118 118" role="img" aria-label="Task status distribution">
        <circle cx="59" cy="59" r={radius} fill="none" stroke="var(--bg-muted)" strokeWidth="16" />
        {total > 0 &&
          segments.map((seg) => {
            if (seg.count === 0) return null;
            const segLen = (seg.count / total) * circumference;
            const dashArray = `${segLen} ${circumference - segLen}`;
            const dashOffset = -cumulativeOffset;
            cumulativeOffset += segLen;
            return (
              <circle
                key={seg.label}
                cx="59"
                cy="59"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="16"
                strokeDasharray={dashArray}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 59 59)"
              />
            );
          })}
        <text
          x="59"
          y="55"
          textAnchor="middle"
          fill="var(--text-primary)"
          style={{ fontSize: "18px", fontWeight: 700, fontFamily: '"Plus Jakarta Sans", sans-serif' }}
        >
          {total}
        </text>
        <text
          x="59"
          y="72"
          textAnchor="middle"
          fill="var(--text-secondary)"
          style={{ fontSize: "11px", fontWeight: 500 }}
        >
          Tasks
        </text>
      </svg>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem", flex: "1 1 130px", minWidth: 0 }}>
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.count / total) * 100) : 0;
          return (
            <div
              key={seg.label}
              style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", fontSize: "0.85rem" }}>
                <span
                  style={{
                    width: "9px",
                    height: "9px",
                    borderRadius: "50%",
                    backgroundColor: seg.color,
                    display: "inline-block",
                  }}
                />
                <span>{seg.label}</span>
              </span>
              <span className="tabular" style={{ fontWeight: 600, fontSize: "0.85rem" }}>
                {seg.count} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { pushToast } = useToast();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const summary = await fetchDashboard();
      setData(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const teammates = useMemo<Member[]>(() => {
    if (!data) return [];
    const byId = new Map<string, Member>();
    for (const proj of data.recent_projects) {
      for (const m of proj.members) {
        if (!byId.has(m.user_id)) {
          byId.set(m.user_id, m);
        }
      }
    }
    return Array.from(byId.values());
  }, [data]);

  const handleCreateProject = async (values: {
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
    pushToast({ kind: "success", title: `Created project ${created.key}`, detail: created.name });
    await load();
  };

  const todoCount = data?.status_counts?.["Todo"] ?? 0;
  const inProgressCount = data?.status_counts?.["In Progress"] ?? 0;
  const completedCount = data?.status_counts?.["Completed"] ?? data?.completed_tasks ?? 0;
  const highCount = data?.priority_counts?.["High"] ?? 0;
  const medCount = data?.priority_counts?.["Medium"] ?? 0;
  const lowCount = data?.priority_counts?.["Low"] ?? 0;

  const barItems = [
    { label: "Yet to Do", fullLabel: "Yet to Do", count: todoCount, color: "#334155" },
    { label: "Progress", fullLabel: "In Progress", count: inProgressCount, color: "#4f46e5" },
    { label: "Done", fullLabel: "Completed", count: completedCount, color: "#16a34a" },
    { label: "High", fullLabel: "High priority", count: highCount, color: "#dc2626" },
    { label: "Medium", fullLabel: "Medium priority", count: medCount, color: "#d97706" },
    { label: "Low", fullLabel: "Low priority", count: lowCount, color: "#2563eb" },
  ];
  const maxBar = Math.max(1, ...barItems.map((b) => b.count));

  return (
    <AppShell
      title="Projects Overview"
      subtitle="Live workspace metrics, task distribution, and PBAC-audited activity."
      sectionLabel="Dashboard"
      actions={
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <IconPlus />
          <span>New project</span>
        </button>
      }
    >
      {loading && <LoadingState label="Loading dashboard metrics..." />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && data && (
        <div className="dashboard-shell">
          {/* Center Analytics Column */}
          <div className="dashboard-center">
            <section aria-label="Workspace statistics" className="kpi-strip">
              <div className="kpi-cell">
                <div className="kpi-head">
                  <span className="kpi-label">Total Projects</span>
                  <span className="kpi-icon">
                    <IconFolder />
                  </span>
                </div>
                <span className="kpi-value tabular">{data.total_projects}</span>
              </div>
              <div className="kpi-cell kpi-slate">
                <div className="kpi-head">
                  <span className="kpi-label">Active Projects</span>
                  <span className="kpi-icon">
                    <IconActivity />
                  </span>
                </div>
                <span className="kpi-value tabular">{data.active_projects}</span>
              </div>
              <div className="kpi-cell kpi-amber">
                <div className="kpi-head">
                  <span className="kpi-label">Total Tasks</span>
                  <span className="kpi-icon">
                    <IconChecklist />
                  </span>
                </div>
                <span className="kpi-value tabular">{data.total_tasks}</span>
              </div>
              <div className="kpi-cell kpi-green">
                <div className="kpi-head">
                  <span className="kpi-label">Completed Tasks</span>
                  <span className="kpi-icon">
                    <IconCheckCircle />
                  </span>
                </div>
                <span className="kpi-value tabular">{data.completed_tasks}</span>
              </div>
              <div className="kpi-cell kpi-red">
                <div className="kpi-head">
                  <span className="kpi-label">Pending Tasks</span>
                  <span className="kpi-icon">
                    <IconClock />
                  </span>
                </div>
                <span className="kpi-value tabular">{data.pending_tasks}</span>
              </div>
            </section>

            {/* Middle Row: Donut Chart + 6-Bar Overview Chart */}
            <div className="dashboard-mid-grid">
              <section className="panel" aria-label="Task status distribution">
                <div className="panel-header">
                  <h2>Task Status</h2>
                  <span className="field-hint">Live DB</span>
                </div>
                <TaskStatusDonut todo={todoCount} inProgress={inProgressCount} completed={completedCount} />
              </section>

              <section className="panel" aria-label="Tasks overview chart">
                <div className="panel-header">
                  <h2>Tasks Overview</h2>
                  <span className="field-hint tabular">{data.total_tasks} total tasks</span>
                </div>

                <div className="bar-chart" role="img" aria-label="Task counts by status and priority">
                  {barItems.map((bar) => {
                    const pct = bar.count === 0 ? 6 : Math.max(12, Math.round((bar.count / maxBar) * 100));
                    return (
                      <div key={bar.label} className="bar-col" title={`${bar.fullLabel}: ${bar.count}`}>
                        <span className="bar-count tabular">{bar.count}</span>
                        <div
                          className="bar-rect"
                          style={{
                            height: `${pct}%`,
                            backgroundColor: bar.color,
                            opacity: bar.count === 0 ? 0.2 : 0.92,
                          }}
                        />
                        <span className="bar-label">{bar.label}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Full-width Recent Tasks Table */}
            <section className="panel" aria-label="Recent tasks">
              <div className="panel-header">
                <h2>Tasks</h2>
                <Link to="/projects" className="field-hint" style={{ fontWeight: 600 }}>
                  Open projects
                </Link>
              </div>

              {data.upcoming_tasks.length === 0 ? (
                <EmptyState
                  title="No tasks yet"
                  description="Create a project and add tasks to inspect status and priority breakdown here."
                />
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Task</th>
                        <th>Assigned to</th>
                        <th>Priority</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.upcoming_tasks.map((task) => (
                        <tr key={task.id}>
                          <td>
                            <Link
                              to={`/tasks/${task.id}`}
                              style={{
                                fontWeight: 600,
                                color: "var(--text-primary)",
                                display: "inline-flex",
                                alignItems: "baseline",
                                gap: "0.45rem",
                              }}
                            >
                              <span className="task-key-inline">{task.task_key}</span>
                              <span>{task.title}</span>
                            </Link>
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            {task.assignee_name ? (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                                <Avatar name={task.assignee_name} size={22} />
                                <span>{task.assignee_name}</span>
                              </span>
                            ) : (
                              <span className="field-hint">Unassigned</span>
                            )}
                          </td>
                          <td>
                            <span className={priorityClass(task.priority)}>
                              <span className="tag-dot" />
                              {task.priority}
                            </span>
                          </td>
                          <td>
                            <span className={statusClass(task.status)}>{formatTaskStatus(task.status)}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="panel" aria-label="Accessible projects">
              <div className="panel-header">
                <h2>Your Projects</h2>
                <Link to="/projects" className="btn btn-sm">
                  View all projects
                </Link>
              </div>

              {data.recent_projects.length === 0 ? (
                <EmptyState
                  title="No projects yet"
                  description="Create your first project to organize tasks and collaborate with team members."
                  action={
                    <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
                      Create project
                    </button>
                  }
                />
              ) : (
                <div className="projects-grid">
                  {data.recent_projects.map((project) => (
                    <Link
                      key={project.id}
                      to={`/projects/${project.id}`}
                      className="panel-bordered"
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.5rem",
                        textDecoration: "none",
                        color: "inherit",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                        <span className="mono tag tag-low">{project.key}</span>
                        <span className={`tag ${project.status === "Active" ? "tag-progress" : "tag-todo"}`}>
                          {project.status}
                        </span>
                      </div>
                      <div style={{ fontWeight: 600 }}>{project.name}</div>
                      <div className="field-hint tabular">
                        {project.members.length} members, {project.completed_task_count}/{project.task_count} done
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Feed Rail: Activities & Team Members */}
          <aside className="dashboard-right-rail" aria-label="Workspace activities and teammates">
            <section aria-label="Activities">
              <div className="panel-header" style={{ marginBottom: "0.85rem" }}>
                <h2>Activities</h2>
              </div>

              {data.recent_activity.length === 0 ? (
                <p className="field-hint">Actions across your projects and tasks will appear here.</p>
              ) : (
                <ol
                  style={{
                    listStyle: "none",
                    margin: 0,
                    padding: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.9rem",
                  }}
                >
                  {data.recent_activity.slice(0, 7).map((entry) => (
                    <li key={entry.id} style={{ display: "flex", alignItems: "flex-start", gap: "0.65rem" }}>
                      <Avatar name={entry.actor_name} size={28} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: "0.83rem", fontWeight: 500, lineHeight: 1.35 }}>{entry.summary}</div>
                        <div className="field-hint tabular" style={{ fontSize: "0.75rem", marginTop: "0.15rem" }}>
                          {new Date(entry.created_at).toLocaleString()}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section
              aria-label="Team members"
              style={{ borderTop: "1px solid var(--border-hairline)", paddingTop: "1.15rem" }}
            >
              <div className="panel-header" style={{ marginBottom: "0.85rem" }}>
                <h2>Team Members</h2>
                <span className="field-hint tabular">{teammates.length}</span>
              </div>

              {teammates.length === 0 ? (
                <p className="field-hint">Teammates from your projects appear here.</p>
              ) : (
                <ul
                  style={{
                    listStyle: "none",
                    margin: 0,
                    padding: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.7rem",
                  }}
                >
                  {teammates.map((member) => (
                    <li key={member.user_id} style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                      <Avatar name={member.full_name} size={28} />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: "0.85rem",
                            fontWeight: 500,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {member.full_name}
                        </div>
                        <div
                          className="field-hint"
                          style={{
                            fontSize: "0.75rem",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {member.email}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      )}

      <ProjectModal
        open={modalOpen}
        mode="create"
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreateProject}
      />
    </AppShell>
  );
}
