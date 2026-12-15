import type { ComponentType } from "react";
import { AdaptiveListStory } from "./stories/adaptive-list.story";
import { ProjectBoardStory } from "./stories/project-board.story";
import { ProjectCreateStory } from "./stories/project-create.story";
import { SignInStory } from "./stories/sign-in.story";
import { SignUpStory } from "./stories/sign-up.story";
import { WorkspaceCreateStory } from "./stories/workspace-create.story";

export const stories: Record<string, ComponentType> = {
  "auth/sign-in": SignInStory,
  "auth/sign-up": SignUpStory,
  "workspace/create": WorkspaceCreateStory,
  "project/create": ProjectCreateStory,
  "project/board": ProjectBoardStory,
  "workspace/adaptive-list": AdaptiveListStory,
};
