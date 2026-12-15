import type { ReactNode } from "react";
import { Suspense } from "react";
import styles from "@/app/home.module.scss";
import { AuthenticatedOnly } from "@/components/authenticated-only";

const AppLayout = ({ children }: { children: ReactNode }) => (
  <Suspense
    fallback={
      <main className={styles.page} aria-busy="true">
        <p className={styles.sessionCheck}>Checking your session...</p>
      </main>
    }
  >
    <AuthenticatedOnly>{children}</AuthenticatedOnly>
  </Suspense>
);

export default AppLayout;
