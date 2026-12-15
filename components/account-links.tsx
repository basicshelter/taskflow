import Link from "next/link";
import styles from "@/app/home.module.scss";

export const AccountLinks = () => (
  <nav className={styles.navigation} aria-label="Account">
    <Link href="/sign-in">Sign in</Link>
    <Link className={styles.navCta} href="/sign-up">
      Get started <span aria-hidden="true">↗</span>
    </Link>
  </nav>
);
