"use client";
// SalesChart (client): Recharts draws in the browser, so this must be a
// Client Component. It only displays the points it is given; SalesByDate
// (server) fetches them.
//
//   Hourly          → line (area) chart: hours flow into each other.
//   Daily / Monthly → bar chart: one bar per day or month, each labelled.
//
// The slider under the chart is Recharts' <Brush>: drag its ends to zoom
// into part of the range.
//
// Bars: only the bar under the mouse reacts. It turns light blue and the
// tooltip shows that one day's (or month's) sales. Recharts' default grey
// band across the whole column is turned off.
import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Brush,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPeso, formatPesoShort } from "@/lib/format";
import type { SalesPoint, SalesView } from "@/lib/types";

// Chart colours are SVG attributes, which can't read CSS variables
// reliably, so the brand hex codes are repeated here (see globals.css).
const ROYAL = "#1a4ea1";
const SKY = "#69c8ef";
const GREY = "#7c7877";
const GRID = "rgba(124, 120, 119, 0.3)";

// Up to this many bars, every bar gets its label (e.g. all 31 days of a
// month). Beyond it the labels would overlap, so Recharts skips some and
// the slider is the way to zoom in and see each one.
const LABEL_EVERY_BAR_UP_TO = 31;

type SalesChartProps = {
  points: SalesPoint[];
  view: SalesView;
};

export default function SalesChart({ points, view }: SalesChartProps) {
  // Which bar the mouse is on (by position in `points`), or null
  const [hovered, setHovered] = useState<number | null>(null);
  const margin = { top: 10, right: 16, bottom: 0, left: 0 };

  // Shared by both chart types
  const grid = <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID} />;
  const yAxis = (
    <YAxis
      tickFormatter={(value: number) => formatPesoShort(value)}
      tick={{ fontSize: 12, fill: GREY }}
      tickLine={false}
      axisLine={false}
      width={64}
    />
  );
  const tooltip = <Tooltip formatter={(value) => [formatPeso(Number(value)), "Net sales"]} />;
  const brush = points.length > 1 && (
    <Brush dataKey="label" height={24} stroke={ROYAL} travellerWidth={10} />
  );

  if (view === "hourly") {
    return (
      <ResponsiveContainer width="100%" height={320}>
        <AreaChart data={points} margin={margin}>
          <defs>
            <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={SKY} stopOpacity={0.6} />
              <stop offset="100%" stopColor={SKY} stopOpacity={0.05} />
            </linearGradient>
          </defs>
          {grid}
          <XAxis
            dataKey="label"
            tick={{ fontSize: 12, fill: GREY }}
            tickLine={false}
            axisLine={{ stroke: GRID }}
            minTickGap={12}
          />
          {yAxis}
          {tooltip}
          <Area type="monotone" dataKey="sales" stroke={ROYAL} strokeWidth={2} fill="url(#salesFill)" />
          {brush}
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  const labelEveryBar = points.length <= LABEL_EVERY_BAR_UP_TO;
  // Many daily labels ("Dec 1", "Dec 2"…) only fit when tilted
  const tilt = view === "daily" && points.length > 10;

  return (
    <ResponsiveContainer width="100%" height={tilt ? 350 : 320}>
      <BarChart data={points} margin={margin}>
        {grid}
        <XAxis
          dataKey="label"
          tick={{ fontSize: 12, fill: GREY }}
          tickLine={false}
          axisLine={{ stroke: GRID }}
          interval={labelEveryBar ? 0 : "preserveStartEnd"}
          angle={tilt ? -45 : 0}
          textAnchor={tilt ? "end" : "middle"}
          height={tilt ? 56 : 30}
        />
        {yAxis}
        {/* shared={false}: the tooltip follows the bar itself, not the whole
            column; cursor={false}: no grey band behind the bar */}
        <Tooltip
          shared={false}
          cursor={false}
          formatter={(value) => [formatPeso(Number(value)), "Net sales"]}
        />
        <Bar
          dataKey="sales"
          fill={ROYAL}
          radius={[4, 4, 0, 0]}
          maxBarSize={48}
          onMouseEnter={(_, index) => setHovered(index)}
          onMouseLeave={() => setHovered(null)}
        >
          {points.map((point, index) => (
            <Cell
              key={point.label}
              fill={index === hovered ? SKY : ROYAL}
              cursor="pointer"
            />
          ))}
        </Bar>
        {brush}
      </BarChart>
    </ResponsiveContainer>
  );
}
