// LogoutButton: a <form> whose action is the signOutAction Server Action.
// It ends the session on the server, clears the cookie, and goes to /login.
// No browser JavaScript needed, so it's a Server Component.
import { LogOut } from "lucide-react";
import { signOutAction } from "@/app/(auth)/login/actions";
import styles from "./sidebar.module.css";

export default function LogoutButton() {
  return (
    <form action={signOutAction}>
      <button type="submit" className={styles.logout} title="Sign out">
        <LogOut size={20} aria-hidden="true" />
        <span className={styles.label}>Sign out</span>
      </button>
    </form>
  );
}
