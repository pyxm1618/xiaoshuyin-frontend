export function nextReviewAt(date: string, time: string, timezone: string) {
  if (!timezone || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return;
  const wallTime = `${date}T${time}`;
  const instant = new Date(wallTime);
  const due = instant.getTime();
  if (!Number.isFinite(due) || due <= Date.now()) return;
  const pad = (part: number) => String(part).padStart(2, '0');
  const display = (value: Date) => `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
  if (display(instant) !== wallTime) return;
  // A repeated wall time can map to a second instant after a timezone transition.
  const followingDay = new Date(due + 86_400_000);
  const repeatedMinutes = followingDay.getTimezoneOffset() - instant.getTimezoneOffset();
  if (repeatedMinutes > 0 && display(new Date(due + repeatedMinutes * 60_000)) === wallTime) return;
  return { dueAt: instant.toISOString(), timezone };
}

export function currentTimezone(): string {
  return typeof Intl === 'undefined' ? '' : Intl.DateTimeFormat().resolvedOptions().timeZone || '';
}
