import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, AlertCircle, ShieldAlert, CheckCircle2, Download } from "lucide-react";
import { AvailabilitySlot } from "./SchedulePresets";
import { downloadIcsFile, generateIcsContent, ExportableSession } from "./CalendarExport";
import { COMMON_TIMEZONES, convertTimeToTimezone } from "./TimezoneScheduler";

export interface BookingOverlay {
  id: string;
  session_title?: string;
  session_date: string;
  start_time: string;
  end_time?: string;
  session_status: string;
  payment_status?: string;
  clients?: { users?: { full_name?: string } };
}

export interface BlockedDateOverlay {
  date: string; // "YYYY-MM-DD"
  reason?: string;
}

interface InteractiveCalendarProps {
  instructorTimezone: string;
  availabilitySlots: AvailabilitySlot[];
  bookings?: BookingOverlay[];
  blockedDates?: BlockedDateOverlay[];
  onAddSlot?: (dayOfWeek: number, startTime: string, endTime: string) => void;
  onSelectBooking?: (booking: BookingOverlay) => void;
  loading?: boolean;
  error?: string;
}

const DAYS_HEADER = [
  { index: 1, label: "Monday", short: "Mon" },
  { index: 2, label: "Tuesday", short: "Tue" },
  { index: 3, label: "Wednesday", short: "Wed" },
  { index: 4, label: "Thursday", short: "Thu" },
  { index: 5, label: "Friday", short: "Fri" },
  { index: 6, label: "Saturday", short: "Sat" },
  { index: 0, label: "Sunday", short: "Sun" },
];

export function InteractiveCalendar({
  instructorTimezone,
  availabilitySlots,
  bookings = [],
  blockedDates = [],
  onAddSlot,
  onSelectBooking,
  loading = false,
  error = "",
}: InteractiveCalendarProps) {
  const [currentWeekOffset, setCurrentWeekOffset] = useState(0); // 0 = this week
  const [gridInterval, setGridInterval] = useState<30 | 60>(60);
  const [previewTimezone, setPreviewTimezone] = useState(instructorTimezone || "Asia/Kolkata");
  const [selectedCell, setSelectedCell] = useState<{ day: number; time: string } | null>(null);

  // Calculate dates for current week view (Monday to Sunday)
  const weekDates = useMemo(() => {
    const today = new Date();
    const currentDay = today.getDay(); // 0 is Sun, 1 is Mon
    const distanceToMonday = (currentDay + 6) % 7;
    const monday = new Date(today);
    monday.setDate(today.getDate() - distanceToMonday + currentWeekOffset * 7);

    return DAYS_HEADER.map((d, i) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + i);
      const iso = date.toISOString().slice(0, 10);
      const isToday = new Date().toISOString().slice(0, 10) === iso;
      return {
        ...d,
        date,
        isoString: iso,
        isToday,
        formattedDate: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      };
    });
  }, [currentWeekOffset]);

  // Hours: 06:00 to 22:00
  const timeSlots = useMemo(() => {
    const slots: string[] = [];
    for (let h = 6; h <= 21; h++) {
      const hh = String(h).padStart(2, "0");
      slots.push(`${hh}:00`);
      if (gridInterval === 30) {
        slots.push(`${hh}:30`);
      }
    }
    slots.push("22:00");
    return slots;
  }, [gridInterval]);

  // Map slots converted to preview timezone
  const convertedAvailability = useMemo(() => {
    return availabilitySlots.map((slot) => {
      const start = convertTimeToTimezone(slot.start_time, slot.day_of_week, instructorTimezone, previewTimezone);
      const end = convertTimeToTimezone(slot.end_time, slot.day_of_week, instructorTimezone, previewTimezone);
      return {
        ...slot,
        convertedDay: start.dayOfWeek,
        convertedStart: start.time,
        convertedEnd: end.time,
      };
    });
  }, [availabilitySlots, instructorTimezone, previewTimezone]);

  // Quick conflict detection: Find bookings falling outside availability
  const conflictWarnings = useMemo(() => {
    const warnings: string[] = [];
    bookings.forEach((b) => {
      if (b.session_status === "CANCELLED") return;
      const bDate = b.session_date.slice(0, 10);
      const isBlocked = blockedDates.some((bd) => bd.date === bDate);
      if (isBlocked) {
        warnings.push(`Session "${b.session_title || "Booking"}" on ${bDate} collides with a blocked date.`);
      }
    });
    return warnings;
  }, [bookings, blockedDates]);

  // Export current week's bookings to ICS
  const handleExportIcs = () => {
    const exportable: ExportableSession[] = bookings.map((b) => ({
      id: b.id,
      title: b.session_title || "Yogasphere Session",
      startDate: b.session_date.slice(0, 10),
      startTime: b.start_time.slice(0, 5),
      endTime: b.end_time?.slice(0, 5),
      instructorName: "Yoga Instructor",
      timezone: instructorTimezone,
    }));
    const icsContent = generateIcsContent(exportable);
    downloadIcsFile(`yogasphere-schedule-week-${weekDates[0].isoString}.ics`, icsContent);
  };

  return (
    <div className="interactive-calendar-card" data-testid="interactive-calendar">
      {/* Calendar Header Controls */}
      <div className="cal-header-bar">
        <div className="cal-nav-group">
          <button
            type="button"
            className="cal-icon-btn"
            onClick={() => setCurrentWeekOffset((prev) => prev - 1)}
            aria-label="Previous week"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="cal-today-btn"
            onClick={() => setCurrentWeekOffset(0)}
          >
            This Week
          </button>
          <button
            type="button"
            className="cal-icon-btn"
            onClick={() => setCurrentWeekOffset((prev) => prev + 1)}
            aria-label="Next week"
          >
            <ChevronRight size={18} />
          </button>
          <span className="cal-week-range">
            {weekDates[0].formattedDate} – {weekDates[6].formattedDate}, {weekDates[0].date.getFullYear()}
          </span>
        </div>

        <div className="cal-tools-group">
          {/* Interval Toggle */}
          <div className="cal-interval-toggle" role="group" aria-label="Grid interval">
            <button
              type="button"
              className={gridInterval === 60 ? "active" : ""}
              onClick={() => setGridInterval(60)}
            >
              60m
            </button>
            <button
              type="button"
              className={gridInterval === 30 ? "active" : ""}
              onClick={() => setGridInterval(30)}
            >
              30m
            </button>
          </div>

          {/* Timezone Switcher */}
          <div className="cal-tz-select-wrap">
            <Clock size={14} />
            <select
              aria-label="Calendar preview timezone"
              value={previewTimezone}
              onChange={(e) => setPreviewTimezone(e.target.value)}
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.value} ({tz.offset})
                </option>
              ))}
            </select>
          </div>

          {/* Export Button */}
          <button
            type="button"
            className="cal-export-btn"
            onClick={handleExportIcs}
            title="Export confirmed bookings to Apple, Google or Outlook calendar"
          >
            <Download size={15} /> Export iCal
          </button>
        </div>
      </div>

      {/* Conflict / Warning Notice */}
      {conflictWarnings.length > 0 && (
        <div className="cal-conflict-banner" role="alert">
          <AlertCircle size={16} />
          <div>
            <strong>Scheduling Conflict Detected:</strong>
            <ul>
              {conflictWarnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {error && (
        <div className="cal-error-banner" role="alert">
          <ShieldAlert size={16} /> {error}
        </div>
      )}

      {/* Interactive Time Grid */}
      <div className="cal-grid-scroller">
        <div className="cal-timegrid">
          {/* Header Row */}
          <div className="cal-time-col-header">
            <span>Time</span>
          </div>
          {weekDates.map((day) => {
            const isBlocked = blockedDates.some((b) => b.date === day.isoString);
            return (
              <div
                key={day.isoString}
                className={`cal-day-header ${day.isToday ? "is-today" : ""} ${isBlocked ? "is-blocked" : ""}`}
              >
                <span className="cal-day-name">{day.short}</span>
                <span className="cal-day-num">{day.date.getDate()}</span>
                {day.isToday && <span className="today-badge">Today</span>}
                {isBlocked && <span className="blocked-badge">Blocked</span>}
              </div>
            );
          })}

          {/* Grid Rows */}
          {timeSlots.map((time) => (
            <React.Fragment key={time}>
              <div className="cal-time-label">
                <span>{time}</span>
              </div>
              {weekDates.map((day) => {
                const dayOfWeek = day.index;
                const isBlocked = blockedDates.some((b) => b.date === day.isoString);

                // Find active availability slots for this day/time
                const slot = convertedAvailability.find((s) => {
                  return (
                    s.convertedDay === dayOfWeek &&
                    s.is_available !== false &&
                    time >= s.convertedStart &&
                    time < s.convertedEnd
                  );
                });

                // Find active bookings on this exact day/time
                const booking = bookings.find((b) => {
                  if (b.session_date.slice(0, 10) !== day.isoString) return false;
                  if (b.session_status === "CANCELLED") return false;
                  const bStart = b.start_time.slice(0, 5);
                  const bEnd = b.end_time?.slice(0, 5) || "23:59";
                  return time >= bStart && time < bEnd;
                });

                const isSelected = selectedCell?.day === dayOfWeek && selectedCell?.time === time;

                return (
                  <div
                    key={`${day.isoString}-${time}`}
                    className={`cal-cell ${slot ? "has-availability" : ""} ${booking ? "has-booking" : ""} ${
                      isBlocked ? "day-blocked" : ""
                    } ${isSelected ? "cell-selected" : ""}`}
                    onClick={() => {
                      if (booking) {
                        onSelectBooking?.(booking);
                      } else if (!isBlocked && onAddSlot) {
                        setSelectedCell({ day: dayOfWeek, time });
                      }
                    }}
                    tabIndex={0}
                    role="gridcell"
                    aria-label={`${day.label} ${time}${slot ? " (Available)" : ""}${
                      booking ? ` (Booked: ${booking.session_title || "Session"})` : ""
                    }${isBlocked ? " (Blocked date)" : ""}`}
                  >
                    {booking && (
                      <div className={`cal-booking-chip status-${booking.session_status.toLowerCase()}`}>
                        <b>{booking.session_title || "Session"}</b>
                        <small>{booking.clients?.users?.full_name || "Client"}</small>
                      </div>
                    )}
                    {slot && !booking && !isBlocked && (
                      <div className="cal-avail-indicator">
                        <CheckCircle2 size={12} />
                        <span>Open</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Legend & Summary Footer */}
      <div className="cal-footer-legend">
        <div className="legend-item">
          <span className="legend-swatch swatch-available" /> Available Window
        </div>
        <div className="legend-item">
          <span className="legend-swatch swatch-confirmed" /> Confirmed Booking
        </div>
        <div className="legend-item">
          <span className="legend-swatch swatch-pending" /> Pending Booking
        </div>
        <div className="legend-item">
          <span className="legend-swatch swatch-blocked" /> Blocked Date
        </div>
        <div className="legend-tz-note">
          Displaying in: <b>{previewTimezone}</b>
          {previewTimezone !== instructorTimezone && (
            <span className="tz-diff-alert"> (Converted from instructor local: {instructorTimezone})</span>
          )}
        </div>
      </div>
    </div>
  );
}
