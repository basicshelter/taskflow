import { beforeEach, describe, expect, it, vi } from "vitest";
import { getProjectDetails } from "@/lib/controllers/project.controller";

const { findProjectUnique, findMembershipUnique, findMemberships, findUsers } =
  vi.hoisted(() => ({
    findProjectUnique: vi.fn(),
    findMembershipUnique: vi.fn(),
    findMemberships: vi.fn(),
    findUsers: vi.fn(),
  }));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    project: { findUnique: findProjectUnique },
    workspaceMembership: {
      findUnique: findMembershipUnique,
      findMany: findMemberships,
    },
    user: { findMany: findUsers },
  },
}));

const workspaceId = "00000000-0000-4000-8000-000000000001";
const projectId = "00000000-0000-4000-8000-000000000002";

beforeEach(() => {
  findProjectUnique.mockReset();
  findProjectUnique
    .mockResolvedValueOnce({ workspaceId })
    .mockResolvedValueOnce({
      id: projectId,
      workspaceId,
      name: "Website",
      description: null,
      archivedAt: null,
      tasks: [],
    });
  findMembershipUnique.mockReset();
  findMembershipUnique.mockResolvedValue({ userId: "user-1" });
  findMemberships.mockReset().mockResolvedValue([]);
  findUsers.mockReset().mockResolvedValue([]);
});

describe("getProjectDetails", () => {
  it("does not load project tasks when the user has no workspace membership", async () => {
    findMembershipUnique.mockResolvedValue(null);

    await expect(
      getProjectDetails({ projectId, userId: "user-1" }),
    ).resolves.toEqual({ kind: "membership_required" });

    expect(findProjectUnique).toHaveBeenCalledTimes(1);
  });

  it("returns not found when the project does not exist", async () => {
    findProjectUnique.mockReset().mockResolvedValue(null);

    await expect(
      getProjectDetails({ projectId, userId: "user-1" }),
    ).resolves.toEqual({ kind: "project_not_found" });

    expect(findMembershipUnique).not.toHaveBeenCalled();
  });

  it("loads task data only after confirming workspace membership", async () => {
    await expect(
      getProjectDetails({ projectId, userId: "user-1" }),
    ).resolves.toEqual({
      kind: "found",
      project: {
        id: projectId,
        name: "Website",
        description: null,
        isArchived: false,
        workspaceMembers: [],
        tasks: [],
      },
      workspaceId,
    });

    expect(findMembershipUnique).toHaveBeenCalledWith({
      where: {
        workspaceId_userId: { workspaceId, userId: "user-1" },
      },
      select: { userId: true },
    });
    expect(findMemberships).toHaveBeenCalledWith({
      where: { workspaceId },
      select: { userId: true },
    });
    expect(findProjectUnique).toHaveBeenNthCalledWith(2, {
      where: { id: projectId },
      select: {
        id: true,
        workspaceId: true,
        name: true,
        description: true,
        archivedAt: true,
        tasks: {
          select: {
            id: true,
            title: true,
            description: true,
            status: true,
            priority: true,
            dueDate: true,
            createdById: true,
            assigneeId: true,
          },
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        },
      },
    });
  });

  it("includes task priority, due date, creator, and assignee details", async () => {
    findMemberships.mockResolvedValue([
      { userId: "user-1" },
      { userId: "user-2" },
    ]);
    findProjectUnique
      .mockReset()
      .mockResolvedValueOnce({ workspaceId })
      .mockResolvedValueOnce({
        id: projectId,
        workspaceId,
        name: "Website",
        description: null,
        archivedAt: null,
        tasks: [
          {
            id: "task-1",
            title: "Write copy",
            description: "Draft the landing page.",
            status: "IN_PROGRESS",
            priority: "HIGH",
            dueDate: new Date("2026-11-15T00:00:00.000Z"),
            createdById: "user-1",
            assigneeId: "user-2",
          },
        ],
      });
    findUsers.mockResolvedValue([
      { id: "user-1", name: "Alex" },
      { id: "user-2", name: "Taylor" },
    ]);

    await expect(
      getProjectDetails({ projectId, userId: "user-1" }),
    ).resolves.toMatchObject({
      kind: "found",
      project: {
        workspaceMembers: [
          { id: "user-1", name: "Alex" },
          { id: "user-2", name: "Taylor" },
        ],
        tasks: [
          {
            id: "task-1",
            title: "Write copy",
            description: "Draft the landing page.",
            status: "IN_PROGRESS",
            priority: "HIGH",
            dueDate: new Date("2026-11-15T00:00:00.000Z"),
            assigneeId: "user-2",
            creatorName: "Alex",
            assigneeName: "Taylor",
          },
        ],
      },
    });

    expect(findUsers).toHaveBeenCalledWith({
      where: { id: { in: ["user-1", "user-2"] } },
      select: { id: true, name: true },
    });
  });
});
