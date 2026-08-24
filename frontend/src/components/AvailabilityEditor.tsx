import React, { useState } from "react";
import { AvailabilitySlot } from "../types";
import { Plus, Trash2, Clock, Check, AlertTriangle } from "lucide-react";

const DAYS = [
  { id: 1, name: "Monday" },
  { id: 2, name: "Tuesday" },
  { id: 3, name: "Wednesday" },
  { id: 4, name: "Thursday" },
  { id: 5, name: "Friday" },
  { id: 6, name: "Saturday" },
  { id: 7, name: "Sunday" },
];

interface AvailabilityEditorProps {
  initialSlots: AvailabilitySlot[];
  onSave: (slots: AvailabilitySlot[]) => Promise<void>;
  isLoading?: boolean;
}

export const AvailabilityEditor: React.FC<AvailabilityEditorProps> = ({
  initialSlots,
  onSave,
  isLoading = false,
}) => {
  const [slots, setSlots] = useState<AvailabilitySlot[]>(initialSlots);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const addSlot = (dayId: number) => {
    setSlots((prev) => [
      ...prev,
      { day_of_week: dayId, start_time: "09:00", end_time: "17:00", is_available: true },
    ]);
  };

  const removeSlot = (index: number) => {
    setSlots((prev) => prev.filter((_, i) => i !== index));
  };

  const updateSlot = (index: number, field: "start_time" | "end_time", value: string) => {
    setSlots((prev) =>
      prev.map((s, i) => (i === index ? { ...s, [field]: value } : s))
    );
  };

  const handleSave = async () => {
    setError(null);
    setSuccessMsg(null);

    // Validate slots
    for (const s of slots) {
      if (s.start_time >= s.end_time) {
        setError(`Start time (${s.start_time}) must be earlier than end time (${s.end_time}).`);
        return;
      }
    }

    try {
      await onSave(slots);
      setSuccessMsg("Weekly schedule updated successfully!");
    } catch (err: any) {
      setError(err.message || "Failed to save availability schedule.");
    }
  };

  return (
    <div style={{ backgroundColor: "#fff", padding: "24px", borderRadius: "var(--radius-lg)", border: "1px solid var(--color-border)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.25rem" }}>Weekly Practice Availability</h3>
          <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", margin: "4px 0 0" }}>
            Define the time windows clients can book sessions with you.
          </p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={handleSave} disabled={isLoading}>
          {isLoading ? "Saving..." : "Save Schedule"}
        </button>
      </div>

      {error && (
        <div style={{ padding: "12px", backgroundColor: "var(--color-error-bg)", color: "var(--color-error)", borderRadius: "var(--radius-md)", fontSize: "0.875rem", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
          <AlertTriangle size={16} /> {error}
        </div>
      )}

      {successMsg && (
        <div style={{ padding: "12px", backgroundColor: "var(--color-success-bg)", color: "var(--color-success)", borderRadius: "var(--radius-md)", fontSize: "0.875rem", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
          <Check size={16} /> {successMsg}
        </div>
      )}

      <div style={{ display: "grid", gap: "16px" }}>
        {DAYS.map((day) => {
          const daySlotsWithIndex = slots
            .map((s, idx) => ({ ...s, originalIndex: idx }))
            .filter((s) => s.day_of_week === day.id);

          return (
            <div
              key={day.id}
              style={{
                border: "1px solid var(--color-border-light)",
                borderRadius: "var(--radius-md)",
                padding: "16px",
                backgroundColor: daySlotsWithIndex.length > 0 ? "#fff" : "var(--color-bg-card-muted)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: daySlotsWithIndex.length > 0 ? "12px" : 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ width: "100px", fontWeight: 700, fontSize: "0.9375rem", color: "var(--color-primary)" }}>
                    {day.name}
                  </span>
                  <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>
                    {daySlotsWithIndex.length === 0 ? "Unavailable (Day off)" : `${daySlotsWithIndex.length} time slot(s)`}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => addSlot(day.id)}
                  style={{ padding: "4px 10px", fontSize: "0.75rem" }}
                >
                  <Plus size={13} /> Add Slot
                </button>
              </div>

              {daySlotsWithIndex.map((s) => (
                <div
                  key={s.originalIndex}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    marginTop: "8px",
                    background: "var(--color-bg-main)",
                    padding: "8px 12px",
                    borderRadius: "var(--radius-sm)",
                  }}
                >
                  <Clock size={14} color="var(--color-accent)" />
                  <input
                    type="time"
                    className="form-input"
                    style={{ width: "130px", padding: "6px 10px", margin: 0 }}
                    value={s.start_time}
                    onChange={(e) => updateSlot(s.originalIndex, "start_time", e.target.value)}
                  />
                  <span style={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}>to</span>
                  <input
                    type="time"
                    className="form-input"
                    style={{ width: "130px", padding: "6px 10px", margin: 0 }}
                    value={s.end_time}
                    onChange={(e) => updateSlot(s.originalIndex, "end_time", e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => removeSlot(s.originalIndex)}
                    style={{
                      background: "none",
                      border: "none",
                      color: "var(--color-error)",
                      cursor: "pointer",
                      marginLeft: "auto",
                      padding: "4px",
                    }}
                    title="Remove slot"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};
