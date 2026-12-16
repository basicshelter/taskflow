import type { TaskStatus } from "@/generated/prisma/client";

export type TaskSearchSuggestion = {
  id: string;
  title: string;
  status: TaskStatus;
  projectId: string;
  projectName: string;
  workspaceName: string;
};
