// PageTitle (server): plain heading, nothing interactive.
// The (i) icon shows `info` as a native browser tooltip when given.
import { Info } from "lucide-react";
import styles from "./header.module.css";

type PageTitleProps = {
  title: string;
  info?: string;
};

export default function PageTitle({ title, info }: PageTitleProps) {
  return (
    <div className={styles.titleRow}>
      <h1 className={styles.title}>{title}</h1>
      {info && (
        <span className={styles.info} title={info} aria-label={info}>
          <Info size={18} aria-hidden="true" />
        </span>
      )}
    </div>
  );
}
