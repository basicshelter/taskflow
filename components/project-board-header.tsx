"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import styles from "@/app/home.module.scss";
import { SignOutButton } from "@/components/sign-out-button";
import { TaskSearch } from "@/components/task-search";
import type { ProjectBoardProps } from "@/interfaces/project.interface";

type ProjectBoardHeaderProps = {
  project: Pick<
    ProjectBoardProps["project"],
    "name" | "description" | "isArchived"
  >;
  workspaceId: string;
  userName: string;
  isCollapsed: boolean;
  onCollapseChange: (isCollapsed: boolean) => void;
  onCreateTask: () => void;
  children: ReactNode;
};

export const ProjectBoardHeader = ({
  project,
  workspaceId,
  userName,
  isCollapsed,
  onCollapseChange,
  onCreateTask,
  children,
}: ProjectBoardHeaderProps) => (
  <>
    <header
      className={`${styles.header} ${styles.projectPageHeader} ${
        isCollapsed ? styles.projectPageHeaderCollapsed : ""
      }`}
    >
      <div className={styles.headerBrandGroup}>
        <Link className={styles.brand} href="/" aria-label="Taskflow home">
          <span className={styles.brandMark} aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          taskflow
        </Link>
        <div className={`${styles.eyebrow} ${styles.headerContext}`}>
          <span className={styles.statusDot} />
          PROJECT
        </div>
      </div>
      {isCollapsed && (
        <div className={styles.compactProjectTitle}>
          <Link
            className={styles.compactWorkspaceLink}
            href={`/workspaces/${workspaceId}`}
          >
            Workspace
          </Link>
          <span aria-hidden="true">/</span>
          <span>{project.name}</span>
          <button
            aria-expanded={!isCollapsed}
            className={styles.collapseHeaderButton}
            onClick={() => onCollapseChange(false)}
            type="button"
          >
            Show header
          </button>
          {!project.isArchived && (
            <button
              className={`${styles.createTaskButton} ${styles.compactCreateTaskButton}`}
              onClick={onCreateTask}
              type="button"
            >
              Create task
            </button>
          )}
        </div>
      )}
      <div className={styles.account}>
        <TaskSearch />
        <span className={styles.accountName}>{userName}</span>
        <SignOutButton />
      </div>
    </header>

    <section className={styles.projectDetails}>
      {project.isArchived && (
        <p className={styles.archivedProjectNotice} role="status">
          This project is archived and read-only.
        </p>
      )}
      {!isCollapsed && (
        <div className={styles.projectIntro}>
          <Link
            className={styles.workspaceBackLink}
            href={`/workspaces/${workspaceId}`}
          >
            ← Back to workspace
          </Link>
          <div className={styles.projectTitleLine}>
            <div className={styles.projectHeading}>
              <h1>{project.name}</h1>
            </div>
            <button
              aria-expanded={!isCollapsed}
              className={styles.collapseHeaderButton}
              onClick={() => onCollapseChange(true)}
              type="button"
            >
              Collapse header
            </button>
          </div>
          {project.description && (
            <p className={styles.projectDescription}>{project.description}</p>
          )}
        </div>
      )}

      {!project.isArchived && !isCollapsed && (
        <div className={styles.boardToolbar}>
          <button
            className={styles.createTaskButton}
            onClick={onCreateTask}
            type="button"
          >
            Create task
          </button>
        </div>
      )}
      {children}
    </section>
  </>
);
