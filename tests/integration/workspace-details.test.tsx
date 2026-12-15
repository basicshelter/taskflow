import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import WorkspaceDetailsPage from "@/app/(app)/workspaces/[workspaceId]/page";

const { verifySession, getWorkspaceDetails } = vi.hoisted(() => ({
  verifySession: vi.fn(),
  getWorkspaceDetails: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  forbidden: () => {
    throw new Error("forbidden");
  },
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
  notFound: () => {
    throw new Error("notFound");
  },
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/lib/auth-session", () => ({
  verifySession,
}));

vi.mock("@/lib/workspaces", () => ({
  getWorkspaceDetails,
}));

const renderWorkspacePage = (page: ReactNode) => {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      {page}
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  verifySession.mockResolvedValue({
    user: { id: "user-1", name: "Alex", email: "alex@example.com" },
  });
  getWorkspaceDetails.mockResolvedValue(null);
});

describe("workspace details access", () => {
  it("returns a forbidden response for an authenticated non-member", async () => {
    getWorkspaceDetails.mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000001",
      name: "Design",
      memberships: [],
      projects: [],
      projectPagination: { hasPrevious: false, hasNext: false },
    });

    await expect(
      WorkspaceDetailsPage({
        params: Promise.resolve({
          workspaceId: "00000000-0000-4000-8000-000000000001",
        }),
      }),
    ).rejects.toThrow("forbidden");

    expect(getWorkspaceDetails).toHaveBeenCalledWith(
      "00000000-0000-4000-8000-000000000001",
      "user-1",
      { cursor: undefined, direction: "next" },
    );
  });

  it("rejects malformed workspace IDs without querying the database", async () => {
    await expect(
      WorkspaceDetailsPage({
        params: Promise.resolve({ workspaceId: "not-a-uuid" }),
      }),
    ).rejects.toThrow("notFound");

    expect(getWorkspaceDetails).not.toHaveBeenCalled();
  });

  it("returns not found when the workspace does not exist", async () => {
    await expect(
      WorkspaceDetailsPage({
        params: Promise.resolve({
          workspaceId: "00000000-0000-4000-8000-000000000001",
        }),
      }),
    ).rejects.toThrow("notFound");
  });

  it("links each project to its details page", async () => {
    getWorkspaceDetails.mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000001",
      name: "Design",
      memberships: [{ role: "MEMBER" }],
      projects: [
        {
          id: "00000000-0000-4000-8000-000000000002",
          name: "Website",
          description: "Company site",
          archivedAt: null,
        },
      ],
      projectPagination: { hasPrevious: false, hasNext: true },
    });

    const page = await WorkspaceDetailsPage({
      params: Promise.resolve({
        workspaceId: "00000000-0000-4000-8000-000000000001",
      }),
    });

    const markup = renderWorkspacePage(page);

    expect(markup).toContain(
      'href="/projects/00000000-0000-4000-8000-000000000002"',
    );
    expect(markup).toContain("Website");
    expect(markup).toContain("Company site");
    expect(markup).not.toContain("Manage project Website");
    expect(markup).toContain(
      'href="?cursor=00000000-0000-4000-8000-000000000002"',
    );
  });

  it("uses the cursor from the URL to load the requested project page", async () => {
    getWorkspaceDetails.mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000001",
      name: "Design",
      memberships: [{ role: "MEMBER" }],
      projects: [
        {
          id: "00000000-0000-4000-8000-000000000003",
          name: "Second page",
          description: null,
          archivedAt: null,
        },
      ],
      projectPagination: { hasPrevious: true, hasNext: false },
    });

    const page = await WorkspaceDetailsPage({
      params: Promise.resolve({
        workspaceId: "00000000-0000-4000-8000-000000000001",
      }),
      searchParams: Promise.resolve({
        cursor: "00000000-0000-4000-8000-000000000002",
      }),
    });

    expect(getWorkspaceDetails).toHaveBeenCalledWith(
      "00000000-0000-4000-8000-000000000001",
      "user-1",
      {
        cursor: "00000000-0000-4000-8000-000000000002",
        direction: "next",
      },
    );
    expect(renderWorkspacePage(page)).toContain(
      'href="?cursor=00000000-0000-4000-8000-000000000003&amp;direction=previous"',
    );
  });

  it("shows project settings only to workspace owners and admins", async () => {
    getWorkspaceDetails.mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000001",
      name: "Design",
      memberships: [{ role: "ADMIN" }],
      projects: [
        {
          id: "00000000-0000-4000-8000-000000000002",
          name: "Website",
          description: null,
          archivedAt: null,
        },
      ],
      projectPagination: { hasPrevious: false, hasNext: false },
    });

    const page = await WorkspaceDetailsPage({
      params: Promise.resolve({
        workspaceId: "00000000-0000-4000-8000-000000000001",
      }),
    });

    expect(renderWorkspacePage(page)).toContain(
      'aria-label="Manage project Website"',
    );
  });

  it("marks archived projects and renders them as archived", async () => {
    getWorkspaceDetails.mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000001",
      name: "Design",
      memberships: [{ role: "ADMIN" }],
      projects: [
        {
          id: "00000000-0000-4000-8000-000000000002",
          name: "Website",
          description: null,
          archivedAt: new Date("2026-01-01"),
        },
      ],
      projectPagination: { hasPrevious: false, hasNext: false },
    });

    const page = await WorkspaceDetailsPage({
      params: Promise.resolve({
        workspaceId: "00000000-0000-4000-8000-000000000001",
      }),
    });
    const markup = renderWorkspacePage(page);

    expect(markup).toContain('aria-label="Archived"');
    expect(markup).not.toContain('aria-label="Manage project Website"');
  });
});
