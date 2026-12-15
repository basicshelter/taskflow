import axios from "axios";
import type { MemberAction } from "@/interfaces/workspace-settings.interface";

export const performMemberAction = async (
  workspaceId: string,
  action: MemberAction,
): Promise<string | undefined> => {
  const workspacePath = `/api/v1/workspaces/${workspaceId}`;

  try {
    switch (action.kind) {
      case "invite":
        await axios.post(`${workspacePath}/members`, { email: action.email });
        return;
      case "update-role":
        await axios.patch(`${workspacePath}/members/${action.memberId}`, {
          role: action.role,
        });
        return;
      case "remove":
        await axios.delete(`${workspacePath}/members/${action.memberId}`);
        return;
      case "transfer-ownership":
        await axios.post(`${workspacePath}/ownership`, {
          newOwnerId: action.newOwnerId,
        });
        return;
      case "rename-workspace": {
        const response = await axios.patch<{ name: string }>(workspacePath, {
          name: action.name,
        });
        return response.data.name;
      }
      case "delete-workspace":
        await axios.delete(workspacePath);
        return;
    }
  } catch (error) {
    const message = getMemberActionErrorMessage(error);
    throw new Error(message, { cause: error });
  }
};

export const getMemberActionErrorMessage = (error: unknown) => {
  if (axios.isAxiosError<{ error?: unknown }>(error)) {
    const responseMessage = error.response?.data?.error;

    if (typeof responseMessage === "string") {
      return responseMessage;
    }

    return error.message || "Unable to update workspace members.";
  }

  if (error instanceof Error) {
    return error.message || "Unable to update workspace members.";
  }

  return "Unable to update workspace members.";
};
