import { Suspense } from "react";
import styles from "@/app/home.module.scss";
import { WorkspaceList } from "@/components/workspace-list";

const WorkspacesPage = () => (
  <Suspense
    fallback={
      <main className={styles.page} aria-busy="true">
        <p className={styles.sessionCheck}>Loading your workspaces...</p>
      </main>
    }
  >
    <WorkspaceList />
  </Suspense>
);

export default WorkspacesPage;
