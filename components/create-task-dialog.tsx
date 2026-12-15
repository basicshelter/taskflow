"use client";

import type { RefObject, SubmitEvent } from "react";
import styles from "@/app/home.module.scss";
import type { TaskPriority, TaskStatus } from "@/generated/prisma/client";
import { getTaskCreateErrorMessage } from "@/helpers/task-error.helper";
import {
  taskPriorityLabels,
  taskStatusLabels,
} from "@/interfaces/project.interface";

type CreateTaskDialogProps = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  formRef: RefObject<HTMLFormElement | null>;
  isPending: boolean;
  error: Error | null;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  onClose: () => void;
};

export const CreateTaskDialog = ({
  dialogRef,
  formRef,
  isPending,
  error,
  onSubmit,
  onCancel,
  onClose,
}: CreateTaskDialogProps) => (
  <dialog
    aria-labelledby="create-task-title"
    className={styles.taskDialog}
    onCancel={onCancel}
    onClose={onClose}
    ref={dialogRef}
  >
    <form
      className={styles.taskDialogContent}
      onSubmit={onSubmit}
      ref={formRef}
    >
      <div className={styles.taskDialogHeader}>
        <h2 id="create-task-title">Create task</h2>
        <button
          aria-label="Close create task dialog"
          className={styles.taskDialogClose}
          onClick={onCancel}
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
            {(Object.keys(taskStatusLabels) as TaskStatus[]).map((status) => (
              <option key={status} value={status}>
                {taskStatusLabels[status]}
              </option>
            ))}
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
        disabled={isPending}
        type="submit"
      >
        {isPending ? "Creating task..." : "Create task"}
      </button>
      {error && (
        <p className={styles.taskCreateError} role="alert">
          {getTaskCreateErrorMessage(error)}
        </p>
      )}
    </form>
  </dialog>
);
