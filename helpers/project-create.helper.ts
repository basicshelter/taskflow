export class ProjectCreateError extends Error {
  constructor(readonly status: number) {
    super("Unable to create your project. Please try again.");
  }
}

export const getProjectCreateErrorMessage = (error: Error) => {
  if (error instanceof ProjectCreateError) {
    if (error.status === 401) {
      return "Please sign in again to create a project.";
    }

    if (error.status === 403) {
      return "Only workspace owners and admins can create projects.";
    }

    if (error.status === 404) {
      return "This workspace could not be found.";
    }

    if (error.status === 400) {
      return "Enter a project name between 2 and 120 characters.";
    }

    return "Unable to create your project. Please try again.";
  }

  return error.message || "Unable to create your project. Please try again.";
};
