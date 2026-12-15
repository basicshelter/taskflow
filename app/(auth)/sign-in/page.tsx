import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Sign in — Taskflow",
  description: "Sign in to your Taskflow workspace.",
};

const SignInPage = () => {
  return <AuthForm mode="sign-in" />;
};
export default SignInPage;
