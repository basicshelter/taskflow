import { z } from "zod";
import {
  HttpError,
  HttpErrorMessage,
  readJsonBody,
  requireUserId,
  validateInput,
  withApiErrorHandling,
} from "@/lib/api";
import { createTask } from "@/lib/controllers/project.controller";

const createTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  dueDate: z.iso.date().nullable().optional(),
});

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export const POST = withApiErrorHandling(
  async (request: Request, { params }: RouteContext) => {
    const userId = await requireUserId(request);
    const { projectId } = await params;
    const parsedProjectId = z.uuid().safeParse(projectId);

    if (!parsedProjectId.success) {
      throw new HttpError(HttpErrorMessage.ProjectNotFound, 404);
    }

    const input = validateInput(
      createTaskSchema,
      await readJsonBody(request),
      "Provide a valid task title, description, priority, status, and due date.",
    );
    const { dueDate, ...taskInput } = input;
    const task = await createTask({
      projectId: parsedProjectId.data,
      userId,
      ...taskInput,
      ...(dueDate && {
        dueDate: new Date(`${dueDate}T00:00:00.000Z`),
      }),
    });

    return Response.json(task, { status: 201 });
  },
);
