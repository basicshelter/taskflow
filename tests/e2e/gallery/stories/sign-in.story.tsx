import { AuthForm } from "@/components/auth-form";
import { RouterRecorder } from "../router-recorder";

export const SignInStory = () => (
  <RouterRecorder>
    <AuthForm mode="sign-in" />
  </RouterRecorder>
);
