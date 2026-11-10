export class BookingInputError extends Error {}

// PostgreSQL DATE and TIME are timezone-free. Use UTC as their transport
// representation so the host timezone never shifts stored clock times.
export function parseClock(value: unknown): Date {
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return new Date(Date.UTC(1970, 0, 1, value.getUTCHours(), value.getUTCMinutes(), value.getUTCSeconds()));
  }
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value)) {
    throw new BookingInputError("Time must use HH:mm or HH:mm:ss with valid clock values");
  }
  const [hours, minutes, seconds = 0] = value.split(":").map(Number);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes, seconds));
}
export function parseBookingDate(value: unknown): Date {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new BookingInputError("Date must use YYYY-MM-DD");
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BookingInputError("Invalid calendar date");
  }
  return date;
}

export function validateBookingWindow(dateValue: unknown, startValue: unknown, endValue: unknown, now = new Date()) {
  const date = parseBookingDate(dateValue);
  const start = parseClock(startValue);
  const end = parseClock(endValue);
  const duration = (end.getTime() - start.getTime()) / 60000;
  if (!Number.isInteger(duration) || duration < 15 || duration > 480) {
    throw new BookingInputError("Session duration must be a whole number of minutes between 15 and 480");
  }
  if (date.getTime() < Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) {
    throw new BookingInputError("Cannot book sessions on past dates");
  }
  return { date, start, end, duration };
}

export function slotContains(slots: Array<{day_of_week: number; start_time: Date; end_time: Date; is_available?: boolean | null}>, date: Date, start: Date, end: Date) {
  const day = date.getUTCDay();
  return slots.some(slot => slot.is_available !== false && slot.day_of_week % 7 === day && parseClock(slot.start_time) <= start && parseClock(slot.end_time) >= end);
}

export function validateMinimumNotice(
  date: Date,
  start: Date,
  minimumNoticeHours = 0,
  now = new Date()
) {
  if (!minimumNoticeHours || minimumNoticeHours <= 0) return;
  const sessionUtcTime = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      start.getUTCHours(),
      start.getUTCMinutes(),
      start.getUTCSeconds()
    )
  ).getTime();
  const noticeTimeMs = now.getTime() + minimumNoticeHours * 3600000;
  if (sessionUtcTime < noticeTimeMs) {
    throw new BookingInputError(`Bookings require at least ${minimumNoticeHours} hours advance notice`);
  }
}
