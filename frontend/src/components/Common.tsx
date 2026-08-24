import React from "react";
import { Star, AlertCircle, RefreshCw, Inbox } from "lucide-react";
import { SessionStatus, VerificationLevel, AccountStatus } from "../types";

// ==========================================
// 1. Rating Stars Component
// ==========================================
export const RatingStars: React.FC<{
  rating: number;
  max?: number;
  size?: number;
  showScore?: boolean;
  totalReviews?: number;
  interactive?: boolean;
  onRatingChange?: (rating: number) => void;
}> = ({
  rating,
  max = 5,
  size = 16,
  showScore = true,
  totalReviews,
  interactive = false,
  onRatingChange,
}) => {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
      {Array.from({ length: max }).map((_, i) => {
        const starValue = i + 1;
        const isFilled = starValue <= Math.round(rating);
        return (
          <Star
            key={i}
            size={size}
            fill={isFilled ? "#c3a15e" : "transparent"}
            color={isFilled ? "#c3a15e" : "#ccd7d2"}
            style={{ cursor: interactive ? "pointer" : "default", transition: "transform 0.1s" }}
            onClick={() => interactive && onRatingChange && onRatingChange(starValue)}
          />
        );
      })}
      {showScore && (
        <span style={{ fontSize: "0.875rem", fontWeight: 700, color: "var(--color-primary)", marginLeft: "4px" }}>
          {rating ? Number(rating).toFixed(1) : "New"}
        </span>
      )}
      {totalReviews !== undefined && (
        <span style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
          ({totalReviews})
        </span>
      )}
    </div>
  );
};

// ==========================================
// 2. Status & Verification Badges
// ==========================================
export const StatusBadge: React.FC<{ status: SessionStatus | AccountStatus | string }> = ({ status }) => {
  let badgeClass = "badge-neutral";
  const s = String(status).toUpperCase();

  if (["CONFIRMED", "ACTIVE", "APPROVED", "SUCCESS", "PAID", "COMPLETED", "VERIFIED"].includes(s)) {
    badgeClass = "badge-success";
  } else if (["PENDING", "UNDER_REVIEW", "IN_PROGRESS", "PROCESSING"].includes(s)) {
    badgeClass = "badge-warning";
  } else if (["CANCELLED", "REJECTED", "SUSPENDED", "FAILED", "EXPIRED", "NO_SHOW"].includes(s)) {
    badgeClass = "badge-error";
  } else if (["RESCHEDULED", "PREMIUM_VERIFIED"].includes(s)) {
    badgeClass = "badge-accent";
  }

  return <span className={`badge ${badgeClass}`}>{s.replace(/_/g, " ")}</span>;
};

export const VerificationBadge: React.FC<{ verified?: boolean; level?: VerificationLevel | string }> = ({
  verified,
  level,
}) => {
  if (!verified && level !== "VERIFIED" && level !== "PREMIUM_VERIFIED") {
    return null;
  }

  const isPremium = level === "PREMIUM_VERIFIED";
  return (
    <span className={`badge ${isPremium ? "badge-accent" : "badge-success"}`}>
      ✓ {isPremium ? "Premium Verified" : "Verified Instructor"}
    </span>
  );
};

// ==========================================
// 3. Loading Spinner & Skeletons
// ==========================================
export const LoadingSpinner: React.FC<{ message?: string }> = ({ message = "Loading..." }) => {
  return (
    <div style={{ padding: "60px 20px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
      <div
        style={{
          width: "36px",
          height: "36px",
          border: "3px solid var(--color-border)",
          borderTopColor: "var(--color-primary)",
          borderRadius: "50%",
          animation: "spin 0.8s linear infinite",
        }}
      />
      <p style={{ color: "var(--color-text-muted)", fontSize: "0.9375rem" }}>{message}</p>
      <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
    </div>
  );
};

// ==========================================
// 4. Empty State Component
// ==========================================
export const EmptyState: React.FC<{
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: { label: string; onClick: () => void };
}> = ({ title, description, icon = <Inbox size={40} />, action }) => {
  return (
    <div
      style={{
        padding: "48px 24px",
        textAlign: "center",
        backgroundColor: "var(--color-bg-card)",
        border: "1px dashed var(--color-border)",
        borderRadius: "var(--radius-lg)",
        margin: "16px 0",
      }}
    >
      <div style={{ color: "var(--color-text-light)", marginBottom: "14px" }}>{icon}</div>
      <h3 style={{ fontSize: "1.125rem", marginBottom: "6px" }}>{title}</h3>
      {description && <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem", maxWidth: "400px", margin: "0 auto 18px" }}>{description}</p>}
      {action && (
        <button className="btn btn-primary btn-sm" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
};

// ==========================================
// 5. Error Alert & Retry
// ==========================================
export const ErrorAlert: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => {
  return (
    <div
      style={{
        padding: "16px 20px",
        backgroundColor: "var(--color-error-bg)",
        border: "1px solid var(--color-error)",
        borderRadius: "var(--radius-md)",
        color: "var(--color-error)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        margin: "16px 0",
        gap: "12px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <AlertCircle size={20} />
        <span style={{ fontSize: "0.9375rem", fontWeight: 500 }}>{message}</span>
      </div>
      {onRetry && (
        <button
          className="btn btn-sm"
          style={{ background: "transparent", color: "var(--color-error)", border: "1px solid var(--color-error)" }}
          onClick={onRetry}
        >
          <RefreshCw size={14} /> Retry
        </button>
      )}
    </div>
  );
};
