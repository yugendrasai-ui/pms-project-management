import { apiRequest } from "./client";
import type { Project, ProjectStatus } from "./types";

export function fetchProjects(search?: string): Promise<Project[]> {
  const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
  return apiRequest<Project[]>(`/projects${qs}`);
}

export function fetchProject(projectId: string): Promise<Project> {
  return apiRequest<Project>(`/projects/${projectId}`);
}

export function createProject(input: {
  key: string;
  name: string;
  description: string;
}): Promise<Project> {
  return apiRequest<Project>("/projects", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateProject(
  projectId: string,
  input: { name?: string; description?: string; status?: ProjectStatus },
): Promise<Project> {
  return apiRequest<Project>(`/projects/${projectId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteProject(projectId: string): Promise<{ deleted: boolean }> {
  return apiRequest<{ deleted: boolean }>(`/projects/${projectId}`, {
    method: "DELETE",
  });
}

export function addProjectMember(projectId: string, email: string): Promise<Project> {
  return apiRequest<Project>(`/projects/${projectId}/members`, {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function removeProjectMember(projectId: string, memberUserId: string): Promise<Project> {
  return apiRequest<Project>(`/projects/${projectId}/members/${memberUserId}`, {
    method: "DELETE",
  });
}
