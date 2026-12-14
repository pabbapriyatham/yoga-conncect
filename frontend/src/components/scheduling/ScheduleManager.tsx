import React, { useState } from "react";
import { Calendar as CalendarIcon, Sliders, ShieldBan, Trash2 } from "lucide-react";
import { InteractiveCalendar, BookingOverlay, BlockedDateOverlay } from "./InteractiveCalendar";
import { WeeklyAvailabilityEditor } from "./WeeklyAvailabilityEditor";
import { AvailabilitySlot } from "./SchedulePresets";

interface ScheduleManagerProps {
  instructorTimezone: string;
  initialSlots: AvailabilitySlot[];
  bookings?: BookingOverlay[];
  blockedDates?: BlockedDateOverlay[];
  onSaveAvailability: (slots: AvailabilitySlot[]) => Promise<void>;
  onAddBlockedDate: (date: string, reason?: string) => Promise<void>;
  onRemoveBlockedDate: (date: string) => Promise<void>;
  busy?: boolean;
}

export function ScheduleManager({
  instructorTimezone,
  initialSlots,
  bookings = [],
  blockedDates = [],
  onSaveAvailability,
  onAddBlockedDate,
  onRemoveBlockedDate,
  busy = false,
}: ScheduleManagerProps) {
  const [activeTab, setActiveTab] = useState<"calendar" | "editor">("calendar");
  const [blockDate, setBlockDate] = useState<string>("");
  const [blockReason, setBlockReason] = useState<string>("");
  const [blockedBusy, setBlockedBusy] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string>("");
  const [actionNotice, setActionNotice] = useState<string>("");

  const handleBlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockDate) return;
    setBlockedBusy(true);
    setActionError("");
    setActionNotice("");
    try {
      await onAddBlockedDate(blockDate, blockReason);
      setBlockDate("");
      setBlockReason("");
      setActionNotice(`Date ${blockDate} successfully blocked.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to block date");
    } finally {
      setBlockedBusy(false);
    }
  };

  const handleRemoveBlock = async (date: string) => {
    if (!window.confirm(`Unblock date ${date}?`)) return;
    setBlockedBusy(true);
    setActionError("");
    setActionNotice("");
    try {
      await onRemoveBlockedDate(date);
      setActionNotice(`Date ${date} unblocked.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to unblock date");
    } finally {
      setBlockedBusy(false);
    }
  };

  return (
    <div className="schedule-manager-container" data-testid="schedule-manager">
      {/* View Switcher Tabs */}
      <div className="sched-view-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "calendar"}
          className={`sched-tab-btn ${activeTab === "calendar" ? "active" : ""}`}
          onClick={() => setActiveTab("calendar")}
        >
          <CalendarIcon size={16} /> Interactive Calendar &amp; Overlays
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "editor"}
          className={`sched-tab-btn ${activeTab === "editor" ? "active" : ""}`}
          onClick={() => setActiveTab("editor")}
        >
          <Sliders size={16} /> Weekly Windows &amp; Presets
        </button>
      </div>

      {actionError && <div className="portal-message error" role="alert">{actionError}</div>}
      {actionNotice && <div className="portal-message notice" role="status">{actionNotice}</div>}

      {/* Tab Panels */}
      {activeTab === "calendar" ? (
        <InteractiveCalendar
          instructorTimezone={instructorTimezone}
          availabilitySlots={initialSlots}
          bookings={bookings}
          blockedDates={blockedDates}
        />
      ) : (
        <WeeklyAvailabilityEditor
          initialSlots={initialSlots}
          instructorTimezone={instructorTimezone}
          onSave={onSaveAvailability}
          busy={busy}
        />
      )}

      {/* Blocked Dates Section */}
      <section className="blocked-dates-section">
        <div className="panel-head">
          <h3>
            <ShieldBan size={18} /> Blocked Dates &amp; Holidays
          </h3>
          <span>Prevents students from booking any session on specific days</span>
        </div>

        <form className="blocked-add-form" onSubmit={handleBlockSubmit}>
          <label>
            Date to Block
            <input
              type="date"
              value={blockDate}
              onChange={(e) => setBlockDate(e.target.value)}
              required
              disabled={blockedBusy || busy}
            />
          </label>
          <label>
            Reason (Optional)
            <input
              type="text"
              maxLength={250}
              placeholder="e.g., Vacation, Mysore intensive"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              disabled={blockedBusy || busy}
            />
          </label>
          <button type="submit" className="outline-btn" disabled={blockedBusy || busy || !blockDate}>
            {blockedBusy ? "Blocking…" : "Block Date"}
          </button>
        </form>

        <div className="blocked-dates-chips">
          {blockedDates.length ? (
            blockedDates.map((bd) => (
              <div key={bd.date} className="blocked-chip">
                <span>
                  <strong>{bd.date}</strong> {bd.reason ? `· ${bd.reason}` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveBlock(bd.date)}
                  aria-label={`Unblock ${bd.date}`}
                  disabled={blockedBusy}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          ) : (
            <p className="no-blocked-note">No dates currently blocked.</p>
          )}
        </div>
      </section>
    </div>
  );
}
