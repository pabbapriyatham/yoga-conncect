import React, { useState } from "react";
import { Plus, Trash2, Clock, AlertTriangle, Sparkles, Check, RotateCcw } from "lucide-react";
import { AvailabilitySlot, SCHEDULE_PRESETS, SchedulePreset } from "./SchedulePresets";

interface WeeklyAvailabilityEditorProps {
  initialSlots: AvailabilitySlot[];
  instructorTimezone: string;
  onSave: (slots: AvailabilitySlot[]) => Promise<void>;
  busy?: boolean;
}

const DAYS = [
  { index: 1, name: "Monday" },
  { index: 2, name: "Tuesday" },
  { index: 3, name: "Wednesday" },
  { index: 4, name: "Thursday" },
  { index: 5, name: "Friday" },
  { index: 6, name: "Saturday" },
  { index: 0, name: "Sunday" },
];

export function WeeklyAvailabilityEditor({
  initialSlots,
  instructorTimezone,
  onSave,
  busy = false,
}: WeeklyAvailabilityEditorProps) {
  const [slots, setSlots] = useState<AvailabilitySlot[]>(() =>
    initialSlots.map((s, idx) => ({ ...s, id: s.id || `slot-${idx}` }))
  );
  const [newDay, setNewDay] = useState<number>(1);
  const [newStart, setNewStart] = useState<string>("08:00");
  const [newEnd, setNewEnd] = useState<string>("11:00");
  const [validationError, setValidationError] = useState<string>("");
  const [confirmPreset, setConfirmPreset] = useState<SchedulePreset | null>(null);

  // Validate time range: start must be before end
  const isValidRange = (start: string, end: string): boolean => {
    return start < end;
  };

  // Check overlap for a given day
  const hasOverlap = (day: number, start: string, end: string, excludeId?: string): boolean => {
    return slots.some((s) => {
      if (s.id === excludeId) return false;
      if (s.day_of_week !== day) return false;
      // Overlap condition: start < s.end_time && end > s.start_time
      return start < s.end_time && end > s.start_time;
    });
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError("");

    if (!isValidRange(newStart, newEnd)) {
      setValidationError("Start time must be strictly earlier than end time.");
      return;
    }

    if (hasOverlap(newDay, newStart, newEnd)) {
      const dayName = DAYS.find((d) => d.index === newDay)?.name || "selected day";
      setValidationError(`Collision warning: A window overlapping ${newStart}–${newEnd} already exists on ${dayName}.`);
      return;
    }

    const newSlot: AvailabilitySlot = {
      id: `slot-${Date.now()}`,
      day_of_week: newDay,
      start_time: newStart,
      end_time: newEnd,
      is_available: true,
    };

    // Keep sorted by day of week, then start time
    setSlots((prev) =>
      [...prev, newSlot].sort((a, b) => {
        if (a.day_of_week !== b.day_of_week) return a.day_of_week - b.day_of_week;
        return a.start_time.localeCompare(b.start_time);
      })
    );
  };

  const handleRemoveSlot = (slotId?: string) => {
    if (!slotId) return;
    setSlots((prev) => prev.filter((s) => s.id !== slotId));
  };

  const handleTimeChange = (slotId: string | undefined, field: "start_time" | "end_time", value: string) => {
    if (!slotId) return;
    setValidationError("");

    setSlots((prev) =>
      prev.map((s) => {
        if (s.id !== slotId) return s;
        const updated = { ...s, [field]: value };
        if (!isValidRange(updated.start_time, updated.end_time)) {
          setValidationError(`Slot on ${DAYS.find((d) => d.index === s.day_of_week)?.name}: Start time must precede end time.`);
        }
        return updated;
      })
    );
  };

  const handleApplyPreset = (preset: SchedulePreset) => {
    // Generate new unique IDs
    const presetSlots = preset.slots.map((s, i) => ({
      ...s,
      id: `preset-${preset.id}-${Date.now()}-${i}`,
    }));
    setSlots(presetSlots);
    setConfirmPreset(null);
    setValidationError("");
  };

  const handleSave = async () => {
    // Final pre-flight validation
    for (const s of slots) {
      if (!isValidRange(s.start_time, s.end_time)) {
        setValidationError(`Invalid range detected on ${DAYS.find((d) => d.index === s.day_of_week)?.name}: ${s.start_time} to ${s.end_time}.`);
        return;
      }
      if (hasOverlap(s.day_of_week, s.start_time, s.end_time, s.id)) {
        setValidationError(`Duplicate/overlapping slot detected on ${DAYS.find((d) => d.index === s.day_of_week)?.name}.`);
        return;
      }
    }

    setValidationError("");
    await onSave(slots);
  };

  return (
    <div className="avail-editor-card" data-testid="availability-editor">
      <div className="avail-editor-header">
        <div>
          <h3>Weekly Availability Windows</h3>
          <p className="avail-tz-indicator">
            <Clock size={14} /> Schedule anchored to: <strong>{instructorTimezone || "Set timezone in profile"}</strong>
          </p>
        </div>

        {/* Schedule Presets Drawer */}
        <div className="avail-presets-bar">
          <span className="presets-label">
            <Sparkles size={14} /> Quick Presets:
          </span>
          {SCHEDULE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className="preset-pill-btn"
              onClick={() => setConfirmPreset(p)}
              disabled={busy}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Preset Overwrite Confirmation Dialog */}
      {confirmPreset && (
        <div className="preset-confirm-alert" role="alert">
          <AlertTriangle size={18} />
          <div>
            <strong>Apply preset: &quot;{confirmPreset.name}&quot;?</strong>
            <p>{confirmPreset.description}. This will replace your currently drafted weekly windows.</p>
          </div>
          <div className="preset-confirm-actions">
            <button
              type="button"
              className="dark-btn sm"
              onClick={() => handleApplyPreset(confirmPreset)}
            >
              Apply Preset
            </button>
            <button
              type="button"
              className="outline-btn sm"
              onClick={() => setConfirmPreset(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {validationError && (
        <div className="avail-validation-error" role="alert">
          <AlertTriangle size={16} /> {validationError}
        </div>
      )}

      {/* Existing Slots Grouped by Day */}
      <div className="avail-slots-list">
        {DAYS.map((day) => {
          const daySlots = slots.filter((s) => s.day_of_week === day.index);
          return (
            <div key={day.index} className="avail-day-group">
              <div className="avail-day-label">
                <b>{day.name}</b>
                <span>{daySlots.length ? `${daySlots.length} window(s)` : "Unavailable"}</span>
              </div>

              <div className="avail-day-slots">
                {daySlots.length ? (
                  daySlots.map((slot) => (
                    <div key={slot.id} className="avail-slot-row">
                      <input
                        type="time"
                        aria-label={`${day.name} start time`}
                        value={slot.start_time}
                        onChange={(e) => handleTimeChange(slot.id, "start_time", e.target.value)}
                        disabled={busy}
                      />
                      <span>to</span>
                      <input
                        type="time"
                        aria-label={`${day.name} end time`}
                        value={slot.end_time}
                        onChange={(e) => handleTimeChange(slot.id, "end_time", e.target.value)}
                        disabled={busy}
                      />
                      <button
                        type="button"
                        className="slot-delete-btn"
                        onClick={() => handleRemoveSlot(slot.id)}
                        aria-label={`Remove slot on ${day.name}`}
                        disabled={busy}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="avail-no-slots">No active windows</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add New Slot Form */}
      <form className="avail-add-form" onSubmit={handleAddSlot}>
        <h4>Add Practice Window</h4>
        <div className="avail-add-inputs">
          <select
            value={newDay}
            onChange={(e) => setNewDay(Number(e.target.value))}
            aria-label="Select day of week"
          >
            {DAYS.map((d) => (
              <option key={d.index} value={d.index}>
                {d.name}
              </option>
            ))}
          </select>
          <input
            type="time"
            value={newStart}
            onChange={(e) => setNewStart(e.target.value)}
            aria-label="New start time"
            required
          />
          <span>to</span>
          <input
            type="time"
            value={newEnd}
            onChange={(e) => setNewEnd(e.target.value)}
            aria-label="New end time"
            required
          />
          <button type="submit" className="outline-btn" disabled={busy}>
            <Plus size={16} /> Add Window
          </button>
        </div>
      </form>

      {/* Save Button */}
      <div className="avail-save-bar">
        <button
          type="button"
          className="dark-btn"
          onClick={handleSave}
          disabled={busy || !instructorTimezone}
        >
          {busy ? "Saving Schedule…" : "Save Weekly Schedule"}
        </button>
        <span className="avail-save-note">
          Published schedule is enforced by Yogasphere’s booking and conflict engine.
        </span>
      </div>
    </div>
  );
}
