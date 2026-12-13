// All date keys are local calendar dates in Bangkok. UTC arithmetic avoids
// reinterpreting an ISO date according to the visitor's device time zone.
export function hoursOn(hours, date) {
  if (hours.closed_dates.includes(date)) return null;
  const special = hours.special_hours.find(s => s.date === date);
  if (special) return special;
  const day = new Date(date + 'T00:00:00Z').getUTCDay();
  return hours.weekly.find(s => s.day === day) ?? null;
}

export function statusAt(hours, instant) {
  const now = new Date(instant.getTime() + 7 * 3600000);
  const date = now.toISOString().slice(0, 10);
  const clock = now.toISOString().slice(11, 16);
  const slot = hoursOn(hours, date);
  if (slot && clock < slot.close) {
    return { label: clock < slot.open ? 'soon' : 'open', slot, date, day: null };
  }
  const label = slot ? 'shut' : 'closed';
  for (let i = 1; i <= 366; i++) {
    now.setUTCDate(now.getUTCDate() + 1);
    const next = now.toISOString().slice(0, 10);
    const open = hoursOn(hours, next);
    if (open) return { label, slot: open, date: next, day: now.getUTCDay() };
  }
  return { label: 'closed', slot: null, date, day: null };
}
