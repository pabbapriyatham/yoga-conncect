import React, { useState } from "react";
import { InstructorProfile } from "../types";
import { RatingStars, VerificationBadge } from "./Common";
import { MapPin, Video, UserCheck, Heart, Sparkles } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { favoritesApi } from "../api";

interface InstructorCardProps {
  instructor: InstructorProfile;
  onSelect: (instructor: InstructorProfile) => void;
  onBook: (instructor: InstructorProfile) => void;
}

export const InstructorCard: React.FC<InstructorCardProps> = ({ instructor, onSelect, onBook }) => {
  const { isAuthenticated, role } = useAuth();
  const [isFavorited, setIsFavorited] = useState<boolean>(Boolean(instructor.is_favorited));
  const [favLoading, setFavLoading] = useState<boolean>(false);

  const toggleFavorite = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated || role !== "CLIENT") {
      alert("Please log in as a Client to save instructors to your favorites.");
      return;
    }

    try {
      setFavLoading(true);
      if (isFavorited) {
        await favoritesApi.removeFavorite(instructor.id);
        setIsFavorited(false);
      } else {
        await favoritesApi.addFavorite(instructor.id);
        setIsFavorited(true);
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setFavLoading(false);
    }
  };

  const name = instructor.user?.full_name || "Yoga Instructor";
  const photo = instructor.user?.profile_photo;
  const rating = instructor.average_rating ? Number(instructor.average_rating) : 0;
  const reviewsCount = instructor.total_reviews ?? 0;
  const hourlyRate = instructor.hourly_rate ? Number(instructor.hourly_rate) : null;
  const trialPrice = instructor.offers_free_trial ? "Free Trial" : instructor.trial_session_price ? `₹${instructor.trial_session_price} Trial` : null;

  return (
    <div
      className="card"
      onClick={() => onSelect(instructor)}
      style={{
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        height: "100%",
        position: "relative",
        overflow: "hidden",
        border: instructor.featured ? "1.5px solid var(--color-accent)" : "1px solid var(--color-border)",
      }}
    >
      {/* Featured Ribbon */}
      {instructor.featured && (
        <div
          style={{
            position: "absolute",
            top: "14px",
            left: "14px",
            background: "linear-gradient(135deg, var(--color-accent), #a07d3b)",
            color: "#fff",
            fontSize: "0.6875rem",
            fontWeight: 800,
            padding: "3px 9px",
            borderRadius: "var(--radius-full)",
            display: "flex",
            alignItems: "center",
            gap: "4px",
            zIndex: 2,
          }}
        >
          <Sparkles size={11} /> Featured Master
        </div>
      )}

      {/* Favorite Button */}
      <button
        onClick={toggleFavorite}
        disabled={favLoading}
        style={{
          position: "absolute",
          top: "14px",
          right: "14px",
          background: "#fff",
          border: "1px solid var(--color-border)",
          borderRadius: "50%",
          width: "36px",
          height: "36px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          zIndex: 2,
          boxShadow: "var(--shadow-sm)",
          color: isFavorited ? "var(--color-error)" : "var(--color-text-light)",
          transition: "all 0.15s ease",
        }}
        title={isFavorited ? "Remove from favorites" : "Add to favorites"}
      >
        <Heart size={18} fill={isFavorited ? "var(--color-error)" : "none"} />
      </button>

      <div>
        {/* Profile Header */}
        <div style={{ display: "flex", gap: "16px", alignItems: "center", marginBottom: "16px", marginTop: instructor.featured ? "24px" : "0" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "50%",
              backgroundColor: "var(--color-bg-alt)",
              border: "2px solid var(--color-border)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              flexShrink: 0,
              fontSize: "1.25rem",
              fontWeight: 700,
              color: "var(--color-primary)",
            }}
          >
            {photo ? (
              <img src={photo} alt={name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              name.charAt(0).toUpperCase()
            )}
          </div>
          <div>
            <h3 style={{ fontSize: "1.125rem", marginBottom: "2px", display: "flex", alignItems: "center", gap: "6px" }}>
              {name}
            </h3>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", marginBottom: "4px" }}>
              <VerificationBadge verified={instructor.verified} level={instructor.verification_level} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
              {instructor.city && (
                <span style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                  <MapPin size={13} /> {instructor.city}, {instructor.country || "India"}
                </span>
              )}
              {instructor.teaching_mode && (
                <span style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                  <Video size={13} /> {instructor.teaching_mode}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Headline & Bio */}
        <p
          style={{
            fontSize: "0.9375rem",
            fontWeight: 600,
            color: "var(--color-primary)",
            margin: "0 0 6px",
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {instructor.headline || "Experienced Yoga Teacher & Wellness Guide"}
        </p>

        {instructor.bio && (
          <p
            style={{
              fontSize: "0.8125rem",
              color: "var(--color-text-muted)",
              margin: "0 0 14px",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {instructor.bio}
          </p>
        )}

        {/* Yoga Styles Chips */}
        {instructor.yoga_styles && instructor.yoga_styles.length > 0 && (
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "16px" }}>
            {instructor.yoga_styles.slice(0, 3).map((s) => (
              <span
                key={s.id}
                style={{
                  fontSize: "0.75rem",
                  padding: "3px 8px",
                  borderRadius: "var(--radius-sm)",
                  background: "var(--color-bg-card-muted)",
                  color: "var(--color-primary-light)",
                  fontWeight: 600,
                }}
              >
                {s.style_name}
              </span>
            ))}
            {instructor.yoga_styles.length > 3 && (
              <span style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", alignSelf: "center" }}>
                +{instructor.yoga_styles.length - 3} more
              </span>
            )}
          </div>
        )}
      </div>

      {/* Card Footer: Rating & Price */}
      <div
        style={{
          borderTop: "1px solid var(--color-border-light)",
          paddingTop: "14px",
          marginTop: "10px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <RatingStars rating={rating} totalReviews={reviewsCount} />
          {trialPrice && (
            <div style={{ fontSize: "0.6875rem", color: "var(--color-accent)", fontWeight: 700, marginTop: "2px" }}>
              {trialPrice}
            </div>
          )}
        </div>

        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: "1.125rem", fontWeight: 800, color: "var(--color-primary)" }}>
            {hourlyRate ? `₹${hourlyRate.toLocaleString()}` : "Contact"}
            <span style={{ fontSize: "0.75rem", fontWeight: 400, color: "var(--color-text-muted)" }}>/hr</span>
          </div>
          <button
            className="btn btn-primary btn-sm"
            onClick={(e) => {
              e.stopPropagation();
              onBook(instructor);
            }}
            style={{ marginTop: "4px" }}
          >
            Book Session
          </button>
        </div>
      </div>
    </div>
  );
};
