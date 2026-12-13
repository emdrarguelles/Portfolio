// Settings layout (server): title, side nav, then the chosen section
// (side by side from 600px; phones: a top menu; decision 0045).
// Managers only (cashiers are sent to the Register); each section that
// reads or changes data checks again.
import PageTitle from "@/components/header/PageTitle";
import { requireAdmin } from "@/lib/auth";
import { isDemoEnv } from "@/lib/demo";
import SettingsNav from "./_components/SettingsNav";
import styles from "./_components/settings.module.css";

export default async function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();
  return (
    <>
      <PageTitle title="Settings" />
      <div className={styles.layout}>
        <SettingsNav demo={isDemoEnv(process.env)} />
        <div className={styles.content}>{children}</div>
      </div>
    </>
  );
}
