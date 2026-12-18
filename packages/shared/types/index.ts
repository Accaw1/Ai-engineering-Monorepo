/**
 * Shared types for transversal project apps.
 * Extend with domain types (e.g. Location, Sale, Customer) as needed.
 */

// Example placeholder — replace with your domain types
export type Id = string;

export interface BaseEntity {
  id: Id;
  createdAt?: string;
  updatedAt?: string;
}

export type IncidentStatus = "open" | "in_progress" | "resolved" | "discarded";
export type IncidentOrigin = "customer" | "branch" | "internal";
export type IncidentCategory = "equipment_failure" | "supply_issue" | "customer_complaint" | "staff_issue" | "facility_issue" | "pos_system" | "delivery_issue" | "other";
export interface Incident {
  id: string; title: string; description: string; category: IncidentCategory;
  status: IncidentStatus; origin: IncidentOrigin; branch: string;
  created_at: string; updated_at: string;
}
export interface IncidentSummary {
  total: number; by_status: Record<string, number>; by_category: Record<string, number>;
  by_origin: Record<string, number>; by_branch: Record<string, number>;
}
