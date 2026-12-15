import { AuthForm } from "@/components/auth-form";
import { RouterRecorder } from "../router-recorder";

export const SignUpStory = () => (
  <RouterRecorder>
    <AuthForm mode="sign-up" />
  </RouterRecorder>
);
