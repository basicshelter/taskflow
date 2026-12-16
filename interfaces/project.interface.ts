import type { TaskPriority, TaskStatus } from "@/generated/prisma/client";

export type ProjectTask = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: Date | null;
  assigneeId: string | null;
  creatorName: string | null;
  assigneeName: string | null;
};

export type WorkspaceMember = {
  id: string;
  name: string;
};

export type TaskUpdateInput = {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  assigneeId?: string | null;
};

export type ProjectBoardProps = {
  project: {
    id: string;
    name: string;
    description: string | null;
    isArchived: boolean;
    workspaceMembers: WorkspaceMember[];
    tasks: ProjectTask[];
  };
  workspaceId: string;
  userName: string;
  initialTaskId?: string | null;
};

export const taskStatusLabels: Record<TaskStatus, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  IN_REVIEW: "In review",
  DONE: "Done",
};

export const taskPriorityLabels: Record<TaskPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};
