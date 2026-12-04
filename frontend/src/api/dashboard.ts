import { apiRequest } from "./client";
import type { DashboardSummary, PolicySet } from "./types";

export function fetchDashboard(): Promise<DashboardSummary> {
  return apiRequest<DashboardSummary>("/dashboard");
}

export function fetchPolicies(): Promise<PolicySet> {
  return apiRequest<PolicySet>("/policies");
}
