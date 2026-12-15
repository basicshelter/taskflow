import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WorkspaceCreateForm } from "@/components/workspace-create-form";
import { RouterRecorder } from "../router-recorder";

export const WorkspaceCreateStory = () => {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  return (
    <RouterRecorder>
      <QueryClientProvider client={queryClient}>
        <WorkspaceCreateForm />
      </QueryClientProvider>
    </RouterRecorder>
  );
};
