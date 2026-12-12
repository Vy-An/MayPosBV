const VIETNAM_TZ = 'Asia/Ho_Chi_Minh';

function getVietnamParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: VIETNAM_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      parts[part.type] = part.value;
    }
  }
  return parts;
}

export function getVietnamDateKey(date = new Date()) {
  const { year, month, day } = getVietnamParts(date);
  return `${year}-${month}-${day}`;
}

export function getVietnamYYMMDD(date = new Date()) {
  const { year, month, day } = getVietnamParts(date);
  return `${year.slice(-2)}${month}${day}`;
}

export function getVietnamYYMM(date = new Date()) {
  const { year, month } = getVietnamParts(date);
  return `${year.slice(-2)}${month}`;
}

export function getVietnamCurrentYear(date = new Date()) {
  const { year } = getVietnamParts(date);
  return Number(year);
}

function parseDateKeyUtcMs(dateKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || '').trim());
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/**
 * Returns (todayDateKey - scheduledDateKey) in whole calendar days.
 * Positive = late by N days; Negative = early by |N| days; 0 = exact scheduled day.
 */
export function diffDateKeysInDays(scheduledDateKey, todayDateKey) {
  const scheduledMs = parseDateKeyUtcMs(scheduledDateKey);
  const todayMs = parseDateKeyUtcMs(todayDateKey);
  if (scheduledMs === null || todayMs === null) return null;
  return Math.round((todayMs - scheduledMs) / 86400000);
}

export function addDaysToDateKey(dateKey, offsetDays) {
  const baseMs = parseDateKeyUtcMs(dateKey);
  if (baseMs === null) return dateKey;
  const target = new Date(baseMs + offsetDays * 86400000);
  const y = target.getUTCFullYear();
  const m = String(target.getUTCMonth() + 1).padStart(2, '0');
  const d = String(target.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
