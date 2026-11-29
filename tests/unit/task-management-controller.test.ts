import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteTask, updateTask } from "@/lib/controllers/project.controller";

const {
  transaction,
  findTask,
  updateTaskRecord,
  deleteTaskRecord,
  findMembership,
} = vi.hoisted(() => ({
  transaction: vi.fn(),
  findTask: vi.fn(),
  updateTaskRecord: vi.fn(),
  deleteTaskRecord: vi.fn(),
  findMembership: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: transaction,
  },
}));

const taskId = "00000000-0000-4000-8000-000000000003";
const workspaceId = "00000000-0000-4000-8000-000000000001";
const tx = {
  task: {
    findUnique: findTask,
    update: updateTaskRecord,
    delete: deleteTaskRecord,
  },
  workspaceMembership: { findUnique: findMembership },
};

beforeEach(() => {
  transaction.mockReset().mockImplementation((operation) => operation(tx));
  findTask.mockReset().mockResolvedValue({
    id: taskId,
    project: {
      id: "00000000-0000-4000-8000-000000000002",
      archivedAt: null,
      workspaceId,
      workspace: { memberships: [{ userId: "member-1" }] },
    },
  });
  updateTaskRecord.mockReset().mockResolvedValue({ id: taskId });
  deleteTaskRecord.mockReset().mockResolvedValue(undefined);
  findMembership.mockReset().mockResolvedValue({ userId: "member-2" });
});

describe("task management controller", () => {
  it("allows any workspace member to update task details and assign a member", async () => {
    const dueDate = new Date("2026-11-20T00:00:00.000Z");
    await expect(
      updateTask({
        taskId,
        userId: "member-1",
        title: "Updated title",
        description: "Details",
        status: "IN_REVIEW",
        priority: "URGENT",
        dueDate,
        assigneeId: "member-2",
      }),
    ).resolves.toEqual({ id: taskId });

    expect(findMembership).toHaveBeenCalledWith({
      where: { workspaceId_userId: { workspaceId, userId: "member-2" } },
      select: { userId: true },
    });
    expect(updateTaskRecord).toHaveBeenCalledWith({
      where: { id: taskId },
      data: {
        title: "Updated title",
        description: "Details",
        status: "IN_REVIEW",
        priority: "URGENT",
        dueDate,
        assigneeId: "member-2",
      },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        priority: true,
        dueDate: true,
        assigneeId: true,
      },
    });
  });

  it("rejects assignees outside the workspace", async () => {
    findMembership.mockResolvedValue(null);

    await expect(
      updateTask({
        taskId,
        userId: "member-1",
        assigneeId: "outsider",
      }),
    ).rejects.toMatchObject({ status: 400 });

    expect(updateTaskRecord).not.toHaveBeenCalled();
  });

  it("clears an empty description", async () => {
    await updateTask({
      taskId,
      userId: "member-1",
      description: "",
    });

    expect(updateTaskRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { description: null },
      }),
    );
  });

  it("rejects non-members from updating or deleting tasks", async () => {
    findTask.mockResolvedValue({
      id: taskId,
      project: {
        id: "00000000-0000-4000-8000-000000000002",
        archivedAt: null,
        workspaceId,
        workspace: { memberships: [] },
      },
    });

    await expect(
      updateTask({ taskId, userId: "outsider", title: "Update" }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      deleteTask({ taskId, userId: "outsider" }),
    ).rejects.toMatchObject({ status: 403 });

    expect(updateTaskRecord).not.toHaveBeenCalled();
    expect(deleteTaskRecord).not.toHaveBeenCalled();
  });

  it("keeps archived projects read-only", async () => {
    findTask.mockResolvedValue({
      id: taskId,
      project: {
        id: "00000000-0000-4000-8000-000000000002",
        archivedAt: new Date("2026-01-01T00:00:00.000Z"),
        workspaceId,
        workspace: { memberships: [{ userId: "member-1" }] },
      },
    });

    await expect(
      deleteTask({ taskId, userId: "member-1" }),
    ).rejects.toMatchObject({ status: 409 });

    expect(deleteTaskRecord).not.toHaveBeenCalled();
  });

  it("returns not found when the task does not exist", async () => {
    findTask.mockResolvedValue(null);

    await expect(
      updateTask({ taskId, userId: "member-1", title: "Update" }),
    ).rejects.toMatchObject({ status: 404 });

    expect(updateTaskRecord).not.toHaveBeenCalled();
  });
});
