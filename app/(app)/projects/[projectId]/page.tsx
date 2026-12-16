import { forbidden, notFound } from "next/navigation";
import { z } from "zod";
import { ProjectBoard } from "@/components/project-board";
import { verifySession } from "@/lib/auth-session";
import {
  getProjectDetails,
  ProjectErrorKind,
} from "@/lib/controllers/project.controller";

export const instant = false;

const ProjectDetailsPage = async ({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams?: Promise<{ taskId?: string | string[] }>;
}) => {
  const { projectId } = await params;
  const query = (await searchParams) ?? {};
  const { user } = await verifySession();
  const parsedProjectId = z.uuid().safeParse(projectId);
  const parsedTaskId =
    typeof query.taskId === "string" ? z.uuid().safeParse(query.taskId) : null;

  if (!parsedProjectId.success) {
    notFound();
  }

  const result = await getProjectDetails({
    projectId: parsedProjectId.data,
    userId: user.id,
  });

  if (result.kind === ProjectErrorKind.ProjectNotFound) {
    notFound();
  }

  if (result.kind === ProjectErrorKind.MembershipRequired) {
    forbidden();
  }

  return (
    <ProjectBoard
      project={result.project}
      workspaceId={result.workspaceId}
      userName={user.name || user.email}
      initialTaskId={parsedTaskId?.success ? parsedTaskId.data : null}
    />
  );
};
export default ProjectDetailsPage;
