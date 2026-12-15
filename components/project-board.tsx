"use client";

import { DragDropProvider } from "@dnd-kit/react";
import { isSortable } from "@dnd-kit/react/sortable";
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
import { formatDateInput } from "@/helpers/date.helper";
import { isTaskPriority, isTaskStatus } from "@/helpers/task.helper";
import {
  getTaskCreateErrorMessage,
  getTaskMutationErrorMessage,
  getTaskOrderErrorMessage,
  TaskCreateError,
  TaskMutationError,
  TaskOrderError,
} from "@/helpers/task-error.helper";
import {
  type ProjectBoardProps,
  type ProjectTask,
  type TaskUpdateInput,
  taskPriorityLabels,
  taskStatusLabels,
} from "@/interfaces/project.interfaces";
import { BoardColumn } from "./board-column";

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
  const [boardTasks, setBoardTasks] = useState(project.tasks);
  const boardTasksRef = useRef(project.tasks);
  const dragStartTasksRef = useRef(project.tasks);
  function updateBoardTasks(tasks: ProjectTask[]) {
    boardTasksRef.current = tasks;
    setBoardTasks(tasks);
  }
  useEffect(() => {
    boardTasksRef.current = project.tasks;
    setBoardTasks(project.tasks);
  }, [project.tasks]);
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
  const reorderTasks = useMutation<
    void,
    Error,
    {
      status: TaskStatus;
      taskIds: string[];
      movedTask?: { id: string; fromStatus: TaskStatus };
      previousTasks: ProjectTask[];
    }
  >({
    mutationFn: async ({ status, taskIds, movedTask }) => {
      const response = await axios.patch(
        `/api/v1/projects/${project.id}/tasks/reorder`,
        { status, taskIds, ...(movedTask && { movedTask }) },
        { validateStatus: () => true },
      );

      if (response.status < 200 || response.status >= 300) {
        throw new TaskOrderError(response.status);
      }
    },
    onError: (_error, { previousTasks }) => {
      updateBoardTasks(previousTasks);
    },
    onSuccess: () => {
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
          updates = { priority: value as TaskPriority | undefined };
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
        <DragDropProvider
          onDragStart={() => {
            dragStartTasksRef.current = boardTasksRef.current;
          }}
          onDragOver={(event) => {
            const { source, target } = event.operation;
            if (!isSortable(source)) return;

            const destinationGroup = isSortable(target)
              ? target.group
              : target?.id;
            if (
              typeof destinationGroup !== "string" ||
              !isTaskStatus(destinationGroup)
            ) {
              return;
            }

            const currentTasks = boardTasksRef.current;
            const movedTask = currentTasks.find(
              (task) => task.id === source.id,
            );
            if (!movedTask || movedTask.status === destinationGroup) return;

            const sourceColumn = currentTasks.filter(
              (task) =>
                task.status === movedTask.status && task.id !== movedTask.id,
            );
            const destinationColumn = currentTasks.filter(
              (task) =>
                task.status === destinationGroup && task.id !== movedTask.id,
            );
            const targetCenterY = isSortable(target)
              ? target.shape?.center.y
              : undefined;
            const sourceCenterY = event.operation.shape?.current.center.y;
            const insertionIndex =
              isSortable(target) &&
              targetCenterY !== undefined &&
              sourceCenterY !== undefined
                ? target.index + Number(sourceCenterY > targetCenterY)
                : destinationColumn.length;
            const reorderedDestination = [...destinationColumn];
            reorderedDestination.splice(insertionIndex, 0, {
              ...movedTask,
              status: destinationGroup,
            });

            updateBoardTasks([
              ...currentTasks.filter(
                (task) =>
                  task.status !== movedTask.status &&
                  task.status !== destinationGroup,
              ),
              ...sourceColumn,
              ...reorderedDestination,
            ]);
          }}
          onDragEnd={(event) => {
            if (event.canceled) {
              updateBoardTasks(dragStartTasksRef.current);
              return;
            }

            const { source, target } = event.operation;
            if (!isSortable(source)) return;

            const destinationGroup = isSortable(target)
              ? target.group
              : target?.id;
            if (
              typeof destinationGroup !== "string" ||
              !isTaskStatus(destinationGroup)
            ) {
              return;
            }

            const previousTasks = dragStartTasksRef.current;
            const currentTasks = boardTasksRef.current;
            const movedTask = previousTasks.find(
              (task) => task.id === source.id,
            );
            if (!movedTask) return;

            const initialGroup = movedTask.status;
            const initialIndex = previousTasks
              .filter((task) => task.status === initialGroup)
              .findIndex((task) => task.id === movedTask.id);
            const { index } = source;
            if (initialGroup === destinationGroup && initialIndex === index) {
              return;
            }

            const isMovingBetweenColumns = initialGroup !== destinationGroup;
            const reorderedSource = currentTasks.filter(
              (task) =>
                task.status === initialGroup && task.id !== movedTask.id,
            );
            const destinationColumn = currentTasks.filter(
              (task) =>
                task.status === destinationGroup && task.id !== movedTask.id,
            );
            let insertionIndex = index;
            if (isMovingBetweenColumns && !isSortable(target)) {
              insertionIndex = destinationColumn.length;
            } else if (
              isMovingBetweenColumns &&
              source.group !== destinationGroup &&
              isSortable(target)
            ) {
              const targetCenterY = target.shape?.center.y;
              const sourceCenterY = event.operation.shape?.current.center.y;
              insertionIndex =
                targetCenterY !== undefined && sourceCenterY !== undefined
                  ? target.index + Number(sourceCenterY > targetCenterY)
                  : destinationColumn.length;
            }
            const reorderedDestination = [...destinationColumn];
            reorderedDestination.splice(
              insertionIndex,
              0,
              isMovingBetweenColumns
                ? { ...movedTask, status: destinationGroup }
                : movedTask,
            );

            updateBoardTasks([
              ...currentTasks.filter(
                (task) =>
                  task.status !== initialGroup &&
                  task.status !== destinationGroup,
              ),
              ...(isMovingBetweenColumns ? reorderedSource : []),
              ...reorderedDestination,
            ]);
            reorderTasks.mutate({
              status: destinationGroup,
              taskIds: reorderedDestination.map((task) => task.id),
              ...(isMovingBetweenColumns && {
                movedTask: { id: movedTask.id, fromStatus: initialGroup },
              }),
              previousTasks,
            });
          }}
        >
          {reorderTasks.isError && (
            <p className={styles.taskCreateError} role="alert">
              {getTaskOrderErrorMessage(reorderTasks.error)}
            </p>
          )}
          <section className={styles.board} aria-label="Tasks by status">
            {(Object.keys(taskStatusLabels) as TaskStatus[]).map((status) => {
              const tasks = boardTasks.filter((task) => task.status === status);

              return (
                <BoardColumn
                  key={status}
                  status={status}
                  tasks={tasks}
                  isReordering={reorderTasks.isPending || project.isArchived}
                  onTaskClick={(task) => {
                    setIsDeleteConfirming(false);
                    setDescriptionDraft(task.description ?? "");
                    updateTask.reset();
                    deleteTask.reset();
                    setSelectedTask(task);
                  }}
                />
              );
            })}
          </section>
        </DragDropProvider>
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
