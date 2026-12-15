import { z } from "zod";
import {
  HttpError,
  readJsonBody,
  requireUserId,
  validateInput,
  withApiErrorHandling,
} from "@/lib/api";
import { deleteTask, updateTask } from "@/lib/controllers/project.controller";

const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    status: z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"]).optional(),
    priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
    dueDate: z.iso.date().nullable().optional(),
    assigneeId: z.string().min(1).nullable().optional(),
  })
  .refine((input) => Object.values(input).some((value) => value !== undefined));

type RouteContext = {
  params: Promise<{ taskId: string }>;
};

const parseTaskId = (taskId: string) => {
  const parsedTaskId = z.uuid().safeParse(taskId);

  if (!parsedTaskId.success) {
    throw new HttpError("Task not found.", 404);
  }

  return parsedTaskId.data;
};

export const PATCH = withApiErrorHandling(
  async (request: Request, { params }: RouteContext) => {
    const userId = await requireUserId(request);
    const { taskId } = await params;
    const input = validateInput(
      updateTaskSchema,
      await readJsonBody(request),
      "Provide at least one valid task field to update.",
    );
    const parsedTaskId = parseTaskId(taskId);
    const { dueDate, ...taskInput } = input;
    const task = await updateTask({
      taskId: parsedTaskId,
      userId,
      ...taskInput,
      ...(dueDate !== undefined && {
        dueDate: dueDate ? new Date(`${dueDate}T00:00:00.000Z`) : null,
      }),
    });

    return Response.json(task);
  },
);

export const DELETE = withApiErrorHandling(
  async (request: Request, { params }: RouteContext) => {
    const userId = await requireUserId(request);
    const { taskId } = await params;
    await deleteTask({ taskId: parseTaskId(taskId), userId });
    return new Response(null, { status: 204 });
  },
);
