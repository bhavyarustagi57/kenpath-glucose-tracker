/** "12 Mar 2026, 21:15" in the browser's own timezone. */
export function formatDateTime(isoString) {
  return new Date(isoString).toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Short label for chart axes: "21:15" or "12 Mar" when the time is midnight. */
export function formatAxisTime(isoString) {
  const date = new Date(isoString);

  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * <input type="datetime-local"> wants "YYYY-MM-DDTHH:mm" in local time,
 * which is not the same string as an ISO 8601 UTC timestamp.
 */
export function toDatetimeLocalValue(isoString) {
  const date = new Date(isoString);
  const pad = (number) => String(number).padStart(2, '0');

  return [
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  ].join('T');
}

/** Converts the form value back to an ISO 8601 timestamp in UTC. */
export function fromDatetimeLocalValue(value) {
  return new Date(value).toISOString();
}

/** Classifies a reading against the target range for styling. */
export function rangeStatus(value) {
  if (value < 70) return 'low';
  if (value > 180) return 'high';
  return 'in-range';
}
