export class WorkspaceCreateError extends Error {
  constructor(readonly status: number) {
    super("Unable to create your workspace. Please try again.");
  }
}

export const getWorkspaceCreateErrorMessage = (error: Error) => {
  if (error instanceof WorkspaceCreateError) {
    if (error.status === 401) {
      return "Please sign in again to create a workspace.";
    }

    if (error.status === 400) {
      return "Enter a workspace name between 2 and 100 characters.";
    }

    return "Unable to create your workspace. Please try again.";
  }

  return error.message || "Unable to create your workspace. Please try again.";
};
