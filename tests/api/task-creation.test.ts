import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/v1/projects/[projectId]/tasks/route";

const { getSession, createTask } = vi.hoisted(() => ({
  getSession: vi.fn(),
  createTask: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession } },
}));

vi.mock("@/lib/controllers/project.controller", () => ({
  createTask,
}));

const projectId = "00000000-0000-4000-8000-000000000002";
const context = { params: Promise.resolve({ projectId }) };

beforeEach(() => {
  getSession.mockResolvedValue({ user: { id: "member-1" } });
  createTask.mockReset();
  createTask.mockResolvedValue({ id: "task-1" });
});

const createRequest = (body: string) => {
  return new Request(`http://localhost/api/v1/projects/${projectId}/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
};

describe("task creation endpoint", () => {
  it("creates a task with validated details for a workspace member", async () => {
    const response = await POST(
      createRequest(
        JSON.stringify({
          title: "  Write copy ",
          description: "  Draft the landing page. ",
          status: "IN_PROGRESS",
          priority: "HIGH",
          dueDate: "2026-11-15",
        }),
      ),
      context,
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: "task-1" });
    expect(createTask).toHaveBeenCalledWith({
      projectId,
      userId: "member-1",
      title: "Write copy",
      description: "Draft the landing page.",
      status: "IN_PROGRESS",
      priority: "HIGH",
      dueDate: new Date("2026-11-15T00:00:00.000Z"),
    });
  });

  it("accepts defaults and optional empty details", async () => {
    await POST(createRequest(JSON.stringify({ title: "Write copy" })), context);

    expect(createTask).toHaveBeenCalledWith({
      projectId,
      userId: "member-1",
      title: "Write copy",
    });
  });

  it("rejects malformed or invalid task requests", async () => {
    const invalidBody = await POST(
      createRequest(JSON.stringify({ title: "  ", priority: "P0" })),
      context,
    );
    expect(invalidBody.status).toBe(400);

    const invalidId = await POST(
      createRequest(JSON.stringify({ title: "Task" })),
      {
        params: Promise.resolve({ projectId: "invalid" }),
      },
    );
    expect(invalidId.status).toBe(404);
    expect(createTask).not.toHaveBeenCalled();
  });

  it("requires authentication", async () => {
    getSession.mockResolvedValue(null);

    const response = await POST(
      createRequest(JSON.stringify({ title: "Task" })),
      context,
    );

    expect(response.status).toBe(401);
    expect(createTask).not.toHaveBeenCalled();
  });
});
