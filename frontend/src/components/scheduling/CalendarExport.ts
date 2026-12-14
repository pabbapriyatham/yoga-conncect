export interface ExportableSession {
  id: string;
  title: string;
  startDate: string; // ISO string or "YYYY-MM-DD"
  startTime: string; // "HH:MM"
  endTime?: string;  // "HH:MM"
  mode?: string;
  instructorName?: string;
  clientName?: string;
  timezone?: string;
}

function formatIcsDateTime(dateStr: string, timeStr: string): string {
  const cleanDate = dateStr.slice(0, 10).replace(/-/g, "");
  const [h, m] = (timeStr || "09:00").slice(0, 5).split(":");
  return `${cleanDate}T${h}${m}00`;
}

export function generateIcsContent(sessions: ExportableSession[]): string {
  const now = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const events = sessions.map((s) => {
    const dtStart = formatIcsDateTime(s.startDate, s.startTime);
    // Default to 60 minutes if end time is missing
    const dtEnd = s.endTime
      ? formatIcsDateTime(s.startDate, s.endTime)
      : formatIcsDateTime(s.startDate, addMinutes(s.startTime, 60));

    const safeTitle = (s.title || "Yogasphere Session").replace(/,/g, "\\,").replace(/;/g, "\\;");
    const safeMode = (s.mode || "Online via Yogasphere").replace(/,/g, "\\,");
    const description = `Yoga session confirmed on Yogasphere.\\nMode: ${safeMode}\\nSession ID: ${s.id}`;

    return [
      "BEGIN:VEVENT",
      `UID:${s.id}@yogasphere.com`,
      `DTSTAMP:${now}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${safeTitle}`,
      `DESCRIPTION:${description}`,
      `LOCATION:${safeMode}`,
      "STATUS:CONFIRMED",
      "END:VEVENT",
    ].join("\r\n");
  });

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Yogasphere//Interactive Scheduler//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...events,
    "END:VCALENDAR",
  ].join("\r\n");
}

function addMinutes(timeStr: string, mins: number): string {
  const [h, m] = timeStr.split(":").map(Number);
  const total = h * 60 + m + mins;
  const newH = String(Math.floor(total / 60) % 24).padStart(2, "0");
  const newM = String(total % 60).padStart(2, "0");
  return `${newH}:${newM}`;
}

export function downloadIcsFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename.endsWith(".ics") ? filename : `${filename}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function generateGoogleCalendarUrl(session: ExportableSession): string {
  const dtStart = formatIcsDateTime(session.startDate, session.startTime);
  const dtEnd = session.endTime
    ? formatIcsDateTime(session.startDate, session.endTime)
    : formatIcsDateTime(session.startDate, addMinutes(session.startTime, 60));

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: session.title || "Yogasphere Yoga Session",
    dates: `${dtStart}/${dtEnd}`,
    details: `Confirmed session on Yogasphere. Mode: ${session.mode || "Online"}. Session ID: ${session.id}`,
    location: session.mode === "ONLINE" ? "Online Practice" : "In-Person Studio",
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
