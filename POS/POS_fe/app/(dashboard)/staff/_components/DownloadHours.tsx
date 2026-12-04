// DownloadHours (server): Staff page, Super Admins and roles ticked for
// staff hours. A date range (default today), the Branch picker (Super Admin
// only) and a link to /staff/export for those dates and that branch. It only sets the
// file's dates; the day strip below still picks which day the cards show.
import { Download } from "lucide-react";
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
};

export default function DownloadHours({ from, to, today, branch, branchOptions }: DownloadHoursProps) {
  const params = new URLSearchParams({ from, to, branch });
  return (
    <div className={styles.downloadBar}>
      {branchOptions && <BranchPicker value={branch} options={branchOptions} />}
      <DateRangePicker from={from} to={to} max={today} legend="Date range to download" />
      <a href={`/staff/export?${params}`} className={styles.download} download>
        <Download size={16} aria-hidden="true" />
        Download CSV
      </a>
    </div>
  );
}
