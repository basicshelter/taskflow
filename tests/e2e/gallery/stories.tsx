import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentType } from "react";
import { AdaptiveListPage } from "@/components/adaptive-list-page";
import { AuthForm } from "@/components/auth-form";
import { ProjectBoard } from "@/components/project-board";
import { ProjectCreateForm } from "@/components/project-create-form";
import { WorkspaceCreateForm } from "@/components/workspace-create-form";
import { RouterRecorder } from "./router-recorder";

function withRouterRecorder(Component: ComponentType) {
  return function RecordedStory() {
    return (
      <RouterRecorder>
        <Component />
      </RouterRecorder>
    );
  };
}

function SignInForm() {
  return <AuthForm mode="sign-in" />;
}

function SignUpForm() {
  return <AuthForm mode="sign-up" />;
}

function WorkspaceForm() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  return (
    <QueryClientProvider client={queryClient}>
      <WorkspaceCreateForm />
    </QueryClientProvider>
  );
}

function ProjectForm() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });

  return (
    <QueryClientProvider client={queryClient}>
      <ProjectCreateForm workspaceId="workspace-1" />
    </QueryClientProvider>
  );
}

function ProjectBoardStory() {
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
}

function AdaptiveListStory() {
  return (
    <AdaptiveListPage
      compactBackHref="/workspaces"
      compactBackLabel="All workspaces"
      context="WORKSPACE"
      pageTitle="Design"
      userName="Alex"
    >
      <section style={{ flex: "none", height: 1200 }}>
        <h1>Design</h1>
      </section>
    </AdaptiveListPage>
  );
}

export const stories: Record<string, ComponentType> = {
  "auth/sign-in": withRouterRecorder(SignInForm),
  "auth/sign-up": withRouterRecorder(SignUpForm),
  "workspace/create": withRouterRecorder(WorkspaceForm),
  "project/create": withRouterRecorder(ProjectForm),
  "project/board": ProjectBoardStory,
  "workspace/adaptive-list": AdaptiveListStory,
};
