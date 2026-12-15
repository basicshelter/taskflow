import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, PATCH } from "@/app/api/v1/tasks/[taskId]/route";

const { getSession, updateTask, deleteTask } = vi.hoisted(() => ({
  getSession: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession } },
}));

vi.mock("@/lib/controllers/project.controller", () => ({
  updateTask,
  deleteTask,
}));

const taskId = "00000000-0000-4000-8000-000000000003";
const context = { params: Promise.resolve({ taskId }) };

beforeEach(() => {
  getSession.mockResolvedValue({ user: { id: "member-1" } });
  updateTask.mockReset().mockResolvedValue({ id: taskId });
  deleteTask.mockReset().mockResolvedValue(undefined);
});

const createRequest = (method: string, body?: string) => {
  return new Request(`http://localhost/api/v1/tasks/${taskId}`, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body !== undefined && { body }),
  });
};

describe("task management endpoints", () => {
  it("validates and updates task fields for a workspace member", async () => {
    const response = await PATCH(
      createRequest(
        "PATCH",
        JSON.stringify({
          title: "  Updated title ",
          description: "  Details ",
          status: "IN_REVIEW",
          priority: "URGENT",
          dueDate: "2026-11-20",
          assigneeId: "member-2",
        }),
      ),
      context,
    );

    expect(response.status).toBe(200);
    expect(updateTask).toHaveBeenCalledWith({
      taskId,
      userId: "member-1",
      title: "Updated title",
      description: "Details",
      status: "IN_REVIEW",
      priority: "URGENT",
      dueDate: new Date("2026-11-20T00:00:00.000Z"),
      assigneeId: "member-2",
    });
  });

  it("allows clearing the due date and assignee", async () => {
    await PATCH(
      createRequest(
        "PATCH",
        JSON.stringify({ dueDate: null, assigneeId: null }),
      ),
      context,
    );

    expect(updateTask).toHaveBeenCalledWith({
      taskId,
      userId: "member-1",
      dueDate: null,
      assigneeId: null,
    });
  });

  it("rejects empty or invalid updates", async () => {
    const emptyResponse = await PATCH(createRequest("PATCH", "{}"), context);
    const invalidResponse = await PATCH(
      createRequest("PATCH", JSON.stringify({ status: "BLOCKED" })),
      context,
    );

    expect(emptyResponse.status).toBe(400);
    expect(invalidResponse.status).toBe(400);
    expect(updateTask).not.toHaveBeenCalled();
  });

  it("deletes tasks through the controller", async () => {
    const response = await DELETE(createRequest("DELETE"), context);

    expect(response.status).toBe(204);
    expect(deleteTask).toHaveBeenCalledWith({ taskId, userId: "member-1" });
  });

  it("requires authentication and valid task IDs", async () => {
    getSession.mockResolvedValue(null);
    const unauthenticated = await PATCH(
      createRequest("PATCH", JSON.stringify({ title: "Update" })),
      context,
    );
    expect(unauthenticated.status).toBe(401);

    getSession.mockResolvedValue({ user: { id: "member-1" } });
    const invalidId = await DELETE(createRequest("DELETE"), {
      params: Promise.resolve({ taskId: "invalid" }),
    });
    expect(invalidId.status).toBe(404);
    expect(updateTask).not.toHaveBeenCalled();
    expect(deleteTask).not.toHaveBeenCalled();
  });
});
