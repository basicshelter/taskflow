import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH } from "@/app/api/v1/projects/[projectId]/tasks/reorder/route";

const { getSession, reorderTasks } = vi.hoisted(() => ({
  getSession: vi.fn(),
  reorderTasks: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession } },
}));

vi.mock("@/lib/controllers/project.controller", () => ({
  reorderTasks,
}));

const projectId = "00000000-0000-4000-8000-000000000002";
const taskIds = [
  "00000000-0000-4000-8000-000000000003",
  "00000000-0000-4000-8000-000000000004",
];
const context = { params: Promise.resolve({ projectId }) };

beforeEach(() => {
  getSession.mockResolvedValue({ user: { id: "member-1" } });
  reorderTasks.mockReset().mockResolvedValue({ taskIds });
});

const createRequest = (body: string) => {
  return new Request(
    `http://localhost/api/v1/projects/${projectId}/tasks/reorder`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body,
    },
  );
};

describe("task reordering endpoint", () => {
  it("validates and delegates a task order for a status", async () => {
    const response = await PATCH(
      createRequest(JSON.stringify({ status: "TODO", taskIds })),
      context,
    );

    expect(response.status).toBe(200);
    expect(reorderTasks).toHaveBeenCalledWith({
      projectId,
      userId: "member-1",
      status: "TODO",
      taskIds,
    });
  });

  it("accepts a moved task in the destination status order", async () => {
    const movedTask = {
      id: taskIds[0],
      fromStatus: "IN_PROGRESS" as const,
    };
    const response = await PATCH(
      createRequest(JSON.stringify({ status: "DONE", taskIds, movedTask })),
      context,
    );

    expect(response.status).toBe(200);
    expect(reorderTasks).toHaveBeenCalledWith({
      projectId,
      userId: "member-1",
      status: "DONE",
      taskIds,
      movedTask,
    });
  });

  it("rejects malformed task orders and invalid project IDs", async () => {
    const invalidBody = await PATCH(
      createRequest(JSON.stringify({ status: "BLOCKED", taskIds })),
      context,
    );
    const invalidProject = await PATCH(
      createRequest(JSON.stringify({ status: "TODO", taskIds })),
      { params: Promise.resolve({ projectId: "invalid" }) },
    );

    expect(invalidBody.status).toBe(400);
    expect(invalidProject.status).toBe(404);
    expect(reorderTasks).not.toHaveBeenCalled();
  });
});
