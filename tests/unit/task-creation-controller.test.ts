import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTask } from "@/lib/controllers/project.controller";

const { transaction, findProjectUnique, aggregateTasks, createTaskRecord } =
  vi.hoisted(() => ({
    transaction: vi.fn(),
    findProjectUnique: vi.fn(),
    aggregateTasks: vi.fn(),
    createTaskRecord: vi.fn(),
  }));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: transaction,
  },
}));

const projectId = "00000000-0000-4000-8000-000000000002";
const dueDate = new Date("2026-11-15T00:00:00.000Z");
const tx = {
  project: { findUnique: findProjectUnique },
  task: {
    aggregate: aggregateTasks,
    create: createTaskRecord,
  },
};

beforeEach(() => {
  transaction.mockReset();
  transaction.mockImplementation((operation) => operation(tx));
  findProjectUnique.mockReset().mockResolvedValue({
    id: projectId,
    archivedAt: null,
    workspace: { memberships: [{ userId: "member-1" }] },
  });
  aggregateTasks.mockReset().mockResolvedValue({ _max: { position: 3 } });
  createTaskRecord.mockReset().mockResolvedValue({ id: "task-1" });
});

describe("createTask", () => {
  it("allows any workspace member to create tasks in active projects", async () => {
    await expect(
      createTask({
        projectId,
        userId: "member-1",
        title: "Write copy",
        description: "Draft the landing page.",
        status: "IN_PROGRESS",
        priority: "HIGH",
        dueDate,
      }),
    ).resolves.toEqual({ id: "task-1" });

    expect(findProjectUnique).toHaveBeenCalledWith({
      where: { id: projectId },
      select: {
        id: true,
        archivedAt: true,
        workspace: {
          select: {
            memberships: {
              where: { userId: "member-1" },
              select: { userId: true },
            },
          },
        },
      },
    });
    expect(aggregateTasks).toHaveBeenCalledWith({
      where: { projectId },
      _max: { position: true },
    });
    expect(createTaskRecord).toHaveBeenCalledWith({
      data: {
        projectId,
        title: "Write copy",
        description: "Draft the landing page.",
        createdById: "member-1",
        status: "IN_PROGRESS",
        priority: "HIGH",
        dueDate,
        position: 4,
      },
      select: { id: true },
    });
  });

  it("rejects users who are not workspace members", async () => {
    findProjectUnique.mockResolvedValue({
      id: projectId,
      archivedAt: null,
      workspace: { memberships: [] },
    });

    await expect(
      createTask({ projectId, userId: "outsider", title: "Task" }),
    ).rejects.toMatchObject({ status: 403 });

    expect(aggregateTasks).not.toHaveBeenCalled();
    expect(createTaskRecord).not.toHaveBeenCalled();
  });

  it("uses default task values when optional fields are omitted", async () => {
    await createTask({ projectId, userId: "member-1", title: "Task" });

    expect(createTaskRecord).toHaveBeenCalledWith({
      data: {
        projectId,
        title: "Task",
        description: null,
        createdById: "member-1",
        status: "TODO",
        priority: "MEDIUM",
        position: 4,
      },
      select: { id: true },
    });
  });

  it("rejects archived projects", async () => {
    findProjectUnique.mockResolvedValue({
      id: projectId,
      archivedAt: new Date("2026-01-01T00:00:00.000Z"),
      workspace: { memberships: [{ userId: "member-1" }] },
    });

    await expect(
      createTask({ projectId, userId: "member-1", title: "Task" }),
    ).rejects.toMatchObject({ status: 409 });

    expect(createTaskRecord).not.toHaveBeenCalled();
  });

  it("returns not found when the project does not exist", async () => {
    findProjectUnique.mockResolvedValue(null);

    await expect(
      createTask({ projectId, userId: "member-1", title: "Task" }),
    ).rejects.toMatchObject({ status: 404 });

    expect(createTaskRecord).not.toHaveBeenCalled();
  });
});
