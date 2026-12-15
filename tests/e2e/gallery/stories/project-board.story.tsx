import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ProjectBoard } from "@/components/project-board";

export const ProjectBoardStory = () => {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  return (
    <QueryClientProvider client={queryClient}>
      <ProjectBoard
        project={{
          id: "project-1",
          name: "Website",
          description: "Redesign the company website.",
          isArchived: false,
          workspaceMembers: [
            { id: "user-1", name: "Alex" },
            { id: "user-2", name: "Taylor" },
          ],
          tasks: [
            {
              id: "task-1",
              title: "Write copy",
              description: null,
              status: "TODO",
              priority: "MEDIUM",
              dueDate: null,
              assigneeId: null,
              creatorName: "Alex",
              assigneeName: null,
            },
            {
              id: "task-5",
              title: "Plan launch",
              description: null,
              status: "TODO",
              priority: "LOW",
              dueDate: null,
              assigneeId: null,
              creatorName: "Alex",
              assigneeName: null,
            },
            {
              id: "task-2",
              title: "Build layout",
              description: "Build the responsive page layout.",
              status: "IN_PROGRESS",
              priority: "HIGH",
              dueDate: new Date("2026-11-15T00:00:00.000Z"),
              assigneeId: "user-2",
              creatorName: "Alex",
              assigneeName: "Taylor",
            },
            {
              id: "task-3",
              title: "Review design",
              description: null,
              status: "IN_REVIEW",
              priority: "LOW",
              dueDate: null,
              assigneeId: null,
              creatorName: "Alex",
              assigneeName: null,
            },
            {
              id: "task-4",
              title: "Publish site",
              description: null,
              status: "DONE",
              priority: "URGENT",
              dueDate: null,
              assigneeId: null,
              creatorName: "Alex",
              assigneeName: null,
            },
          ],
        }}
        userName="Alex"
        workspaceId="workspace-1"
      />
    </QueryClientProvider>
  );
};
