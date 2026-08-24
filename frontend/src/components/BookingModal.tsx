import React, { useState, useEffect } from "react";
import { InstructorProfile, AvailabilitySlot } from "../types";
import { bookingsApi } from "../api";
import { X, Calendar, Clock, Sparkles, CheckCircle2, AlertTriangle, Shield } from "lucide-react";
import { useAuth } from "../hooks/useAuth";

interface BookingModalProps {
  instructor: InstructorProfile | null;
  onClose: () => void;
  onSuccess: (bookingId: string) => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({ instructor, onClose, onSuccess }) => {
  const { isAuthenticated, role } = useAuth();
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [startTime, setStartTime] = useState<string>("09:00");
  const [endTime, setEndTime] = useState<string>("10:00");
  const [sessionMode, setSessionMode] = useState<"ONLINE" | "OFFLINE" | "HYBRID">("ONLINE");
  const [selectedServiceId, setSelectedServiceId] = useState<number | undefined>(undefined);
  const [notes, setNotes] = useState<string>("");
  const [isTrial, setIsTrial] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Set default minimum date (tomorrow)
  useEffect(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    setSelectedDate(d.toISOString().slice(0, 10));
  }, []);

  if (!instructor) return null;

  // Calculate estimated price for client preview (authoritative calculation done on server)
  const hourlyRate = Number(instructor.hourly_rate || 1000);
  const startHour = parseInt(startTime.split(":")[0] || "9", 10);
  const startMin = parseInt(startTime.split(":")[1] || "0", 10);
  const endHour = parseInt(endTime.split(":")[0] || "10", 10);
  const endMin = parseInt(endTime.split(":")[1] || "0", 10);
  const durationMinutes = Math.max(15, (endHour * 60 + endMin) - (startHour * 60 + startMin));

  let estimatedFee = Math.round((hourlyRate / 60) * durationMinutes);
  if (isTrial) {
    if (instructor.offers_free_trial) estimatedFee = 0;
    else if (instructor.trial_session_price !== null && instructor.trial_session_price !== undefined) {
      estimatedFee = Number(instructor.trial_session_price);
    }
  }

  // Get matching availability slots for selected date's day of week
  let dayOfWeek = 1;
  if (selectedDate) {
    dayOfWeek = new Date(selectedDate).getDay(); // 0 is Sun, 1 is Mon...
  }
  const daySlots = (instructor.availability || []).filter(
    (s) => s.day_of_week === dayOfWeek || (dayOfWeek === 0 && s.day_of_week === 7)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isAuthenticated) {
      setErrorMsg("Please sign in to book a yoga session.");
      return;
    }

    if (role !== "CLIENT") {
      setErrorMsg("Only Client accounts can book instructor sessions.");
      return;
    }

    if (!selectedDate) {
      setErrorMsg("Please select a session date.");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await bookingsApi.createBooking({
        instructor_id: instructor.id,
        service_id: selectedServiceId,
        session_date: selectedDate,
        start_time: startTime,
        end_time: endTime,
        session_mode: sessionMode,
        notes: notes.trim() || undefined,
        is_trial: isTrial,
      });

      const booking = res.data || (res as any);
      onSuccess(booking.id);
    } catch (err: any) {
      if (err.status === 409 || err.message?.includes("slot")) {
        setErrorMsg("Selected time slot is no longer available. Please select another slot.");
      } else {
        setErrorMsg(err.message || "Failed to create booking request. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "540px" }}>
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "10px",
                backgroundColor: "var(--color-bg-alt)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--color-accent)",
              }}
            >
              <Sparkles size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: "1.25rem", margin: 0 }}>Request Yoga Session</h3>
              <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", margin: 0 }}>
                With {instructor.user?.full_name || "Instructor"}
              </p>
            </div>
          </div>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {errorMsg && (
          <div
            style={{
              padding: "12px 16px",
              backgroundColor: "var(--color-error-bg)",
              border: "1px solid var(--color-error)",
              borderRadius: "var(--radius-md)",
              color: "var(--color-error)",
              fontSize: "0.875rem",
              marginBottom: "16px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <AlertTriangle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Trial Toggle if available */}
          {(instructor.offers_free_trial || instructor.trial_session_price !== null) && (
            <div
              style={{
                padding: "12px 16px",
                background: isTrial ? "var(--color-accent-light)" : "var(--color-bg-card-muted)",
                border: "1px solid",
                borderColor: isTrial ? "var(--color-accent)" : "var(--color-border)",
                borderRadius: "var(--radius-md)",
                marginBottom: "18px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                cursor: "pointer",
              }}
              onClick={() => setIsTrial(!isTrial)}
            >
              <div>
                <span style={{ fontSize: "0.875rem", fontWeight: 700, color: "var(--color-primary)" }}>
                  Book as Trial Session
                </span>
                <p style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", margin: "2px 0 0" }}>
                  {instructor.offers_free_trial ? "Instructor offers a complimentary free trial" : `Special trial price: ₹${instructor.trial_session_price}`}
                </p>
              </div>
              <input
                type="checkbox"
                checked={isTrial}
                onChange={() => setIsTrial(!isTrial)}
                style={{ width: "18px", height: "18px", accentColor: "var(--color-accent)", cursor: "pointer" }}
              />
            </div>
          )}

          {/* Date Picker */}
          <div className="form-group">
            <label className="form-label">Select Date</label>
            <input
              type="date"
              className="form-input"
              value={selectedDate}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setSelectedDate(e.target.value)}
              required
            />
          </div>

          {/* Availability Hints for Selected Day */}
          {daySlots.length > 0 && (
            <div style={{ marginBottom: "14px", fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
              <span style={{ fontWeight: 600, color: "var(--color-primary)" }}>Teacher's Working Hours on this day: </span>
              {daySlots.map((s, idx) => (
                <span key={idx} className="badge badge-neutral" style={{ marginRight: "4px" }}>
                  {s.start_time} – {s.end_time}
                </span>
              ))}
            </div>
          )}

          {/* Time Slot Selection */}
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Start Time</label>
              <input
                type="time"
                className="form-input"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">End Time</label>
              <input
                type="time"
                className="form-input"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Session Mode */}
          <div className="form-group">
            <label className="form-label">Practice Mode</label>
            <select
              className="form-select"
              value={sessionMode}
              onChange={(e) => setSessionMode(e.target.value as any)}
            >
              <option value="ONLINE">Online (Live Video Call)</option>
              <option value="OFFLINE">Offline (In-Person / Studio)</option>
              <option value="HYBRID">Hybrid</option>
            </select>
          </div>

          {/* Service Offering (Optional) */}
          {instructor.services && instructor.services.length > 0 && (
            <div className="form-group">
              <label className="form-label">Specific Focus / Service (Optional)</label>
              <select
                className="form-select"
                value={selectedServiceId || ""}
                onChange={(e) => setSelectedServiceId(e.target.value ? Number(e.target.value) : undefined)}
              >
                <option value="">Standard 1-on-1 Practice</option>
                {instructor.services.map((srv) => (
                  <option key={srv.id} value={srv.id}>
                    {srv.service_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Notes */}
          <div className="form-group">
            <label className="form-label">Session Goals or Notes (Optional)</label>
            <textarea
              className="form-textarea"
              placeholder="E.g. Focus on back flexibility, hip opening, or stress relief pranayama..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>

          {/* Server-Derived Price Preview */}
          <div
            style={{
              padding: "16px 20px",
              backgroundColor: "var(--color-bg-main)",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--color-border)",
              marginBottom: "24px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
              <span style={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}>
                Duration & Rate ({durationMinutes} mins)
              </span>
              <span style={{ fontSize: "0.875rem", fontWeight: 700, color: "var(--color-primary)" }}>
                ₹{estimatedFee.toLocaleString()}
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid var(--color-border-light)", paddingTop: "8px", marginTop: "4px" }}>
              <span style={{ fontSize: "1rem", fontWeight: 800, color: "var(--color-primary)" }}>Total Booking Fee</span>
              <span style={{ fontSize: "1.125rem", fontWeight: 800, color: "var(--color-accent)" }}>
                ₹{estimatedFee.toLocaleString()}
              </span>
            </div>
            <small style={{ display: "block", fontSize: "0.6875rem", color: "var(--color-text-light)", marginTop: "6px" }}>
              * Final authoritative fee calculated and verified server-side upon booking creation.
            </small>
          </div>

          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? "Requesting Slot..." : "Confirm Booking Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
