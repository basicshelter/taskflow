import { Suspense } from "react";
import { HomeContent } from "@/components/home-content";
import styles from "./home.module.scss";

const Home = () => (
  <Suspense
    fallback={
      <main className={styles.page} aria-busy="true">
        <p className={styles.sessionCheck}>Checking your workspace...</p>
      </main>
    }
  >
    <HomeContent />
  </Suspense>
);

export default Home;
