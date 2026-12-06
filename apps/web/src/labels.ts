// The words the board shows for each state and priority, in the order it shows them.
import type { IssueState, Priority } from "./schema";

export const STATES: { value: IssueState; label: string }[] = [
  { value: "backlog", label: "Backlog" },
  { value: "todo", label: "Todo" },
  { value: "in_progress", label: "In progress" },
  { value: "in_review", label: "In review" },
  { value: "done", label: "Done" },
  { value: "canceled", label: "Canceled" },
];

export const PRIORITIES: { value: Priority; label: string }[] = [
  { value: "urgent", label: "Urgent" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
  { value: "none", label: "No priority" },
];

export function stateLabel(state: IssueState): string {
  return STATES.find((entry) => entry.value === state)?.label ?? state;
}

export function priorityLabel(priority: Priority): string {
  return PRIORITIES.find((entry) => entry.value === priority)?.label ?? priority;
}

// Lower number means show it higher in a column.
export function priorityRank(priority: Priority): number {
  return PRIORITIES.findIndex((entry) => entry.value === priority);
}

export function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}
