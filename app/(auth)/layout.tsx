import type { ReactNode } from "react";
import { Suspense } from "react";
import styles from "@/app/auth.module.scss";
import { SignedOutOnly } from "@/components/signed-out-only";

const AuthLayout = ({ children }: { children: ReactNode }) => (
  <Suspense
    fallback={
      <main className={styles.page} aria-busy="true">
        <p className={styles.sessionCheck}>Checking your session…</p>
      </main>
    }
  >
    <SignedOutOnly>{children}</SignedOutOnly>
  </Suspense>
);

export default AuthLayout;
