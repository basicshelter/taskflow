"use client";

import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { useRouter } from "next/navigation";
import type { SubmitEvent } from "react";
import styles from "@/app/home.module.scss";
import {
  getProjectCreateErrorMessage,
  ProjectCreateError,
} from "@/helpers/project-create.helper";

export const ProjectCreateForm = ({ workspaceId }: { workspaceId: string }) => {
  const router = useRouter();
  const createProject = useMutation<void, Error, string>({
    mutationFn: async (name) => {
      const response = await axios.post(
        `/api/v1/workspaces/${workspaceId}/projects`,
        { name },
        {
          validateStatus: () => true,
        },
      );

      if (response.status < 200 || response.status >= 300) {
        throw new ProjectCreateError(response.status);
      }
    },
    onSuccess: () => router.refresh(),
  });

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    createProject.mutate(String(formData.get("name") ?? ""));
  };

  return (
    <form className={styles.projectCreateForm} onSubmit={handleSubmit}>
      <label className={styles.workspaceNameField}>
        <input
          aria-label="Project name"
          className={styles.workspaceNameInput}
          maxLength={120}
          minLength={2}
          name="name"
          placeholder="e.g. Website redesign"
          required
        />
      </label>
      <button
        className={styles.heroCta}
        disabled={createProject.isPending}
        type="submit"
      >
        {createProject.isPending ? "Creating project..." : "Create project"}
        {!createProject.isPending && <span aria-hidden="true">↗</span>}
      </button>
      {createProject.isError && (
        <p className={styles.workspaceCreateError} role="alert">
          {getProjectCreateErrorMessage(createProject.error)}
        </p>
      )}
    </form>
  );
};
