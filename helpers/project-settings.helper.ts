import axios from "axios";
import type {
  ProjectAction,
  ProjectUpdate,
} from "@/interfaces/project-settings.interface";

export const performProjectAction = async (
  projectId: string,
  action: ProjectAction,
): Promise<ProjectUpdate> => {
  try {
    const response = await axios.patch<ProjectUpdate>(
      `/api/v1/projects/${projectId}`,
      action.kind === "update"
        ? { name: action.name, description: action.description }
        : { archive: true },
    );
    return response.data;
  } catch (error) {
    throw new Error(getProjectActionErrorMessage(error), { cause: error });
  }
};

export const getProjectActionErrorMessage = (error: unknown) => {
  if (axios.isAxiosError<{ error?: unknown }>(error)) {
    const responseMessage = error.response?.data?.error;
    if (typeof responseMessage === "string") return responseMessage;
    return error.message || "Unable to update this project.";
  }

  if (error instanceof Error) {
    return error.message || "Unable to update this project.";
  }

  return "Unable to update this project.";
};
