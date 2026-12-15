import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

const PROJECTS_PER_PAGE = 15;

type ProjectPageDirection = "next" | "previous";

type GetWorkspaceDetailsOptions = {
  cursor?: string;
  direction?: ProjectPageDirection;
};

export const redirectWorkspaceMembers = async (userId: string) => {
  const membership = await prisma.workspaceMembership.findFirst({
    where: { userId },
    select: { workspaceId: true },
  });

  if (membership) {
    redirect("/workspaces");
  }
};

export const getWorkspaceMemberships = (userId: string) => {
  return prisma.workspaceMembership.findMany({
    where: { userId },
    select: {
      role: true,
      workspace: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
};

export const getWorkspaceDetails = async (
  workspaceId: string,
  userId: string,
  { cursor, direction = "next" }: GetWorkspaceDetailsOptions = {},
) => {
  let validCursor = cursor;

  if (cursor) {
    const cursorProject = await prisma.project.findFirst({
      where: { id: cursor, workspaceId },
      select: { id: true },
    });
    validCursor = cursorProject?.id;
  }

  const pageDirection = validCursor ? direction : "next";
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      id: true,
      name: true,
      memberships: {
        where: { userId },
        select: { role: true },
      },
      projects: {
        select: {
          id: true,
          name: true,
          description: true,
          archivedAt: true,
          updatedAt: true,
        },
        orderBy: [
          { archivedAt: { sort: "asc", nulls: "first" } },
          { updatedAt: "desc" },
          { id: "asc" },
        ],
        ...(validCursor && {
          cursor: { id: validCursor },
          skip: 1,
        }),
        take:
          pageDirection === "previous"
            ? -(PROJECTS_PER_PAGE + 1)
            : PROJECTS_PER_PAGE + 1,
      },
    },
  });

  if (!workspace) {
    return null;
  }

  const orderedProjects = [...workspace.projects].sort((a, b) => {
    if (a.archivedAt === null && b.archivedAt !== null) {
      return -1;
    }

    if (a.archivedAt !== null && b.archivedAt === null) {
      return 1;
    }

    if (a.archivedAt && b.archivedAt) {
      const archivedAtOrder = a.archivedAt.getTime() - b.archivedAt.getTime();
      if (archivedAtOrder !== 0) {
        return archivedAtOrder;
      }
    }

    const updatedAtOrder = b.updatedAt.getTime() - a.updatedAt.getTime();
    return updatedAtOrder || a.id.localeCompare(b.id);
  });
  const hasExtraProject = orderedProjects.length > PROJECTS_PER_PAGE;
  const projects =
    pageDirection === "previous"
      ? orderedProjects.slice(-PROJECTS_PER_PAGE)
      : orderedProjects.slice(0, PROJECTS_PER_PAGE);

  return {
    ...workspace,
    projects,
    projectPagination: {
      hasPrevious:
        pageDirection === "previous" ? hasExtraProject : Boolean(validCursor),
      hasNext:
        pageDirection === "previous" ? Boolean(validCursor) : hasExtraProject,
    },
  };
};

export const getWorkspaceMembersForWorkspaces = async (
  workspaceIds: string[],
) => {
  if (workspaceIds.length === 0) {
    return {};
  }

  const memberships = await prisma.workspaceMembership.findMany({
    where: { workspaceId: { in: workspaceIds } },
    select: {
      workspaceId: true,
      userId: true,
      role: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });
  const userIds = [...new Set(memberships.map(({ userId }) => userId))];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, name: true, email: true },
  });
  const usersById = new Map(users.map((user) => [user.id, user]));

  const memberLists: Record<
    string,
    Array<{
      userId: string;
      name: string;
      email: string;
      role: (typeof memberships)[number]["role"];
    }>
  > = Object.fromEntries(workspaceIds.map((id) => [id, []]));

  for (const membership of memberships) {
    const user = usersById.get(membership.userId);

    if (!user) {
      throw new Error(
        `Workspace member ${membership.userId} has no corresponding user.`,
      );
    }

    memberLists[membership.workspaceId].push({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: membership.role,
    });
  }

  return memberLists;
};
