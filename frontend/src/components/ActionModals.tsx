import React, { useState } from "react";
import { BookingSession } from "../types";
import { bookingsApi, reviewsApi, paymentsApi } from "../api";
import { RatingStars } from "./Common";
import { X, AlertTriangle, RefreshCw, Star, CreditCard, CheckCircle2 } from "lucide-react";

// ==========================================
// 1. CANCEL BOOKING MODAL
// ==========================================
export const CancelModal: React.FC<{
  booking: BookingSession | null;
  onClose: () => void;
  onSuccess: () => void;
}> = ({ booking, onClose, onSuccess }) => {
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!booking) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError("Please provide a brief reason for cancellation.");
      return;
    }
    try {
      setLoading(true);
      await bookingsApi.cancelBooking(booking.id, reason.trim());
      onSuccess();
    } catch (err: any) {
      setError(err.message || "Failed to cancel booking.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ margin: 0, color: "var(--color-error)" }}>Cancel Yoga Session</h3>
          <button className="modal-close" onClick={onClose}><X size={20} /></button>
        </div>

        {error && <div className="badge badge-error" style={{ marginBottom: "14px", display: "block" }}>{error}</div>}

        <p style={{ fontSize: "0.875rem", color: "var(--color-text-muted)", marginBottom: "16px" }}>
          Are you sure you want to cancel the session scheduled for{" "}
          <strong>{new Date(booking.session_date).toLocaleDateString()}</strong>?
        </p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Cancellation Reason</label>
            <textarea
              className="form-textarea"
              placeholder="E.g. Sudden illness, schedule conflict, emergency..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </div>

          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
              Keep Booking
            </button>
            <button type="submit" className="btn btn-danger" disabled={loading}>
              {loading ? "Cancelling..." : "Confirm Cancellation"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// 2. RESCHEDULE BOOKING MODAL
// ==========================================
export const RescheduleModal: React.FC<{
  booking: BookingSession | null;
  onClose: () => void;
  onSuccess: () => void;
}> = ({ booking, onClose, onSuccess }) => {
  const [newDate, setNewDate] = useState("");
  const [newStart, setNewStart] = useState("09:00");
  const [newEnd, setNewEnd] = useState("10:00");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!booking) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDate) {
      setError("Please select a new date.");
      return;
    }
    try {
      setLoading(true);
      setError(null);
      await bookingsApi.rescheduleBooking(booking.id, {
        new_session_date: newDate,
        new_start_time: newStart,
        new_end_time: newEnd,
        reason: reason.trim() || undefined,
      });
      onSuccess();
    } catch (err: any) {
      if (err.status === 409 || err.message?.includes("slot")) {
        setError("Selected time slot is no longer available. Please select another slot.");
      } else {
        setError(err.message || "Failed to reschedule booking.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ margin: 0 }}>Reschedule Session</h3>
          <button className="modal-close" onClick={onClose}><X size={20} /></button>
        </div>

        {error && <div className="badge badge-error" style={{ marginBottom: "14px", display: "block" }}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">New Session Date</label>
            <input
              type="date"
              className="form-input"
              value={newDate}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setNewDate(e.target.value)}
              required
            />
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">New Start Time</label>
              <input
                type="time"
                className="form-input"
                value={newStart}
                onChange={(e) => setNewStart(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">New End Time</label>
              <input
                type="time"
                className="form-input"
                value={newEnd}
                onChange={(e) => setNewEnd(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Reason for Rescheduling (Optional)</label>
            <input
              type="text"
              className="form-input"
              placeholder="E.g. Travel, meeting conflict..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end", marginTop: "20px" }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Updating..." : "Request Reschedule"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// 3. LEAVE REVIEW MODAL
// ==========================================
export const ReviewModal: React.FC<{
  booking: BookingSession | null;
  onClose: () => void;
  onSuccess: () => void;
}> = ({ booking, onClose, onSuccess }) => {
  const [rating, setRating] = useState<number>(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [wouldRecommend, setWouldRecommend] = useState(true);
  const [anonymous, setAnonymous] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!booking) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewText.trim()) {
      setError("Please write a short review sharing your experience.");
      return;
    }
    try {
      setLoading(true);
      setError(null);
      await reviewsApi.createReview(booking.instructor_id, {
        session_id: booking.id,
        rating,
        review_title: reviewTitle.trim() || undefined,
        review: reviewText.trim(),
        would_recommend: wouldRecommend,
        anonymous,
      });
      onSuccess();
    } catch (err: any) {
      setError(err.message || "Failed to submit review.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Star size={20} color="var(--color-accent)" fill="var(--color-accent)" />
            <h3 style={{ margin: 0 }}>Review Your Practice Session</h3>
          </div>
          <button className="modal-close" onClick={onClose}><X size={20} /></button>
        </div>

        {error && <div className="badge badge-error" style={{ marginBottom: "14px", display: "block" }}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group" style={{ alignItems: "center", margin: "16px 0 24px" }}>
            <label className="form-label" style={{ marginBottom: "8px" }}>Overall Experience Rating</label>
            <RatingStars
              rating={rating}
              interactive={true}
              size={28}
              showScore={true}
              onRatingChange={(r) => setRating(r)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Review Headline</label>
            <input
              type="text"
              className="form-input"
              placeholder="E.g. Transformative alignment & breathwork!"
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Detailed Feedback</label>
            <textarea
              className="form-textarea"
              placeholder="How was the instructor's pacing, guidance, posture adjustments, and demeanor?"
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              required
              rows={4}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px", margin: "16px 0 24px" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "0.875rem" }}>
              <input
                type="checkbox"
                checked={wouldRecommend}
                onChange={(e) => setWouldRecommend(e.target.checked)}
                style={{ width: "16px", height: "16px", accentColor: "var(--color-primary)" }}
              />
              I recommend this instructor to other yoga practitioners
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "0.875rem" }}>
              <input
                type="checkbox"
                checked={anonymous}
                onChange={(e) => setAnonymous(e.target.checked)}
                style={{ width: "16px", height: "16px", accentColor: "var(--color-primary)" }}
              />
              Post review as "Anonymous Student"
            </label>
          </div>

          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-accent" disabled={loading}>
              {loading ? "Submitting..." : "Submit Review"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// 4. PAYMENT INTENT MODAL
// ==========================================
export const PaymentModal: React.FC<{
  booking: BookingSession | null;
  onClose: () => void;
  onSuccess: () => void;
}> = ({ booking, onClose, onSuccess }) => {
  const [method, setMethod] = useState("RAZORPAY");
  const [loading, setLoading] = useState(false);
  const [intentResult, setIntentResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  if (!booking) return null;

  const handleCreateIntent = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await paymentsApi.createPaymentIntent(booking.id, method);
      setIntentResult(res.data || res);
      onSuccess();
    } catch (err: any) {
      setError(err.message || "Failed to initialize payment intent.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <CreditCard size={20} color="var(--color-primary)" />
            <h3 style={{ margin: 0 }}>Session Payment Foundation</h3>
          </div>
          <button className="modal-close" onClick={onClose}><X size={20} /></button>
        </div>

        {error && <div className="badge badge-error" style={{ marginBottom: "14px", display: "block" }}>{error}</div>}

        {intentResult ? (
          <div>
            <div style={{ textAlign: "center", padding: "20px 0" }}>
              <CheckCircle2 size={44} color="var(--color-success)" style={{ marginBottom: "10px" }} />
              <h4 style={{ margin: "0 0 6px" }}>Payment Intent Initialized</h4>
              <p style={{ fontSize: "0.875rem", color: "var(--color-text-muted)" }}>
                Invoice record created with server-verified amounts.
              </p>
            </div>

            <div style={{ background: "var(--color-bg-main)", padding: "16px", borderRadius: "var(--radius-md)", marginBottom: "20px", fontSize: "0.875rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <span>Invoice Number:</span>
                <strong>{intentResult.invoice_number}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <span>Amount:</span>
                <strong>₹{Number(intentResult.amount).toLocaleString()} {intentResult.currency || "INR"}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Status:</span>
                <span className="badge badge-warning">{intentResult.transaction_status || "PENDING"}</span>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button className="btn btn-primary" onClick={onClose}>Done</button>
            </div>
          </div>
        ) : (
          <div>
            <div style={{ background: "var(--color-bg-main)", padding: "16px", borderRadius: "var(--radius-md)", marginBottom: "18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px", fontSize: "0.875rem" }}>
                <span>Session Fee:</span>
                <strong>₹{Number(booking.session_fee || 0).toLocaleString()}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px", fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
                <span>Platform Commission (10%):</span>
                <span>₹{Number(booking.platform_fee || 0).toLocaleString()}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid var(--color-border)", paddingTop: "8px", fontSize: "1rem", fontWeight: 800 }}>
                <span>Total Amount:</span>
                <span style={{ color: "var(--color-accent)" }}>₹{Number(booking.session_fee || 0).toLocaleString()}</span>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Payment Gateway / Method</label>
              <select className="form-select" value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="RAZORPAY">Razorpay (Cards / UPI / NetBanking)</option>
                <option value="UPI">Direct UPI Transfer</option>
                <option value="CARD">Debit / Credit Card</option>
                <option value="NET_BANKING">Net Banking</option>
                <option value="WALLET">Digital Wallet</option>
              </select>
            </div>

            <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end", marginTop: "24px" }}>
              <button className="btn btn-secondary" onClick={onClose} disabled={loading}>Close</button>
              <button className="btn btn-primary" onClick={handleCreateIntent} disabled={loading}>
                {loading ? "Initializing..." : "Create Payment Intent"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
