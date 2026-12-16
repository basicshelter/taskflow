import { prisma } from "@/lib/prisma";

export const searchTasks = (userId: string, query: string) =>
  prisma.task
    .findMany({
      where: {
        title: { contains: query, mode: "insensitive" },
        project: {
          workspace: {
            memberships: { some: { userId } },
          },
        },
      },
      select: {
        id: true,
        title: true,
        status: true,
        project: {
          select: {
            id: true,
            name: true,
            workspace: { select: { name: true } },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 8,
    })
    .then((tasks) =>
      tasks.map((task) => ({
        id: task.id,
        title: task.title,
        status: task.status,
        projectId: task.project.id,
        projectName: task.project.name,
        workspaceName: task.project.workspace.name,
      })),
    );
