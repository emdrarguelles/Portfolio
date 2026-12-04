"use client";
// SidebarToggle (client): useState + onClick to collapse the sidebar.
// It writes the state onto <html data-sidebar="collapsed">, and the CSS in
// sidebar.module.css does the rest. The choice is not saved yet, so a full
// page reload opens the sidebar again.
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import styles from "./sidebar.module.css";

export default function SidebarToggle() {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    if (collapsed) {
      html.dataset.sidebar = "collapsed";
    } else {
      delete html.dataset.sidebar;
    }
  }, [collapsed]);

  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={() => setCollapsed((c) => !c)}
      aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      aria-expanded={!collapsed}
    >
      {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
    </button>
  );
}
