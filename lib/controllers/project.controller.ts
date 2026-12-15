import type {
  Prisma,
  TaskPriority,
  TaskStatus,
} from "@/generated/prisma/client";
import { HttpError, HttpErrorMessage } from "@/lib/api";
import { ApplicationErrorKind } from "@/lib/application-errors";
import { prisma } from "@/lib/prisma";

export const ProjectErrorKind = {
  WorkspaceNotFound: ApplicationErrorKind.WorkspaceNotFound,
  PermissionDenied: ApplicationErrorKind.PermissionDenied,
  Created: "created",
  ProjectNotFound: ApplicationErrorKind.ProjectNotFound,
  MembershipRequired: ApplicationErrorKind.MembershipRequired,
  Found: "found",
} as const;

export const ProjectResultKind = ProjectErrorKind;

type CreateTaskInput = {
  projectId: string;
  userId: string;
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: Date | null;
};

export const createTask = async ({
  projectId,
  userId,
  title,
  description,
  status = "TODO",
  priority = "MEDIUM",
  dueDate,
}: CreateTaskInput) => {
  return prisma.$transaction(async (tx) => {
    const project = await tx.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        archivedAt: true,
        workspace: {
          select: {
            memberships: {
              where: { userId },
              select: { userId: true },
            },
          },
        },
      },
    });

    if (!project) {
      throw new HttpError(HttpErrorMessage.ProjectNotFound, 404);
    }

    if (!project.workspace.memberships.length) {
      throw new HttpError(HttpErrorMessage.MembershipRequired, 403);
    }

    if (project.archivedAt) {
      throw new HttpError(HttpErrorMessage.ProjectArchived, 409);
    }

    const lastPosition = await tx.task.aggregate({
      where: { projectId },
      _max: { position: true },
    });

    return tx.task.create({
      data: {
        projectId,
        title,
        description: description || null,
        createdById: userId,
        status,
        priority,
        ...(dueDate && { dueDate }),
        position: (lastPosition._max.position ?? -1) + 1,
      },
      select: { id: true },
    });
  });
};

type ReorderTasksInput = {
  projectId: string;
  userId: string;
  status: TaskStatus;
  taskIds: string[];
  movedTask?: { id: string; fromStatus: TaskStatus };
};

export const reorderTasks = async ({
  projectId,
  userId,
  status,
  taskIds,
  movedTask,
}: ReorderTasksInput) => {
  return prisma.$transaction(async (tx) => {
    const project = await tx.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        archivedAt: true,
        workspace: {
          select: {
            memberships: {
              where: { userId },
              select: { userId: true },
            },
          },
        },
      },
    });

    if (!project) {
      throw new HttpError(HttpErrorMessage.ProjectNotFound, 404);
    }

    if (!project.workspace.memberships.length) {
      throw new HttpError(HttpErrorMessage.MembershipRequired, 403);
    }

    if (project.archivedAt) {
      throw new HttpError(HttpErrorMessage.ProjectArchived, 409);
    }

    if (new Set(taskIds).size !== taskIds.length) {
      throw new HttpError("Task order contains duplicate tasks.", 400);
    }

    if (movedTask && movedTask.fromStatus === status) {
      throw new HttpError("A moved task must change status.", 400);
    }

    const tasks = await tx.task.findMany({
      where: { projectId, status },
      select: { id: true },
    });
    const requestedTaskIds = new Set(taskIds);

    if (
      tasks.some((task) => !requestedTaskIds.has(task.id)) ||
      taskIds.length !== tasks.length + (movedTask ? 1 : 0)
    ) {
      throw new HttpError(
        "Task order must include every task in the selected status.",
        400,
      );
    }

    if (movedTask && !requestedTaskIds.has(movedTask.id)) {
      throw new HttpError(
        "The moved task must be included in the destination order.",
        400,
      );
    }

    let sourceTaskIds: string[] = [];
    if (movedTask) {
      const sourceTasks = await tx.task.findMany({
        where: { projectId, status: movedTask.fromStatus },
        select: { id: true },
      });

      if (!sourceTasks.some((task) => task.id === movedTask.id)) {
        throw new HttpError(
          "The moved task is not in the specified source status.",
          400,
        );
      }

      sourceTaskIds = sourceTasks
        .map((task) => task.id)
        .filter((id) => id !== movedTask.id);
    }

    const destinationUpdates = await Promise.all(
      taskIds.map((id, position) =>
        tx.task.updateMany({
          where: {
            id,
            projectId,
            status: id === movedTask?.id ? movedTask.fromStatus : status,
          },
          data: {
            position,
            ...(id === movedTask?.id && { status }),
          },
        }),
      ),
    );

    const sourceUpdates = await Promise.all(
      sourceTaskIds.map((id, position) =>
        tx.task.updateMany({
          where: { id, projectId, status: movedTask?.fromStatus },
          data: { position },
        }),
      ),
    );

    if (
      destinationUpdates.some(({ count }) => count !== 1) ||
      sourceUpdates.some(({ count }) => count !== 1)
    ) {
      throw new HttpError(
        "The task list changed while reordering. Please try again.",
        409,
      );
    }

    return { taskIds };
  });
};

type ManageTaskInput = {
  taskId: string;
  userId: string;
};

const requireTaskWorkspaceMember = async (
  tx: Prisma.TransactionClient,
  { taskId, userId }: ManageTaskInput,
) => {
  const task = await tx.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      project: {
        select: {
          id: true,
          archivedAt: true,
          workspaceId: true,
          workspace: {
            select: {
              memberships: {
                where: { userId },
                select: { userId: true },
              },
            },
          },
        },
      },
    },
  });

  if (!task) {
    throw new HttpError("Task not found.", 404);
  }

  if (!task.project.workspace.memberships.length) {
    throw new HttpError(HttpErrorMessage.MembershipRequired, 403);
  }

  if (task.project.archivedAt) {
    throw new HttpError(HttpErrorMessage.ProjectArchived, 409);
  }

  return task;
};

type UpdateTaskInput = ManageTaskInput & {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: Date | null;
  assigneeId?: string | null;
};

export const updateTask = async ({
  taskId,
  userId,
  title,
  description,
  status,
  priority,
  dueDate,
  assigneeId,
}: UpdateTaskInput) => {
  return prisma.$transaction(async (tx) => {
    const task = await requireTaskWorkspaceMember(tx, { taskId, userId });

    if (assigneeId) {
      const assigneeMembership = await tx.workspaceMembership.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: task.project.workspaceId,
            userId: assigneeId,
          },
        },
        select: { userId: true },
      });

      if (!assigneeMembership) {
        throw new HttpError(
          "The assignee must be a member of this workspace.",
          400,
        );
      }
    }

    return tx.task.update({
      where: { id: taskId },
      data: {
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description: description || null }),
        ...(status !== undefined && { status }),
        ...(priority !== undefined && { priority }),
        ...(dueDate !== undefined && { dueDate }),
        ...(assigneeId !== undefined && { assigneeId }),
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
};

export const deleteTask = async ({ taskId, userId }: ManageTaskInput) => {
  return prisma.$transaction(async (tx) => {
    await requireTaskWorkspaceMember(tx, { taskId, userId });
    await tx.task.delete({ where: { id: taskId } });
  });
};

type CreateProjectInput = {
  workspaceId: string;
  name: string;
  userId: string;
};

type CreateProjectResult =
  | { kind: typeof ProjectErrorKind.WorkspaceNotFound }
  | { kind: typeof ProjectErrorKind.PermissionDenied }
  | { kind: typeof ProjectErrorKind.Created; id: string };

export const createProject = async ({
  workspaceId,
  name,
  userId,
}: CreateProjectInput): Promise<CreateProjectResult> => {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      id: true,
      memberships: {
        where: { userId },
        select: { role: true },
      },
    },
  });

  if (!workspace) {
    return { kind: ProjectErrorKind.WorkspaceNotFound };
  }

  const role = workspace.memberships[0]?.role;

  if (role !== "OWNER" && role !== "ADMIN") {
    return { kind: ProjectErrorKind.PermissionDenied };
  }

  const project = await prisma.project.create({
    data: {
      workspaceId: workspace.id,
      name,
      createdById: userId,
    },
    select: { id: true },
  });

  return { kind: ProjectErrorKind.Created, id: project.id };
};

type UpdateProjectInput = {
  projectId: string;
  requesterId: string;
  name?: string;
  description?: string | null;
  archive?: true;
};

export const updateProject = async ({
  projectId,
  requesterId,
  name,
  description,
  archive,
}: UpdateProjectInput) => {
  return prisma.$transaction(async (tx) => {
    const project = await tx.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        archivedAt: true,
        workspace: {
          select: {
            ownerId: true,
            memberships: {
              where: { userId: requesterId },
              select: { role: true },
            },
          },
        },
      },
    });

    if (!project) {
      throw new HttpError(HttpErrorMessage.ProjectNotFound, 404);
    }

    const role = project.workspace.memberships[0]?.role;
    if (project.workspace.ownerId !== requesterId && role !== "ADMIN") {
      throw new HttpError(
        HttpErrorMessage.ProjectManagementPermissionDenied,
        403,
      );
    }

    if (project.archivedAt) {
      throw new HttpError(HttpErrorMessage.ProjectArchived, 409);
    }

    return tx.project.update({
      where: { id: project.id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(archive && { archivedAt: new Date() }),
      },
      select: {
        id: true,
        name: true,
        description: true,
        archivedAt: true,
      },
    });
  });
};

type GetProjectDetailsInput = {
  projectId: string;
  userId: string;
};

type GetProjectDetailsResult =
  | { kind: typeof ProjectErrorKind.ProjectNotFound }
  | { kind: typeof ProjectErrorKind.MembershipRequired }
  | {
      kind: typeof ProjectErrorKind.Found;
      project: {
        id: string;
        name: string;
        description: string | null;
        isArchived: boolean;
        workspaceMembers: Array<{ id: string; name: string }>;
        tasks: Array<{
          id: string;
          title: string;
          description: string | null;
          status: TaskStatus;
          priority: TaskPriority;
          dueDate: Date | null;
          assigneeId: string | null;
          creatorName: string | null;
          assigneeName: string | null;
        }>;
      };
      workspaceId: string;
    };

export const getProjectDetails = async ({
  projectId,
  userId,
}: GetProjectDetailsInput): Promise<GetProjectDetailsResult> => {
  const projectReference = await prisma.project.findUnique({
    where: { id: projectId },
    select: { workspaceId: true },
  });

  if (!projectReference) {
    return { kind: ProjectErrorKind.ProjectNotFound };
  }

  const membership = await prisma.workspaceMembership.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: projectReference.workspaceId,
        userId,
      },
    },
    select: { userId: true },
  });

  if (!membership) {
    return { kind: ProjectErrorKind.MembershipRequired };
  }

  const project = await prisma.project.findUnique({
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

  if (!project) {
    return { kind: ProjectErrorKind.ProjectNotFound };
  }

  const workspaceMemberships = await prisma.workspaceMembership.findMany({
    where: { workspaceId: project.workspaceId },
    select: { userId: true },
  });
  const taskUserIds = [
    ...new Set([
      ...workspaceMemberships.map((membership) => membership.userId),
      ...project.tasks.flatMap((task) =>
        [task.createdById, task.assigneeId].filter(
          (userId): userId is string => userId !== null,
        ),
      ),
    ]),
  ];
  const taskUsers = taskUserIds.length
    ? await prisma.user.findMany({
        where: { id: { in: taskUserIds } },
        select: { id: true, name: true },
      })
    : [];
  const taskUserNames = new Map(
    taskUsers.map((taskUser) => [taskUser.id, taskUser.name]),
  );

  return {
    kind: ProjectErrorKind.Found,
    project: {
      id: project.id,
      name: project.name,
      description: project.description,
      isArchived: project.archivedAt !== null,
      workspaceMembers: workspaceMemberships.flatMap((membership) => {
        const name = taskUserNames.get(membership.userId);
        return name ? [{ id: membership.userId, name }] : [];
      }),
      tasks: project.tasks.map((task) => ({
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate,
        assigneeId: task.assigneeId,
        creatorName: taskUserNames.get(task.createdById) ?? null,
        assigneeName: task.assigneeId
          ? (taskUserNames.get(task.assigneeId) ?? null)
          : null,
      })),
    },
    workspaceId: project.workspaceId,
  };
};
