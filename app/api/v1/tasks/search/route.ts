import { z } from "zod";
import { requireUserId, validateInput, withApiErrorHandling } from "@/lib/api";
import { searchTasks } from "@/lib/controllers/task-search.controller";

const searchQuerySchema = z.string().trim().min(1).max(100);

export const GET = withApiErrorHandling(async (request: Request) => {
  const userId = await requireUserId(request);
  const query = new URL(request.url).searchParams.get("q");

  if (query === null) {
    return Response.json([]);
  }

  const validatedQuery = validateInput(
    searchQuerySchema,
    query,
    "Provide a search query of up to 100 characters.",
  );

  return Response.json(await searchTasks(userId, validatedQuery));
});
