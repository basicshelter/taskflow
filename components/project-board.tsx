"use client";

import { DragDropProvider } from "@dnd-kit/react";
import { isSortable } from "@dnd-kit/react/sortable";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { useRouter } from "next/navigation";
import {
  type FocusEvent,
  type SubmitEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import styles from "@/app/home.module.scss";
import { CreateTaskDialog } from "@/components/create-task-dialog";
import { ProjectBoardHeader } from "@/components/project-board-header";
import { TaskDetailsDialog } from "@/components/task-details-dialog";
import type { TaskPriority, TaskStatus } from "@/generated/prisma/client";
import { formatDateInput } from "@/helpers/date.helper";
import { isTaskPriority, isTaskStatus } from "@/helpers/task.helper";
import {
  getTaskOrderErrorMessage,
  TaskCreateError,
  TaskMutationError,
  TaskOrderError,
} from "@/helpers/task-error.helper";
import {
  type ProjectBoardProps,
  type ProjectTask,
  type TaskUpdateInput,
  taskStatusLabels,
} from "@/interfaces/project.interface";
import { BoardColumn } from "./board-column";

export const ProjectBoard = ({
  project,
  workspaceId,
  userName,
  initialTaskId,
}: ProjectBoardProps) => {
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
  const updateBoardTasks = (tasks: ProjectTask[]) => {
    boardTasksRef.current = tasks;
    setBoardTasks(tasks);
  };
  useEffect(() => {
    boardTasksRef.current = project.tasks;
    setBoardTasks(project.tasks);
  }, [project.tasks]);
  useEffect(() => {
    if (!initialTaskId) return;
    const task = project.tasks.find(({ id }) => id === initialTaskId);
    if (!task) return;
    setIsDeleteConfirming(false);
    setDescriptionDraft(task.description ?? "");
    setSelectedTask(task);
  }, [initialTaskId, project.tasks]);
  const closeTaskDetails = useCallback(() => {
    setSelectedTask(null);
    setIsDeleteConfirming(false);
    if (initialTaskId) {
      router.replace(`/projects/${project.id}`, { scroll: false });
    }
  }, [initialTaskId, project.id, router]);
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
      closeTaskDetails();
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

  const handleCreateTask = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    createTask.mutate(new FormData(event.currentTarget));
  };

  const handleTaskFieldBlur = (
    event: FocusEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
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
  };

  const saveDescription = () => {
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
  };

  useEffect(() => {
    const dialog = taskDialogRef.current;
    if (!dialog) return;
    const closeOnBackdrop = (event: MouseEvent) => {
      if (event.target === dialog) {
        closeTaskDetails();
      }
    };
    dialog.addEventListener("click", closeOnBackdrop);
    if (selectedTask && !dialog.open) dialog.showModal();
    if (!selectedTask && dialog.open) dialog.close();
    return () => dialog.removeEventListener("click", closeOnBackdrop);
  }, [selectedTask, closeTaskDetails]);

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
      <ProjectBoardHeader
        project={project}
        workspaceId={workspaceId}
        userName={userName}
        isCollapsed={isHeaderCollapsed}
        onCollapseChange={setIsHeaderCollapsed}
        onCreateTask={() => setIsCreateDialogOpen(true)}
      >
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
      </ProjectBoardHeader>

      <TaskDetailsDialog
        project={project}
        selectedTask={selectedTask}
        descriptionDraft={descriptionDraft}
        isDeleteConfirming={isDeleteConfirming}
        isUpdatePending={updateTask.isPending}
        updateError={updateTask.isError ? updateTask.error : null}
        isDeletePending={deleteTask.isPending}
        deleteError={deleteTask.isError ? deleteTask.error : null}
        dialogRef={taskDialogRef}
        onCancel={closeTaskDetails}
        onClose={closeTaskDetails}
        onFieldBlur={handleTaskFieldBlur}
        onDescriptionChange={setDescriptionDraft}
        onSaveDescription={saveDescription}
        onRequestDelete={() => setIsDeleteConfirming(true)}
        onConfirmDelete={() => {
          if (selectedTask) {
            deleteTask.mutate(selectedTask.id);
          }
        }}
        onCancelDelete={() => setIsDeleteConfirming(false)}
      />
      <CreateTaskDialog
        dialogRef={createDialogRef}
        formRef={createFormRef}
        isPending={createTask.isPending}
        error={createTask.isError ? createTask.error : null}
        onSubmit={handleCreateTask}
        onCancel={() => {
          setIsCreateDialogOpen(false);
          createTask.reset();
        }}
        onClose={() => setIsCreateDialogOpen(false)}
      />
    </main>
  );
};
