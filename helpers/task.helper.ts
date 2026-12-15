import type { TaskStatus } from "@/generated/prisma/enums";
import {
  taskPriorityLabels,
  taskStatusLabels,
} from "@/interfaces/project.interfaces";

export function isTaskStatus(value: string): value is TaskStatus {
  return Object.hasOwn(taskStatusLabels, value);
}

export function isTaskPriority(value: string): value is TaskPriority {
  return Object.hasOwn(taskPriorityLabels, value);
}
