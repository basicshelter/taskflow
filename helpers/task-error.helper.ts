export class TaskCreateError extends Error {
  constructor(readonly status: number) {
    super("Unable to create the task. Please try again.");
  }
}

export const getTaskCreateErrorMessage = (error: Error) => {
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
};

export class TaskMutationError extends Error {
  constructor(readonly status: number) {
    super("Unable to update the task. Please try again.");
  }
}

export class TaskOrderError extends Error {
  constructor(readonly status: number) {
    super("Unable to save task order. Please try again.");
  }
}

export const getTaskOrderErrorMessage = (error: Error) => {
  if (error instanceof TaskOrderError) {
    if (error.status === 401) {
      return "Please sign in again to reorder tasks.";
    }

    if (error.status === 403) {
      return "You must be a workspace member to reorder tasks.";
    }

    if (error.status === 404) {
      return "This project could not be found.";
    }

    if (error.status === 409) {
      return "Archived projects are read-only.";
    }

    if (error.status === 400) {
      return "The task order is invalid. Refresh the board and try again.";
    }

    return "Unable to save task order. Please try again.";
  }

  return error.message || "Unable to save task order. Please try again.";
};

export const getTaskMutationErrorMessage = (
  error: Error,
  action: "update" | "delete",
) => {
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
};
