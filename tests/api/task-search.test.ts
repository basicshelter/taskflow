import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/v1/tasks/search/route";

const { getSession, searchTasks } = vi.hoisted(() => ({
  getSession: vi.fn(),
  searchTasks: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession } },
}));

vi.mock("@/lib/controllers/task-search.controller", () => ({
  searchTasks,
}));

beforeEach(() => {
  getSession.mockResolvedValue({ user: { id: "member-1" } });
  searchTasks.mockReset().mockResolvedValue([]);
});

const createRequest = (query: string) =>
  new Request(`http://localhost/api/v1/tasks/search${query}`);

describe("global task search endpoint", () => {
  it("searches with the authenticated user and a trimmed query", async () => {
    searchTasks.mockResolvedValue([{ id: "task-1", title: "Plan launch" }]);

    const response = await GET(createRequest("?q=%20launch%20"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([
      { id: "task-1", title: "Plan launch" },
    ]);
    expect(searchTasks).toHaveBeenCalledWith("member-1", "launch");
  });

  it("returns no results when no query is supplied", async () => {
    const response = await GET(createRequest(""));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
    expect(searchTasks).not.toHaveBeenCalled();
  });

  it("requires authentication and rejects invalid query lengths", async () => {
    getSession.mockResolvedValue(null);
    const unauthenticated = await GET(createRequest("?q=launch"));
    expect(unauthenticated.status).toBe(401);

    getSession.mockResolvedValue({ user: { id: "member-1" } });
    const invalid = await GET(createRequest(`?q=${"a".repeat(101)}`));
    expect(invalid.status).toBe(400);
    expect(searchTasks).not.toHaveBeenCalled();
  });
});
