// Time Records: the strip of days (this week, or the picked dates).
import { ok } from "@/tests/helpers/story";
import { pickDayStrip, rangePicked, sundayOf, weekSoFar, STRIP_MAX_DAYS } from "@/lib/timeclock";

const T = "2026-12-13"; // a Sunday
ok("sundayOf: Sunday itself", sundayOf(T) === T);
ok("sundayOf: Saturday → its Sunday", sundayOf("2026-12-19") === "2026-12-13");
ok("sundayOf: across months", sundayOf("2026-12-02") === "2026-11-29");
ok("week so far", JSON.stringify(weekSoFar("2026-12-16")) === JSON.stringify({ from: "2026-12-13", to: "2026-12-16" }));
ok(
  "rangePicked only with ?from / ?to",
  !rangePicked(undefined, undefined) && rangePicked("2026-12-01", undefined) && !rangePicked("junk", ""),
);
let s = pickDayStrip(undefined, undefined, T, null);
ok(
  "default: this week Sun–Sat, today picked",
  s.days[0] === "2026-12-13" && s.days[6] === "2026-12-19" && s.days.length === 7 && s.day === T,
);
ok("default: › off, ‹ a week back", s.forward === null && s.back === "2026-12-06");
s = pickDayStrip(undefined, undefined, "2026-12-19", null);
ok("on a Saturday: same week, Saturday picked", s.days[0] === "2026-12-13" && s.day === "2026-12-19");
s = pickDayStrip(undefined, "2026-12-06", T, null);
ok(
  "‹: last week, its Saturday picked, › back to this week",
  s.days[0] === "2026-12-06" && s.day === "2026-12-12" && s.forward === "2026-12-13",
);
s = pickDayStrip("2026-12-08", "2026-12-06", T, null);
ok("a day in that week stays picked", s.day === "2026-12-08" && s.days[0] === "2026-12-06");
s = pickDayStrip("2026-11-30", "2026-12-06", T, null);
ok(
  "a picked day outside the week moves the strip to it (across months)",
  s.days[0] === "2026-11-29" && s.day === "2026-11-30",
);
s = pickDayStrip("2026-12-20", "2026-12-20", T, null);
ok("future day / week ignored", s.days[0] === "2026-12-13" && s.day === T);
s = pickDayStrip(undefined, undefined, T, { from: "2026-12-01", to: "2026-12-13" });
ok(
  "range: exactly those days, no arrows",
  s.days.length === 13 &&
    s.days[0] === "2026-12-01" &&
    s.days[12] === T &&
    s.back === null &&
    s.forward === null &&
    !s.cut,
);
ok("range: today picked when inside", s.day === T);
s = pickDayStrip("2026-12-05", undefined, T, { from: "2026-12-01", to: "2026-12-10" });
ok("range: a picked day inside stays", s.day === "2026-12-05");
s = pickDayStrip(undefined, undefined, T, { from: "2026-12-01", to: "2026-12-10" });
ok("range: today outside → its last day", s.day === "2026-12-10");
s = pickDayStrip(undefined, undefined, T, { from: "2026-10-01", to: "2026-12-13" });
ok(
  "range over 31: last 31 days, cut",
  s.days.length === STRIP_MAX_DAYS && s.days[30] === T && s.days[0] === "2026-11-13" && s.cut,
);
