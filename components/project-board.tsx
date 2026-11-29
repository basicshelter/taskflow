"use client";

import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type FocusEvent,
  type SubmitEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import styles from "@/app/home.module.scss";
import { SignOutButton } from "@/components/sign-out-button";
import type { TaskPriority, TaskStatus } from "@/generated/prisma/client";

type ProjectTask = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: Date | null;
  assigneeId: string | null;
  creatorName: string | null;
  assigneeName: string | null;
};

type WorkspaceMember = {
  id: string;
  name: string;
};

type TaskUpdateInput = {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  assigneeId?: string | null;
};

type ProjectBoardProps = {
  project: {
    id: string;
    name: string;
    description: string | null;
    isArchived: boolean;
    workspaceMembers: WorkspaceMember[];
    tasks: ProjectTask[];
  };
  workspaceId: string;
  userName: string;
};

const taskStatusLabels: Record<TaskStatus, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  IN_REVIEW: "In review",
  DONE: "Done",
};

const taskPriorityLabels: Record<TaskPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

export function ProjectBoard({
  project,
  workspaceId,
  userName,
}: ProjectBoardProps) {
  const router = useRouter();
  const [isHeaderCollapsed, setIsHeaderCollapsed] = useState(false);
  const [selectedTask, setSelectedTask] = useState<ProjectTask | null>(null);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState("");
  const taskDialogRef = useRef<HTMLDialogElement>(null);
  const createDialogRef = useRef<HTMLDialogElement>(null);
  const createFormRef = useRef<HTMLFormElement>(null);
  const [isDeleteConfirming, setIsDeleteConfirming] = useState(false);
  const createTask = useMutation<void, Error, FormData>({
    mutationFn: async (formData) => {
      const dueDate = String(formData.get("dueDate") ?? "");
      const response = await axios.post(
        `/api/v1/projects/${project.id}/tasks`,
        {
          title: formData.get("title"),
          description: formData.get("description"),
          status: formData.get("status"),
          priority: formData.get("priority"),
          dueDate: dueDate || null,
        },
        { validateStatus: () => true },
      );

      if (response.status < 200 || response.status >= 300) {
        throw new TaskCreateError(response.status);
      }
    },
    onSuccess: () => {
      setIsCreateDialogOpen(false);
      createFormRef.current?.reset();
      createTask.reset();
      router.refresh();
    },
  });
  const updateTask = useMutation<
    void,
    Error,
    { taskId: string; updates: TaskUpdateInput }
  >({
    mutationFn: async ({ taskId, updates }) => {
      const response = await axios.patch(`/api/v1/tasks/${taskId}`, updates, {
        validateStatus: () => true,
      });

      if (response.status < 200 || response.status >= 300) {
        throw new TaskMutationError(response.status);
      }
    },
    onSuccess: (_data, { taskId, updates }) => {
      setSelectedTask((currentTask) => {
        if (!currentTask || currentTask.id !== taskId) return currentTask;
        const { dueDate, assigneeId, ...otherUpdates } = updates;
        return {
          ...currentTask,
          ...otherUpdates,
          ...(dueDate !== undefined && {
            dueDate: dueDate ? new Date(dueDate) : null,
          }),
          ...(assigneeId !== undefined && {
            assigneeName:
              project.workspaceMembers.find(
                (member) => member.id === assigneeId,
              )?.name ?? null,
            assigneeId,
          }),
        };
      });
      if (updates.description !== undefined) {
        setDescriptionDraft(updates.description);
      }
      router.refresh();
    },
  });
  const deleteTask = useMutation<void, Error, string>({
    mutationFn: async (taskId) => {
      const response = await axios.delete(`/api/v1/tasks/${taskId}`, {
        validateStatus: () => true,
      });

      if (response.status < 200 || response.status >= 300) {
        throw new TaskMutationError(response.status);
      }
    },
    onSuccess: () => {
      setSelectedTask(null);
      setIsDeleteConfirming(false);
      router.refresh();
    },
  });

  function handleCreateTask(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    createTask.mutate(new FormData(event.currentTarget));
  }

  function handleTaskFieldBlur(
    event: FocusEvent<HTMLInputElement | HTMLSelectElement>,
  ) {
    if (!selectedTask || project.isArchived || updateTask.isPending) return;

    const { name, value } = event.currentTarget;
    let updates: TaskUpdateInput = {};

    switch (name) {
      case "title":
        if (value.trim() && value.trim() !== selectedTask.title) {
          event.currentTarget.value = value.trim();
          updates = { title: value.trim() };
        }
        break;
      case "status":
        if (value !== selectedTask.status && isTaskStatus(value)) {
          updates = { status: value };
        }
        break;
      case "priority":
        if (value !== selectedTask.priority && isTaskPriority(value)) {
          updates = { priority: value };
        }
        break;
      case "dueDate":
        if (value !== formatDateInput(selectedTask.dueDate)) {
          updates = { dueDate: value || null };
        }
        break;
      case "assigneeId":
        if (value !== (selectedTask.assigneeId ?? "")) {
          updates = { assigneeId: value || null };
        }
        break;
      default:
        return;
    }

    if (Object.keys(updates).length) {
      updateTask.mutate({ taskId: selectedTask.id, updates });
    }
  }

  function saveDescription() {
    if (
      !selectedTask ||
      project.isArchived ||
      updateTask.isPending ||
      descriptionDraft === (selectedTask.description ?? "")
    ) {
      return;
    }

    updateTask.mutate({
      taskId: selectedTask.id,
      updates: { description: descriptionDraft.trim() },
    });
  }

  useEffect(() => {
    const dialog = taskDialogRef.current;
    if (!dialog) return;
    const closeOnBackdrop = (event: MouseEvent) => {
      if (event.target === dialog) {
        setSelectedTask(null);
        setIsDeleteConfirming(false);
      }
    };
    dialog.addEventListener("click", closeOnBackdrop);
    if (selectedTask && !dialog.open) dialog.showModal();
    if (!selectedTask && dialog.open) dialog.close();
    return () => dialog.removeEventListener("click", closeOnBackdrop);
  }, [selectedTask]);

  useEffect(() => {
    const dialog = createDialogRef.current;
    if (!dialog) return;
    const closeOnBackdrop = (event: MouseEvent) => {
      if (event.target === dialog) {
        setIsCreateDialogOpen(false);
        createTask.reset();
      }
    };
    dialog.addEventListener("click", closeOnBackdrop);
    if (isCreateDialogOpen && !dialog.open) dialog.showModal();
    if (!isCreateDialogOpen && dialog.open) dialog.close();
    return () => dialog.removeEventListener("click", closeOnBackdrop);
  }, [isCreateDialogOpen, createTask.reset]);

  return (
    <main className={styles.projectPage}>
      <header
        className={`${styles.header} ${styles.projectPageHeader} ${
          isHeaderCollapsed ? styles.projectPageHeaderCollapsed : ""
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
        {isHeaderCollapsed && (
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
              aria-expanded={!isHeaderCollapsed}
              className={styles.collapseHeaderButton}
              onClick={() => setIsHeaderCollapsed(false)}
              type="button"
            >
              Show header
            </button>
            {!project.isArchived && (
              <button
                className={`${styles.createTaskButton} ${styles.compactCreateTaskButton}`}
                onClick={() => setIsCreateDialogOpen(true)}
                type="button"
              >
                Create task
              </button>
            )}
          </div>
        )}
        <div className={styles.account}>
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
        {!isHeaderCollapsed && (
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
                aria-expanded={!isHeaderCollapsed}
                className={styles.collapseHeaderButton}
                onClick={() => setIsHeaderCollapsed(true)}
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

        {!project.isArchived && !isHeaderCollapsed && (
          <div className={styles.boardToolbar}>
            <button
              className={styles.createTaskButton}
              onClick={() => setIsCreateDialogOpen(true)}
              type="button"
            >
              Create task
            </button>
          </div>
        )}

        <section className={styles.board} aria-label="Tasks by status">
          {(Object.keys(taskStatusLabels) as TaskStatus[]).map((status) => {
            const tasks = project.tasks.filter(
              (task) => task.status === status,
            );

            return (
              <section
                className={styles.boardColumn}
                key={status}
                aria-labelledby={`status-${status}`}
              >
                <header className={styles.boardColumnHeader}>
                  <h2 id={`status-${status}`}>{taskStatusLabels[status]}</h2>
                  <span>{tasks.length}</span>
                </header>
                {tasks.length > 0 ? (
                  <ul className={styles.taskList}>
                    {tasks.map((task) => (
                      <li key={task.id}>
                        <button
                          className={styles.taskCard}
                          onClick={() => {
                            setIsDeleteConfirming(false);
                            setDescriptionDraft(task.description ?? "");
                            updateTask.reset();
                            deleteTask.reset();
                            setSelectedTask(task);
                          }}
                          type="button"
                        >
                          <h3>{task.title}</h3>
                          {task.description && <p>{task.description}</p>}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.emptyColumn}>No tasks yet.</p>
                )}
              </section>
            );
          })}
        </section>
      </section>

      <dialog
        aria-labelledby="task-details-title"
        className={`${styles.taskDialog} ${styles.taskDetailsDialog}`}
        onCancel={() => setSelectedTask(null)}
        onClose={() => {
          setSelectedTask(null);
          setIsDeleteConfirming(false);
        }}
        ref={taskDialogRef}
      >
        {selectedTask && (
          <form
            className={styles.taskDialogContent}
            key={selectedTask.id}
            onSubmit={(event) => event.preventDefault()}
          >
            <header className={styles.taskDetailsHeader}>
              <h2 id="task-details-title">{selectedTask.title}</h2>
              <button
                aria-label="Close task details"
                className={styles.taskDialogClose}
                onClick={() => setSelectedTask(null)}
                type="button"
              >
                ×
              </button>
            </header>
            <div className={styles.taskDetailsLayout}>
              <section
                aria-label="Task title and description"
                className={styles.taskDetailsMain}
              >
                <label className={styles.taskFormField}>
                  <span>Title</span>
                  <input
                    defaultValue={selectedTask.title}
                    disabled={project.isArchived || updateTask.isPending}
                    maxLength={200}
                    name="title"
                    onBlur={handleTaskFieldBlur}
                    required
                  />
                </label>
                <label
                  className={`${styles.taskFormField} ${styles.taskDescriptionField}`}
                >
                  <span>Description</span>
                  {descriptionDraft !== (selectedTask.description ?? "") && (
                    <span className={styles.taskDescriptionUnsaved}>
                      Unsaved changes
                    </span>
                  )}
                  <textarea
                    onChange={(event) =>
                      setDescriptionDraft(event.currentTarget.value)
                    }
                    value={descriptionDraft}
                    disabled={project.isArchived || updateTask.isPending}
                    maxLength={2000}
                    name="description"
                    placeholder="Add a description..."
                    rows={8}
                  />
                  {descriptionDraft !== (selectedTask.description ?? "") && (
                    <button
                      className={styles.taskDescriptionSave}
                      disabled={project.isArchived || updateTask.isPending}
                      onClick={saveDescription}
                      type="button"
                    >
                      {updateTask.isPending ? "Saving..." : "Save description"}
                    </button>
                  )}
                </label>
              </section>
              <aside
                aria-label="Task information"
                className={styles.taskDetailsSidebar}
              >
                <div className={styles.taskDetailsList}>
                  <label className={styles.taskFormField}>
                    <span>Status</span>
                    <select
                      defaultValue={selectedTask.status}
                      disabled={project.isArchived || updateTask.isPending}
                      name="status"
                      onBlur={handleTaskFieldBlur}
                    >
                      {(Object.keys(taskStatusLabels) as TaskStatus[]).map(
                        (status) => (
                          <option key={status} value={status}>
                            {taskStatusLabels[status]}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label className={styles.taskFormField}>
                    <span>Priority</span>
                    <select
                      defaultValue={selectedTask.priority}
                      disabled={project.isArchived || updateTask.isPending}
                      name="priority"
                      onBlur={handleTaskFieldBlur}
                    >
                      {(Object.keys(taskPriorityLabels) as TaskPriority[]).map(
                        (priority) => (
                          <option key={priority} value={priority}>
                            {taskPriorityLabels[priority]}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label className={styles.taskFormField}>
                    <span>Due date</span>
                    <input
                      defaultValue={formatDateInput(selectedTask.dueDate)}
                      disabled={project.isArchived || updateTask.isPending}
                      name="dueDate"
                      onBlur={handleTaskFieldBlur}
                      type="date"
                    />
                  </label>
                  <label className={styles.taskFormField}>
                    <span>Assignee</span>
                    <select
                      defaultValue={selectedTask.assigneeId ?? ""}
                      disabled={project.isArchived || updateTask.isPending}
                      name="assigneeId"
                      onBlur={handleTaskFieldBlur}
                    >
                      <option value="">Unassigned</option>
                      {project.workspaceMembers.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className={styles.taskFormField}>
                    <span>Creator</span>
                    <p>{selectedTask.creatorName || "Unavailable"}</p>
                  </div>
                </div>
              </aside>
            </div>
            {updateTask.isPending && (
              <p className={styles.taskSaveStatus} role="status">
                Saving changes...
              </p>
            )}
            {updateTask.isError && (
              <p className={styles.taskCreateError} role="alert">
                {getTaskMutationErrorMessage(updateTask.error, "update")}
              </p>
            )}
            {deleteTask.isError && (
              <p className={styles.taskCreateError} role="alert">
                {getTaskMutationErrorMessage(deleteTask.error, "delete")}
              </p>
            )}
            {!project.isArchived && (
              <footer className={styles.taskEditActions}>
                {isDeleteConfirming ? (
                  <div className={styles.taskDeleteConfirmation}>
                    <span>Delete this task?</span>
                    <button
                      className={styles.taskDeleteButton}
                      disabled={deleteTask.isPending}
                      onClick={() => deleteTask.mutate(selectedTask.id)}
                      type="button"
                    >
                      {deleteTask.isPending ? "Deleting..." : "Confirm delete"}
                    </button>
                    <button
                      className={styles.taskCancelButton}
                      disabled={deleteTask.isPending}
                      onClick={() => setIsDeleteConfirming(false)}
                      type="button"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    className={styles.taskDeleteButton}
                    disabled={updateTask.isPending || deleteTask.isPending}
                    onClick={() => setIsDeleteConfirming(true)}
                    type="button"
                  >
                    Delete task
                  </button>
                )}
              </footer>
            )}
          </form>
        )}
      </dialog>

      <dialog
        aria-labelledby="create-task-title"
        className={styles.taskDialog}
        onCancel={() => {
          setIsCreateDialogOpen(false);
          createTask.reset();
        }}
        onClose={() => setIsCreateDialogOpen(false)}
        ref={createDialogRef}
      >
        <form
          className={styles.taskDialogContent}
          onSubmit={handleCreateTask}
          ref={createFormRef}
        >
          <div className={styles.taskDialogHeader}>
            <h2 id="create-task-title">Create task</h2>
            <button
              aria-label="Close create task dialog"
              className={styles.taskDialogClose}
              onClick={() => {
                setIsCreateDialogOpen(false);
                createTask.reset();
              }}
              type="button"
            >
              ×
            </button>
          </div>
          <label className={styles.taskFormField}>
            <span>Title</span>
            <input autoFocus maxLength={200} name="title" required />
          </label>
          <label className={styles.taskFormField}>
            <span>Description</span>
            <textarea maxLength={2000} name="description" rows={4} />
          </label>
          <div className={styles.taskFormRow}>
            <label className={styles.taskFormField}>
              <span>Status</span>
              <select defaultValue="TODO" name="status">
                {(Object.keys(taskStatusLabels) as TaskStatus[]).map(
                  (status) => (
                    <option key={status} value={status}>
                      {taskStatusLabels[status]}
                    </option>
                  ),
                )}
              </select>
            </label>
            <label className={styles.taskFormField}>
              <span>Priority</span>
              <select defaultValue="MEDIUM" name="priority">
                {(Object.keys(taskPriorityLabels) as TaskPriority[]).map(
                  (priority) => (
                    <option key={priority} value={priority}>
                      {taskPriorityLabels[priority]}
                    </option>
                  ),
                )}
              </select>
            </label>
          </div>
          <label className={styles.taskFormField}>
            <span>Due date</span>
            <input name="dueDate" type="date" />
          </label>
          <button
            className={styles.createTaskButton}
            disabled={createTask.isPending}
            type="submit"
          >
            {createTask.isPending ? "Creating task..." : "Create task"}
          </button>
          {createTask.isError && (
            <p className={styles.taskCreateError} role="alert">
              {getTaskCreateErrorMessage(createTask.error)}
            </p>
          )}
        </form>
      </dialog>
    </main>
  );
}

function formatDateInput(dueDate: Date | null) {
  return dueDate ? new Date(dueDate).toISOString().slice(0, 10) : "";
}

function isTaskStatus(value: string): value is TaskStatus {
  return Object.hasOwn(taskStatusLabels, value);
}

function isTaskPriority(value: string): value is TaskPriority {
  return Object.hasOwn(taskPriorityLabels, value);
}

class TaskCreateError extends Error {
  constructor(readonly status: number) {
    super("Unable to create the task. Please try again.");
  }
}

function getTaskCreateErrorMessage(error: Error) {
  if (error instanceof TaskCreateError) {
    if (error.status === 401) {
      return "Please sign in again to create a task.";
    }

    if (error.status === 403) {
      return "You must be a workspace member to create tasks.";
    }

    if (error.status === 404) {
      return "This project could not be found.";
    }

    if (error.status === 409) {
      return "Archived projects are read-only.";
    }

    if (error.status === 400) {
      return "Enter a valid task title, description, status, priority, and due date.";
    }

    return "Unable to create the task. Please try again.";
  }

  return error.message || "Unable to create the task. Please try again.";
}

class TaskMutationError extends Error {
  constructor(readonly status: number) {
    super("Unable to update the task. Please try again.");
  }
}

function getTaskMutationErrorMessage(
  error: Error,
  action: "update" | "delete",
) {
  const actionLabel = action === "update" ? "update" : "delete";

  if (error instanceof TaskMutationError) {
    if (error.status === 401) {
      return `Please sign in again to ${actionLabel} this task.`;
    }

    if (error.status === 403) {
      return "You must be a workspace member to manage tasks.";
    }

    if (error.status === 404) {
      return "This task could not be found.";
    }

    if (error.status === 409) {
      return "Archived projects are read-only.";
    }

    if (error.status === 400) {
      return "Provide valid task details and assign only a workspace member.";
    }

    return `Unable to ${actionLabel} this task. Please try again.`;
  }

  return (
    error.message || `Unable to ${actionLabel} this task. Please try again.`
  );
}
