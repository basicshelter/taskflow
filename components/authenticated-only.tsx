import type { ReactNode } from "react";
import { verifySession } from "@/lib/auth-session";

export const AuthenticatedOnly = async ({
  children,
}: {
  children: ReactNode;
}) => {
  await verifySession();
  return children;
};
