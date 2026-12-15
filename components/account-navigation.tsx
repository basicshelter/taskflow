import styles from "@/app/home.module.scss";
import { AccountLinks } from "@/components/account-links";
import { SignOutButton } from "@/components/sign-out-button";

type AccountNavigationProps = {
  user: { name: string; email: string } | null;
};

export const AccountNavigation = ({ user }: AccountNavigationProps) => {
  if (!user) {
    return <AccountLinks />;
  }

  return (
    <div className={styles.account}>
      <span className={styles.accountName}>{user.name || user.email}</span>
      <SignOutButton />
    </div>
  );
};
