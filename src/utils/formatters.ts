const weekdayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
const dayFormatter = new Intl.DateTimeFormat('en-US', { day: 'numeric' });
const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'short' });
const timeFormatter = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

export function formatSlotRange(start: number, end: number): string {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const weekday = weekdayFormatter.format(startDate);
  const day = dayFormatter.format(startDate);
  const month = monthFormatter.format(startDate);
  const startTime = timeFormatter.format(startDate);
  const endTime = timeFormatter.format(endDate);
  return `${weekday}, ${day} ${month} · ${startTime} – ${endTime}`;
}

const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

export function formatDateTime(timestamp: number): string {
  return dateTimeFormatter.format(new Date(timestamp));
}

export function getLocalDayKey(timestamp: number): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatAgendaDayLabel(timestamp: number, now: number = Date.now()): string {
  const todayKey = getLocalDayKey(now);
  const tomorrowKey = getLocalDayKey(now + 24 * 60 * 60 * 1000);
  const targetKey = getLocalDayKey(timestamp);

  const dateObj = new Date(timestamp);
  const formatted = `${weekdayFormatter.format(dateObj)}, ${dayFormatter.format(dateObj)} ${monthFormatter.format(dateObj)}`;

  if (targetKey === todayKey) {
    return `Today · ${formatted}`;
  }
  if (targetKey === tomorrowKey) {
    return `Tomorrow · ${formatted}`;
  }
  return formatted;
}

export function formatTimeRange(start: number, end: number): string {
  return `${timeFormatter.format(new Date(start))} – ${timeFormatter.format(new Date(end))}`;
}


