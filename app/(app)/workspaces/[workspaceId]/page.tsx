import Link from "next/link";
import { forbidden, notFound } from "next/navigation";
import { z } from "zod";
import styles from "@/app/home.module.scss";
import { AdaptiveListPage } from "@/components/adaptive-list-page";
import { ProjectCreateForm } from "@/components/project-create-form";
import { ProjectSettings } from "@/components/project-settings";
import { verifySession } from "@/lib/auth-session";
import { getWorkspaceDetails } from "@/lib/workspaces";

export const instant = false;

const WorkspaceDetailsPage = async ({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string }>;
  searchParams?: Promise<{
    cursor?: string | string[];
    direction?: string | string[];
  }>;
}) => {
  const { workspaceId } = await params;
  const { user } = await verifySession();
  const query = (await searchParams) ?? {};

  const parsedWorkspaceId = z.uuid().safeParse(workspaceId);

  if (!parsedWorkspaceId.success) {
    notFound();
  }

  const parsedCursor =
    typeof query.cursor === "string" ? z.uuid().safeParse(query.cursor) : null;
  const cursor = parsedCursor?.success ? parsedCursor.data : undefined;
  const direction =
    cursor && query.direction === "previous" ? "previous" : "next";
  const workspace = await getWorkspaceDetails(parsedWorkspaceId.data, user.id, {
    cursor,
    direction,
  });

  if (!workspace) {
    notFound();
  }

  const membership = workspace.memberships[0];

  if (!membership) {
    forbidden();
  }

  const canManageProjects =
    membership.role === "OWNER" || membership.role === "ADMIN";
  const canCreateProjects = canManageProjects;

  return (
    <AdaptiveListPage
      compactBackHref="/workspaces"
      compactBackLabel="All workspaces"
      context="WORKSPACE"
      pageTitle={workspace.name}
      userName={user.name || user.email}
    >
      <section className={styles.workspaceList}>
        <div className={styles.listPageIntro}>
          <Link className={styles.workspaceBackLink} href="/workspaces">
            ← All workspaces
          </Link>
          <h1 className={styles.workspacePageTitle}>{workspace.name}</h1>
        </div>
        {workspace.projects.length > 0 ? (
          <>
            {canCreateProjects && (
              <ProjectCreateForm workspaceId={workspace.id} />
            )}
            <ul className={styles.projectItems} aria-label="Projects">
              {workspace.projects.map((project) => (
                <li className={styles.projectItem} key={project.id}>
                  <Link
                    className={`${styles.navigationCard} ${styles.projectLink}`}
                    href={`/projects/${project.id}`}
                  >
                    <h2>
                      {project.archivedAt && (
                        <svg
                          aria-label="Archived"
                          className={styles.projectArchivedIcon}
                          fill="none"
                          role="img"
                          viewBox="0 0 20 20"
                        >
                          <path
                            d="M3 7h14v9H3zM2 4h16v3H2zM7 10h6"
                            stroke="currentColor"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="1.5"
                          />
                        </svg>
                      )}
                      {project.name}
                    </h2>
                    {project.description && <p>{project.description}</p>}
                  </Link>
                  {canManageProjects && project.archivedAt === null && (
                    <ProjectSettings
                      isArchived={false}
                      projectId={project.id}
                      projectName={project.name}
                      projectDescription={project.description}
                    />
                  )}
                </li>
              ))}
            </ul>
            {(workspace.projectPagination.hasPrevious ||
              workspace.projectPagination.hasNext) && (
              <nav
                aria-label="Project pages"
                className={styles.projectPagination}
              >
                {workspace.projectPagination.hasPrevious && (
                  <Link
                    href={`?cursor=${workspace.projects[0].id}&direction=previous`}
                    rel="prev"
                  >
                    Previous projects
                  </Link>
                )}
                {workspace.projectPagination.hasNext && (
                  <Link
                    href={`?cursor=${
                      workspace.projects[workspace.projects.length - 1].id
                    }`}
                    rel="next"
                  >
                    Next projects
                  </Link>
                )}
              </nav>
            )}
          </>
        ) : (
          <div className={styles.projectEmpty}>
            <span className={styles.projectEmptyIcon} aria-hidden="true">
              +
            </span>
            {canCreateProjects ? (
              <>
                <h2>Your first project starts here.</h2>
                <p>
                  Create a project to bring the work for this workspace
                  together.
                </p>
                <ProjectCreateForm workspaceId={workspace.id} />
              </>
            ) : (
              <>
                <h2>This workspace doesn’t have any projects yet.</h2>
                <p>Ask an owner or admin to create the first project.</p>
              </>
            )}
          </div>
        )}
      </section>
    </AdaptiveListPage>
  );
};
export default WorkspaceDetailsPage;
