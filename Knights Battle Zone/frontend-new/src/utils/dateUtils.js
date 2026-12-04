/**
 * Formats a Date or datetime string into an ISO-8601 local datetime string
 * (`YYYY-MM-DDTHH:mm:ss`) compatible with Java `LocalDateTime` deserializers.
 */
export function toLocalDateTimeIso(value, fallbackOffsetMs = 0) {
  const date = value ? new Date(value) : new Date(Date.now() + fallbackOffsetMs);
  const safeDate = Number.isNaN(date.getTime())
    ? new Date(Date.now() + fallbackOffsetMs)
    : date;
  const pad = (n) => String(n).padStart(2, "0");
  return (
    `${safeDate.getFullYear()}-${pad(safeDate.getMonth() + 1)}-${pad(safeDate.getDate())}` +
    `T${pad(safeDate.getHours())}:${pad(safeDate.getMinutes())}:${pad(safeDate.getSeconds())}`
  );
}

/**
 * Formats a Date or backend LocalDateTime string into `YYYY-MM-DDTHH:mm`
 * for HTML `<input type="datetime-local">` values.
 */
export function toDateTimeLocalInput(value, fallbackOffsetMs = 0) {
  return toLocalDateTimeIso(value, fallbackOffsetMs).slice(0, 16);
}
