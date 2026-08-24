import React from "react";
import { BookingSession } from "../types";
import { StatusBadge } from "./Common";
import { Calendar, Clock, MapPin, Video, User, Check, X, RefreshCw, Star, CreditCard, AlertCircle } from "lucide-react";
import { useAuth } from "../hooks/useAuth";

interface BookingCardProps {
  booking: BookingSession;
  onAccept?: (id: string) => void;
  onReject?: (id: string) => void;
  onComplete?: (id: string) => void;
  onCancel?: (booking: BookingSession) => void;
  onReschedule?: (booking: BookingSession) => void;
  onReview?: (booking: BookingSession) => void;
  onPay?: (booking: BookingSession) => void;
  onViewPayment?: (bookingId: string) => void;
}

export const BookingCard: React.FC<BookingCardProps> = ({
  booking,
  onAccept,
  onReject,
  onComplete,
  onCancel,
  onReschedule,
  onReview,
  onPay,
  onViewPayment,
}) => {
  const { role } = useAuth();
  const isClient = role === "CLIENT";
  const isInstructor = role === "INSTRUCTOR";
  const isAdmin = role === "ADMIN";

  const partnerName = isClient
    ? booking.instructors?.users_instructors_user_idTousers?.full_name || "Instructor"
    : booking.clients?.users?.full_name || "Student Practitioner";

  const partnerPhoto = isClient
    ? booking.instructors?.users_instructors_user_idTousers?.profile_photo
    : booking.clients?.users?.profile_photo;

  const dateFormatted = new Date(booking.session_date).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const startTimeStr = typeof booking.start_time === "string" ? booking.start_time.slice(0, 5) : "";
  const endTimeStr = typeof booking.end_time === "string" ? booking.end_time.slice(0, 5) : "";

  return (
    <div className="card" style={{ marginBottom: "16px", padding: "20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
        {/* Partner Info */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "50%",
              backgroundColor: "var(--color-bg-alt)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 700,
              color: "var(--color-primary)",
              overflow: "hidden",
            }}
          >
            {partnerPhoto ? (
              <img src={partnerPhoto} alt={partnerName} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              partnerName.charAt(0).toUpperCase()
            )}
          </div>
          <div>
            <h4 style={{ fontSize: "1.0625rem", margin: "0 0 2px" }}>{booking.session_title}</h4>
            <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", margin: 0 }}>
              {isClient ? "With" : "Student:"} <strong>{partnerName}</strong>
            </p>
          </div>
        </div>

        {/* Status Badges */}
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <StatusBadge status={booking.session_status} />
          {booking.payment_status && (
            <span className={`badge ${booking.payment_status === "PAID" ? "badge-success" : "badge-neutral"}`}>
              {booking.payment_status}
            </span>
          )}
        </div>
      </div>

      {/* Booking Details Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: "14px",
          padding: "14px",
          backgroundColor: "var(--color-bg-main)",
          borderRadius: "var(--radius-md)",
          fontSize: "0.875rem",
          marginBottom: "16px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--color-primary)" }}>
          <Calendar size={16} color="var(--color-accent)" />
          <span>{dateFormatted}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--color-primary)" }}>
          <Clock size={16} color="var(--color-accent)" />
          <span>{startTimeStr} – {endTimeStr} ({booking.duration_minutes || 60}m)</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--color-primary)" }}>
          <Video size={16} color="var(--color-accent)" />
          <span>{booking.session_mode || "ONLINE"}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700, color: "var(--color-primary)" }}>
          <span>Fee: ₹{Number(booking.session_fee || 0).toLocaleString()}</span>
        </div>
      </div>

      {booking.notes && (
        <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", margin: "0 0 16px", fontStyle: "italic" }}>
          Notes: "{booking.notes}"
        </p>
      )}

      {/* Action Buttons depending on status & role */}
      <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", flexWrap: "wrap" }}>
        {/* INSTRUCTOR ACTIONS */}
        {(isInstructor || isAdmin) && booking.session_status === "PENDING" && (
          <>
            <button
              className="btn btn-danger btn-sm"
              onClick={() => onReject && onReject(booking.id)}
            >
              <X size={14} /> Decline
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => onAccept && onAccept(booking.id)}
            >
              <Check size={14} /> Accept Booking
            </button>
          </>
        )}

        {(isInstructor || isAdmin) && (booking.session_status === "CONFIRMED" || booking.session_status === "IN_PROGRESS") && (
          <button
            className="btn btn-primary btn-sm"
            onClick={() => onComplete && onComplete(booking.id)}
          >
            <Check size={14} /> Mark as Completed
          </button>
        )}

        {/* CLIENT ACTIONS */}
        {isClient && booking.session_status === "COMPLETED" && !booking.reviews && (
          <button
            className="btn btn-accent btn-sm"
            onClick={() => onReview && onReview(booking)}
          >
            <Star size={14} /> Leave Review
          </button>
        )}

        {isClient && booking.payment_status !== "PAID" && booking.session_status !== "CANCELLED" && (
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => onPay && onPay(booking)}
          >
            <CreditCard size={14} /> Initialize Payment
          </button>
        )}

        {/* CANCELLATION & RESCHEDULE */}
        {booking.session_status !== "COMPLETED" && booking.session_status !== "CANCELLED" && (
          <>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => onReschedule && onReschedule(booking)}
            >
              <RefreshCw size={14} /> Reschedule
            </button>
            <button
              className="btn btn-outline btn-sm"
              style={{ color: "var(--color-error)", borderColor: "var(--color-error)" }}
              onClick={() => onCancel && onCancel(booking)}
            >
              <X size={14} /> Cancel
            </button>
          </>
        )}

        {/* Payment Receipt / Invoice Inspection */}
        {onViewPayment && (
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => onViewPayment(booking.id)}
          >
            Payment Invoice
          </button>
        )}
      </div>
    </div>
  );
};
