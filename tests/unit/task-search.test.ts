import { beforeEach, describe, expect, it, vi } from "vitest";
import { searchTasks } from "@/lib/controllers/task-search.controller";

const { findMany } = vi.hoisted(() => ({
  findMany: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { task: { findMany } },
}));

beforeEach(() => {
  findMany.mockReset().mockResolvedValue([
    {
      id: "task-1",
      title: "Plan launch",
      status: "IN_PROGRESS",
      project: {
        id: "project-1",
        name: "Launch",
        workspace: { name: "Studio" },
      },
    },
  ]);
});

describe("task search", () => {
  it("searches only workspaces the user belongs to and returns board context", async () => {
    await expect(searchTasks("member-1", "launch")).resolves.toEqual([
      {
        id: "task-1",
        title: "Plan launch",
        status: "IN_PROGRESS",
        projectId: "project-1",
        projectName: "Launch",
        workspaceName: "Studio",
      },
    ]);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          title: { contains: "launch", mode: "insensitive" },
          project: {
            workspace: {
              memberships: { some: { userId: "member-1" } },
            },
          },
        },
        take: 8,
      }),
    );
  });
});
