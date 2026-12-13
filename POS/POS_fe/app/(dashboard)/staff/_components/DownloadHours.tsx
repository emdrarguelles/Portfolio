// DownloadHours (server): Staff page, Super Admins and roles ticked for
// staff hours. A date range (default this week so far), the Branch picker
// (Super Admin only) and a link to /staff/export for those dates and that
// branch. Once a range is picked, the day strip below shows those days, and
// "This week" goes back to the default.
import { Download } from "lucide-react";
import Link from "next/link";
import BranchPicker from "@/components/filters/BranchPicker";
import DateRangePicker from "@/components/filters/DateRangePicker";
import styles from "./staff.module.css";

type DownloadHoursProps = {
  from: string;
  to: string;
  today: string;
  /** The branch the file is for: an id, or "all" */
  branch: string;
  /** Super Admin: the picker's choices; null = no picker */
  branchOptions: { value: string; label: string }[] | null;
  /** A range was picked (not the default): show "This week" */
  picked: boolean;
};

export default function DownloadHours({ from, to, today, branch, branchOptions, picked }: DownloadHoursProps) {
  const params = new URLSearchParams({ from, to, branch });
  return (
    <div className={styles.downloadBar}>
      {branchOptions && <BranchPicker value={branch} options={branchOptions} />}
      <DateRangePicker from={from} to={to} max={today} legend="Date range to download" />
      {picked && (
        <Link href={branchOptions ? `/staff?${new URLSearchParams({ branch })}` : "/staff"} className={styles.thisWeek}>
          This week
        </Link>
      )}
      <a href={`/staff/export?${params}`} className={styles.download} download>
        <Download size={16} aria-hidden="true" />
        Download CSV
      </a>
    </div>
  );
}
