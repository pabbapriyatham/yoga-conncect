import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, X } from "lucide-react";
import { api, ApiError } from "../api";

type Instructor = {
  id: string;
  timezone?: string | null;
  teaching_mode?: string | null;
  currency?: string | null;
  user?: { full_name?: string | null } | null;
  services?: { id: number; service_name: string }[];
};

type BookingSlot = {
  start_at: string;
  start_time: string;
  end_time: string;
  offset: string;
  disambiguation?: "earlier" | "later";
};

type SlotResponse = {
  message?: string;
  data: { date: string; timezone: string | null; slots: BookingSlot[] };
};

type Booking = {
  session_title?: string;
  session_date: string;
  start_time: string;
  session_status: string;
  session_fee: string | number;
};

export function BookingRequest({ instructor, onClose, onCreated }: {
  instructor: Instructor;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [date, setDate] = useState("");
  const [slotStart, setSlotStart] = useState("");
  const [availability, setAvailability] = useState<SlotResponse | null>(null);
  const [loadError, setLoadError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [booking, setBooking] = useState<Booking | null>(null);
  const selectedSlot = availability?.data.slots.find(slot => slot.start_at === slotStart);
  const timezone = availability?.data.timezone ?? instructor.timezone;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: instructor.timezone ?? "UTC", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());

  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ date });
    api<SlotResponse>(`/api/instructors/${instructor.id}/booking-slots?${query}`, {
      signal: controller.signal,
    }).then(result => {
      if (!controller.signal.aborted) setAvailability(result);
    }).catch(error => {
      if (!controller.signal.aborted) {
        setLoadError(error instanceof Error ? error.message : "Could not load available times");
      }
    });
    return () => controller.abort();
  }, [date, refresh, instructor.id]);

  function clearAvailability() {
    setAvailability(null);
    setSlotStart("");
    setLoadError("");
  }

  function reloadAvailability() {
    clearAvailability();
    setRefresh(current => current + 1);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSlot || !availability?.data.timezone || busy) return;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const service = form.get("service_id");
    try {
      const result = await api<{ data: Booking }>("/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          instructor_id: instructor.id,
          service_id: service ? Number(service) : undefined,
          session_date: availability.data.date,
          start_time: selectedSlot.start_time,
          disambiguation: selectedSlot.disambiguation,
          session_mode: form.get("session_mode"),
          timezone: availability.data.timezone,
          notes: form.get("notes"),
        }),
      });
      setBooking(result.data);
      onCreated();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Booking request failed");
      if (error instanceof ApiError && error.status === 409) reloadAvailability();
    } finally {
      setBusy(false);
    }
  }

  const slots = availability?.data.slots ?? [];
  const loading = Boolean(date && !availability && !loadError);

  return (
    <div className="modal-wrap" onMouseDown={event => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="modal auth-modal booking-modal" role="dialog" aria-modal="true" aria-labelledby="booking-title">
        <button className="close" aria-label="Close booking" onClick={onClose}><X /></button>
        {booking ? <>
          <span className="eyebrow">Request received</span>
          <h2 id="booking-title">Booking request sent</h2>
          <p>The instructor must respond before this session is confirmed.</p>
          <div className="booking-result">
            <b>{booking.session_title || "Yoga session"}</b>
            <span>{booking.session_date?.slice(0, 10)} · {booking.start_time?.slice(0, 5)} · {booking.session_status}</span>
            <span>Server calculated fee: {booking.session_fee} {instructor.currency || "INR"}</span>
          </div>
          <button className="dark-btn full" onClick={onClose}>Done</button>
        </> : <>
          <span className="eyebrow">Request a session</span>
          <h2 id="booking-title">Book with {instructor.user?.full_name || "your instructor"}</h2>
          <p>Choose a date and an available start time{timezone ? ` in ${timezone}` : ""}.</p>
          <form className="booking-form" onSubmit={submit}>
            <label>Date
              <input type="date" name="session_date" min={today} value={date} required disabled={busy}
                onChange={event => {
                  setDate(event.target.value);
                  clearAvailability();
                  setError("");
                }} />
            </label>
            <label>Start time
              <select name="start_time" value={slotStart} required disabled={busy || !slots.length}
                onChange={event => {
                  setSlotStart(event.target.value);
                  setError("");
                }}>
                <option value="">Choose a time</option>
                {slots.map(slot => (
                  <option key={slot.start_at} value={slot.start_at}>
                    {slot.start_time.endsWith(":00") ? slot.start_time.slice(0, 5) : slot.start_time}–{slot.end_time}
                    {slot.disambiguation ? ` (UTC${slot.offset})` : ""}
                  </option>
                ))}
              </select>
            </label>
            {loading && <p className="full-field" role="status">Checking availability…</p>}
            {availability && !slots.length && (
              <p className="full-field" role="status">{availability.message || "No available times on this date."}</p>
            )}
            {loadError && <div className="full-field">
              <p className="error" role="alert">{loadError}</p>
              <button className="outline-btn" type="button" onClick={reloadAvailability}>Retry availability</button>
            </div>}
            {Boolean(instructor.services?.length) && <label>Service
              <select name="service_id" defaultValue="">
                <option value="">1-on-1 session</option>
                {instructor.services?.map(service => <option key={service.id} value={service.id}>{service.service_name}</option>)}
              </select>
            </label>}
            <label>Session format
              <select name="session_mode" defaultValue={instructor.teaching_mode || "ONLINE"}>
                <option value="ONLINE">Online</option>
                <option value="OFFLINE">In person</option>
                <option value="HYBRID">Hybrid</option>
              </select>
            </label>
            <label className="full-field">Notes for the instructor
              <textarea name="notes" maxLength={500} placeholder="Anything the instructor should know before responding?" />
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="dark-btn" disabled={busy || !selectedSlot}>
              {busy ? "Sending request…" : "Send booking request"} <ArrowRight size={16} />
            </button>
          </form>
        </>}
      </section>
    </div>
  );
}
