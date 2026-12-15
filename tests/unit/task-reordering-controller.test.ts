import { beforeEach, describe, expect, it, vi } from "vitest";
import { reorderTasks } from "@/lib/controllers/project.controller";

const { transaction, findProject, findTasks, updateTaskMany } = vi.hoisted(
  () => ({
    transaction: vi.fn(),
    findProject: vi.fn(),
    findTasks: vi.fn(),
    updateTaskMany: vi.fn(),
  }),
);

vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: transaction },
}));

const projectId = "00000000-0000-4000-8000-000000000002";
const firstTaskId = "00000000-0000-4000-8000-000000000003";
const secondTaskId = "00000000-0000-4000-8000-000000000004";
const thirdTaskId = "00000000-0000-4000-8000-000000000005";
const tx = {
  project: { findUnique: findProject },
  task: { findMany: findTasks, updateMany: updateTaskMany },
};

beforeEach(() => {
  transaction.mockReset().mockImplementation((operation) => operation(tx));
  findProject.mockReset().mockResolvedValue({
    id: projectId,
    archivedAt: null,
    workspace: { memberships: [{ userId: "member-1" }] },
  });
  findTasks
    .mockReset()
    .mockResolvedValue([{ id: firstTaskId }, { id: secondTaskId }]);
  updateTaskMany.mockReset().mockResolvedValue({ count: 1 });
});

describe("reorder tasks controller", () => {
  it("persists the requested order for every task in one status", async () => {
    await reorderTasks({
      projectId,
      userId: "member-1",
      status: "TODO",
      taskIds: [secondTaskId, firstTaskId],
    });

    expect(updateTaskMany).toHaveBeenNthCalledWith(1, {
      where: { id: secondTaskId, projectId, status: "TODO" },
      data: { position: 0 },
    });
    expect(updateTaskMany).toHaveBeenNthCalledWith(2, {
      where: { id: firstTaskId, projectId, status: "TODO" },
      data: { position: 1 },
    });
  });

  it("moves a task into the destination status and reindexes both columns", async () => {
    findTasks.mockImplementation(({ where: { status } }) =>
      Promise.resolve(
        status === "DONE"
          ? [{ id: secondTaskId }]
          : [{ id: firstTaskId }, { id: thirdTaskId }],
      ),
    );

    await reorderTasks({
      projectId,
      userId: "member-1",
      status: "DONE",
      taskIds: [firstTaskId, secondTaskId],
      movedTask: { id: firstTaskId, fromStatus: "IN_PROGRESS" },
    });

    expect(updateTaskMany).toHaveBeenNthCalledWith(1, {
      where: { id: firstTaskId, projectId, status: "IN_PROGRESS" },
      data: { position: 0, status: "DONE" },
    });
    expect(updateTaskMany).toHaveBeenNthCalledWith(2, {
      where: { id: secondTaskId, projectId, status: "DONE" },
      data: { position: 1 },
    });
    expect(updateTaskMany).toHaveBeenNthCalledWith(3, {
      where: { id: thirdTaskId, projectId, status: "IN_PROGRESS" },
      data: { position: 0 },
    });
  });

  it("rejects incomplete or duplicate orders without updating tasks", async () => {
    await expect(
      reorderTasks({
        projectId,
        userId: "member-1",
        status: "TODO",
        taskIds: [firstTaskId],
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      reorderTasks({
        projectId,
        userId: "member-1",
        status: "TODO",
        taskIds: [firstTaskId, firstTaskId],
      }),
    ).rejects.toMatchObject({ status: 400 });

    expect(updateTaskMany).not.toHaveBeenCalled();
  });

  it("rejects non-members and archived projects", async () => {
    findProject.mockResolvedValueOnce({
      id: projectId,
      archivedAt: null,
      workspace: { memberships: [] },
    });
    await expect(
      reorderTasks({
        projectId,
        userId: "outsider",
        status: "TODO",
        taskIds: [firstTaskId, secondTaskId],
      }),
    ).rejects.toMatchObject({ status: 403 });

    findProject.mockResolvedValueOnce({
      id: projectId,
      archivedAt: new Date("2026-01-01T00:00:00.000Z"),
      workspace: { memberships: [{ userId: "member-1" }] },
    });
    await expect(
      reorderTasks({
        projectId,
        userId: "member-1",
        status: "TODO",
        taskIds: [firstTaskId, secondTaskId],
      }),
    ).rejects.toMatchObject({ status: 409 });

    expect(updateTaskMany).not.toHaveBeenCalled();
  });
});
