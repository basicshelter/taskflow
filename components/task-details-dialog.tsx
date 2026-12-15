"use client";

import type { FocusEvent, RefObject } from "react";
import styles from "@/app/home.module.scss";
import { formatDateInput } from "@/helpers/date.helper";
import { getTaskMutationErrorMessage } from "@/helpers/task-error.helper";
import type {
  ProjectBoardProps,
  ProjectTask,
} from "@/interfaces/project.interface";
import {
  taskPriorityLabels,
  taskStatusLabels,
} from "@/interfaces/project.interface";

type TaskDetailsDialogProps = {
  project: Pick<
    ProjectBoardProps["project"],
    "isArchived" | "workspaceMembers"
  >;
  selectedTask: ProjectTask | null;
  descriptionDraft: string;
  isDeleteConfirming: boolean;
  isUpdatePending: boolean;
  updateError: Error | null;
  isDeletePending: boolean;
  deleteError: Error | null;
  dialogRef: RefObject<HTMLDialogElement | null>;
  onCancel: () => void;
  onClose: () => void;
  onFieldBlur: (
    event: FocusEvent<HTMLInputElement | HTMLSelectElement>,
  ) => void;
  onDescriptionChange: (description: string) => void;
  onSaveDescription: () => void;
  onRequestDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
};

export const TaskDetailsDialog = ({
  project,
  selectedTask,
  descriptionDraft,
  isDeleteConfirming,
  isUpdatePending,
  updateError,
  isDeletePending,
  deleteError,
  dialogRef,
  onCancel,
  onClose,
  onFieldBlur,
  onDescriptionChange,
  onSaveDescription,
  onRequestDelete,
  onConfirmDelete,
  onCancelDelete,
}: TaskDetailsDialogProps) => (
  <dialog
    aria-labelledby="task-details-title"
    className={`${styles.taskDialog} ${styles.taskDetailsDialog}`}
    onCancel={onCancel}
    onClose={onClose}
    ref={dialogRef}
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
            onClick={onCancel}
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
                disabled={project.isArchived || isUpdatePending}
                maxLength={200}
                name="title"
                onBlur={onFieldBlur}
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
                  onDescriptionChange(event.currentTarget.value)
                }
                value={descriptionDraft}
                disabled={project.isArchived || isUpdatePending}
                maxLength={2000}
                name="description"
                placeholder="Add a description..."
                rows={8}
              />
              {descriptionDraft !== (selectedTask.description ?? "") && (
                <button
                  className={styles.taskDescriptionSave}
                  disabled={project.isArchived || isUpdatePending}
                  onClick={onSaveDescription}
                  type="button"
                >
                  {isUpdatePending ? "Saving..." : "Save description"}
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
                  disabled={project.isArchived || isUpdatePending}
                  name="status"
                  onBlur={onFieldBlur}
                >
                  {Object.keys(taskStatusLabels).map((status) => (
                    <option key={status} value={status}>
                      {
                        taskStatusLabels[
                          status as keyof typeof taskStatusLabels
                        ]
                      }
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.taskFormField}>
                <span>Priority</span>
                <select
                  defaultValue={selectedTask.priority}
                  disabled={project.isArchived || isUpdatePending}
                  name="priority"
                  onBlur={onFieldBlur}
                >
                  {Object.keys(taskPriorityLabels).map((priority) => (
                    <option key={priority} value={priority}>
                      {
                        taskPriorityLabels[
                          priority as keyof typeof taskPriorityLabels
                        ]
                      }
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.taskFormField}>
                <span>Due date</span>
                <input
                  defaultValue={formatDateInput(selectedTask.dueDate)}
                  disabled={project.isArchived || isUpdatePending}
                  name="dueDate"
                  onBlur={onFieldBlur}
                  type="date"
                />
              </label>
              <label className={styles.taskFormField}>
                <span>Assignee</span>
                <select
                  defaultValue={selectedTask.assigneeId ?? ""}
                  disabled={project.isArchived || isUpdatePending}
                  name="assigneeId"
                  onBlur={onFieldBlur}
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
        {isUpdatePending && (
          <p className={styles.taskSaveStatus} role="status">
            Saving changes...
          </p>
        )}
        {updateError && (
          <p className={styles.taskCreateError} role="alert">
            {getTaskMutationErrorMessage(updateError, "update")}
          </p>
        )}
        {deleteError && (
          <p className={styles.taskCreateError} role="alert">
            {getTaskMutationErrorMessage(deleteError, "delete")}
          </p>
        )}
        {!project.isArchived && (
          <footer className={styles.taskEditActions}>
            {isDeleteConfirming ? (
              <div className={styles.taskDeleteConfirmation}>
                <span>Delete this task?</span>
                <button
                  className={styles.taskDeleteButton}
                  disabled={isDeletePending}
                  onClick={onConfirmDelete}
                  type="button"
                >
                  {isDeletePending ? "Deleting..." : "Confirm delete"}
                </button>
                <button
                  className={styles.taskCancelButton}
                  disabled={isDeletePending}
                  onClick={onCancelDelete}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                className={styles.taskDeleteButton}
                disabled={isUpdatePending || isDeletePending}
                onClick={onRequestDelete}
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
);
