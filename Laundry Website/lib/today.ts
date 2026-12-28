/** Today's date in Cebu, as "2027-01-31". The Philippines is always 8 hours ahead of UTC, all year. */
export function todayInCebu(): string {
  const hoursAhead = 8;
  return new Date(Date.now() + hoursAhead * 60 * 60 * 1000).toISOString().slice(0, 10);
}
