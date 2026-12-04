// DownloadHours (server): Staff page, managers only. A date range (default
// today) and a link to /staff/export for those dates. It only sets the
// file's dates; the day strip below still picks which day the cards show.
import { Download } from "lucide-react";
import DateRangePicker from "@/components/filters/DateRangePicker";
import styles from "./staff.module.css";

type DownloadHoursProps = { from: string; to: string; today: string };

export default function DownloadHours({ from, to, today }: DownloadHoursProps) {
  const params = new URLSearchParams({ from, to });
  return (
    <div className={styles.downloadBar}>
      <DateRangePicker from={from} to={to} max={today} legend="Date range to download" />
      <a href={`/staff/export?${params}`} className={styles.download} download>
        <Download size={16} aria-hidden="true" />
        Download CSV
      </a>
    </div>
  );
}
