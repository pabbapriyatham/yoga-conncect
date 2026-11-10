import { Temporal } from "@js-temporal/polyfill";

export type DstDisambiguation = "earlier" | "later";

export class SchedulingInputError extends Error {}

export function validateTimeZone(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new SchedulingInputError("timezone must be a valid IANA timezone identifier");
  }
  const timeZone = value.trim();
  if (timeZone !== "UTC" && !timeZone.includes("/")) {
    throw new SchedulingInputError("timezone must use an IANA identifier such as Europe/Paris");
  }
  try {
    Temporal.Now.instant().toZonedDateTimeISO(timeZone);
  } catch {
    throw new SchedulingInputError(`Invalid IANA timezone: ${timeZone}`);
  }
  return timeZone;
}

export function parseLocalDate(value: unknown): Temporal.PlainDate {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new SchedulingInputError("date must use YYYY-MM-DD");
  }
  try {
    const date = Temporal.PlainDate.from(value);
    if (date.toString() !== value) throw new Error("non-canonical");
    return date;
  } catch {
    throw new SchedulingInputError("Invalid calendar date");
  }
}

export function parseLocalTime(value: unknown): Temporal.PlainTime {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value)) {
    throw new SchedulingInputError("time must use HH:mm or HH:mm:ss");
  }
  try {
    return Temporal.PlainTime.from(value);
  } catch {
    throw new SchedulingInputError("Invalid local time");
  }
}

export function localDateTimeToUtc(
  dateValue: unknown,
  timeValue: unknown,
  timeZoneValue: unknown,
  disambiguationValue?: unknown,
) {
  const date = parseLocalDate(dateValue);
  const time = parseLocalTime(timeValue);
  const timeZone = validateTimeZone(timeZoneValue);
  if (disambiguationValue !== undefined && disambiguationValue !== "earlier" && disambiguationValue !== "later") {
    throw new SchedulingInputError("disambiguation must be earlier or later");
  }

  const local = date.toPlainDateTime(time);
  const earlier = local.toZonedDateTime(timeZone, { disambiguation: "earlier" });
  const later = local.toZonedDateTime(timeZone, { disambiguation: "later" });
  const differs = earlier.epochNanoseconds !== later.epochNanoseconds;
  const earlierMatches = earlier.toPlainDateTime().equals(local);
  const laterMatches = later.toPlainDateTime().equals(local);

  if (differs && !earlierMatches && !laterMatches) {
    throw new SchedulingInputError("Selected local time does not exist because of a daylight-saving transition");
  }
  const ambiguous = differs && earlierMatches && laterMatches;
  if (ambiguous && disambiguationValue === undefined) {
    throw new SchedulingInputError("Selected local time is ambiguous because of a daylight-saving transition; choose earlier or later");
  }

  const zoned = ambiguous && disambiguationValue === "later" ? later : earlier;
  return {
    instant: new Date(zoned.epochMilliseconds),
    localDate: date.toString(),
    localTime: time.toString({ smallestUnit: "second" }),
    timeZone,
    offset: zoned.offset,
    ambiguous,
    weekday: date.dayOfWeek % 7,
  };
}

export function addMinutes(instant: Date, minutes: number): Date {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 480) {
    throw new SchedulingInputError("duration must be a whole number of minutes between 1 and 480");
  }
  return new Date(instant.getTime() + minutes * 60_000);
}

export function formatInstantInTimeZone(instantValue: Date | string, timeZoneValue: unknown) {
  const timeZone = validateTimeZone(timeZoneValue);
  const instant = Temporal.Instant.from(instantValue instanceof Date ? instantValue.toISOString() : instantValue);
  const zoned = instant.toZonedDateTimeISO(timeZone);
  return {
    date: zoned.toPlainDate().toString(),
    time: zoned.toPlainTime().toString({ smallestUnit: "minute" }),
    offset: zoned.offset,
    timezone: timeZone,
  };
}

export function localDateStorageValue(dateValue: unknown): Date {
  const date = parseLocalDate(dateValue);
  return new Date(`${date.toString()}T00:00:00.000Z`);
}
