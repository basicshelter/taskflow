import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ProjectCreateForm } from "@/components/project-create-form";
import { RouterRecorder } from "../router-recorder";

export const ProjectCreateStory = () => {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  return (
    <RouterRecorder>
      <QueryClientProvider client={queryClient}>
        <ProjectCreateForm workspaceId="workspace-1" />
      </QueryClientProvider>
    </RouterRecorder>
  );
};
