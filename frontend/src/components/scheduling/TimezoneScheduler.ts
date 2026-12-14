export interface TimezoneOption {
  value: string;
  label: string;
  offset: string;
}

export const COMMON_TIMEZONES: TimezoneOption[] = [
  { value: "Asia/Kolkata", label: "India Standard Time (IST - Asia/Kolkata)", offset: "+05:30" },
  { value: "UTC", label: "Coordinated Universal Time (UTC)", offset: "+00:00" },
  { value: "Europe/London", label: "London (GMT/BST - Europe/London)", offset: "+00:00/+01:00" },
  { value: "Europe/Paris", label: "Central European Time (CET/CEST - Europe/Paris)", offset: "+01:00/+02:00" },
  { value: "America/New_York", label: "Eastern Time (ET - America/New_York)", offset: "-05:00/-04:00" },
  { value: "America/Los_Angeles", label: "Pacific Time (PT - America/Los_Angeles)", offset: "-08:00/-07:00" },
  { value: "Asia/Dubai", label: "Gulf Standard Time (GST - Asia/Dubai)", offset: "+04:00" },
  { value: "Asia/Singapore", label: "Singapore Time (SGT - Asia/Singapore)", offset: "+08:00" },
  { value: "Asia/Tokyo", label: "Japan Standard Time (JST - Asia/Tokyo)", offset: "+09:00" },
  { value: "Australia/Sydney", label: "Sydney (AEST/AEDT - Australia/Sydney)", offset: "+10:00/+11:00" },
];

export function convertTimeToTimezone(
  timeStr: string, // "HH:MM"
  dayOfWeek: number, // 0 = Sun, 1 = Mon ...
  fromTimezone: string,
  toTimezone: string,
  referenceDate: Date = new Date()
): { time: string; dayOfWeek: number } {
  if (!timeStr || fromTimezone === toTimezone) {
    return { time: timeStr, dayOfWeek };
  }

  try {
    const [hours, minutes] = timeStr.split(":").map(Number);
    // Build a reference date anchored on the target day of week
    const d = new Date(referenceDate);
    const currentDay = d.getDay();
    const diff = dayOfWeek - currentDay;
    d.setDate(d.getDate() + diff);
    d.setHours(hours, minutes, 0, 0);

    // Format in target timezone
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: toTimezone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    const parts = formatter.formatToParts(d);
    const hourPart = parts.find((p) => p.type === "hour")?.value || "00";
    const minutePart = parts.find((p) => p.type === "minute")?.value || "00";
    const weekdayPart = parts.find((p) => p.type === "weekday")?.value || "Sun";

    const daysMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };

    return {
      time: `${hourPart.padStart(2, "0")}:${minutePart.padStart(2, "0")}`,
      dayOfWeek: daysMap[weekdayPart] ?? dayOfWeek,
    };
  } catch (error) {
    console.warn("Timezone conversion fallback:", error);
    return { time: timeStr, dayOfWeek };
  }
}

export function getTimezoneOffsetMinutes(timezone: string, date: Date = new Date()): number {
  try {
    const utcDate = new Date(date.toLocaleString("en-US", { timeZone: "UTC" }));
    const tzDate = new Date(date.toLocaleString("en-US", { timeZone: timezone }));
    return Math.round((tzDate.getTime() - utcDate.getTime()) / 60000);
  } catch {
    return 0;
  }
}
