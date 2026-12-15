import { z } from "zod";
import {
  HttpError,
  HttpErrorMessage,
  readJsonBody,
  requireUserId,
  validateInput,
  withApiErrorHandling,
} from "@/lib/api";
import { reorderTasks } from "@/lib/controllers/project.controller";

const reorderTasksSchema = z.object({
  status: z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"]),
  taskIds: z.array(z.uuid()),
  movedTask: z
    .object({
      id: z.uuid(),
      fromStatus: z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"]),
    })
    .optional(),
});

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export const PATCH = withApiErrorHandling(
  async (request: Request, { params }: RouteContext) => {
    const userId = await requireUserId(request);
    const { projectId } = await params;
    const parsedProjectId = z.uuid().safeParse(projectId);

    if (!parsedProjectId.success) {
      throw new HttpError(HttpErrorMessage.ProjectNotFound, 404);
    }

    const input = validateInput(
      reorderTasksSchema,
      await readJsonBody(request),
      "Provide a valid task status and ordered task IDs.",
    );

    const result = await reorderTasks({
      projectId: parsedProjectId.data,
      userId,
      ...input,
    });

    return Response.json(result);
  },
);
