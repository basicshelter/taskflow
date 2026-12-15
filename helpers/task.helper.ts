import type { TaskStatus } from "@/generated/prisma/enums";
import {
  taskPriorityLabels,
  taskStatusLabels,
} from "@/interfaces/project.interface";

export const isTaskStatus = (value: string): value is TaskStatus => {
  return Object.hasOwn(taskStatusLabels, value);
};

export const isTaskPriority = (value: string): value is TaskPriority => {
  return Object.hasOwn(taskPriorityLabels, value);
};
