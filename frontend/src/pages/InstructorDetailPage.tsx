import React, { useEffect, useState } from "react";
import { InstructorProfile, ReviewItem } from "../types";
import { instructorsApi, reviewsApi, favoritesApi } from "../api";
import { RatingStars, VerificationBadge, LoadingSpinner, ErrorAlert } from "../components/Common";
import {
  MapPin,
  Video,
  Award,
  Globe,
  Clock,
  CheckCircle,
  Calendar,
  Heart,
  ChevronLeft,
  Sparkles,
  ExternalLink,
  Shield,
  Star,
  Users,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";

interface InstructorDetailPageProps {
  instructorId: string;
  onBack: () => void;
  onBook: (instructor: InstructorProfile) => void;
}

export const InstructorDetailPage: React.FC<InstructorDetailPageProps> = ({
  instructorId,
  onBack,
  onBook,
}) => {
  const { isAuthenticated, role } = useAuth();
  const [instructor, setInstructor] = useState<InstructorProfile | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [ratingSummary, setRatingSummary] = useState<any>(null);
  const [isFavorited, setIsFavorited] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const [profileRes, reviewsRes] = await Promise.all([
          instructorsApi.getPublicInstructorById(instructorId),
          reviewsApi.getInstructorReviews(instructorId).catch(() => ({ data: [], summary: null })),
        ]);

        const profileData = profileRes.data || (profileRes as any);
        setInstructor(profileData);
        setIsFavorited(Boolean(profileData.is_favorited));
        setReviews(reviewsRes.data || []);
        setRatingSummary((reviewsRes as any).summary || null);
      } catch (err: any) {
        setError(err.message || "Failed to load instructor profile.");
      } finally {
        setIsLoading(false);
      }
    };

    if (instructorId) {
      loadProfile();
    }
  }, [instructorId]);

  const toggleFavorite = async () => {
    if (!isAuthenticated || role !== "CLIENT" || !instructor) {
      alert("Please log in as a Client to save instructors to your favorites.");
      return;
    }
    try {
      if (isFavorited) {
        await favoritesApi.removeFavorite(instructor.id);
        setIsFavorited(false);
      } else {
        await favoritesApi.addFavorite(instructor.id);
        setIsFavorited(true);
      }
    } catch (e) {
      console.error(e);
    }
  };

  if (isLoading) {
    return (
      <div className="container" style={{ padding: "60px 24px" }}>
        <LoadingSpinner message="Loading master's profile..." />
      </div>
    );
  }

  if (error || !instructor) {
    return (
      <div className="container" style={{ padding: "60px 24px" }}>
        <ErrorAlert message={error || "Instructor profile not found."} onRetry={() => window.location.reload()} />
        <button className="btn btn-secondary" onClick={onBack} style={{ marginTop: "16px" }}>
          <ChevronLeft size={16} /> Back to Marketplace
        </button>
      </div>
    );
  }

  const name = instructor.user?.full_name || "Yoga Instructor";
  const photo = instructor.user?.profile_photo;
  const rating = instructor.average_rating ? Number(instructor.average_rating) : 0;
  const totalReviews = instructor.total_reviews ?? 0;
  const hourlyRate = instructor.hourly_rate ? Number(instructor.hourly_rate) : null;

  return (
    <div style={{ backgroundColor: "var(--color-bg-main)", minHeight: "100vh", paddingBottom: "80px" }}>
      {/* Top Banner */}
      <div
        style={{
          height: "220px",
          background: instructor.profile_banner
            ? `url(${instructor.profile_banner}) center/cover no-repeat`
            : "linear-gradient(135deg, var(--color-primary-dark) 0%, var(--color-primary) 50%, #1e4a42 100%)",
          position: "relative",
        }}
      >
        <div className="container" style={{ paddingTop: "20px" }}>
          <button
            onClick={onBack}
            className="btn btn-secondary btn-sm"
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.9)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <ChevronLeft size={16} /> Back to Marketplace
          </button>
        </div>
      </div>

      <div className="container" style={{ marginTop: "-60px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: "30px" }} className="profile-layout">
          {/* Main Info Column */}
          <div>
            {/* Header Card */}
            <div className="card" style={{ marginBottom: "24px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
                <div style={{ display: "flex", gap: "20px", alignItems: "center" }}>
                  <div
                    style={{
                      width: "90px",
                      height: "90px",
                      borderRadius: "50%",
                      backgroundColor: "var(--color-bg-alt)",
                      border: "3px solid #fff",
                      boxShadow: "var(--shadow-md)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden",
                      fontSize: "2rem",
                      fontWeight: 800,
                      color: "var(--color-primary)",
                      flexShrink: 0,
                    }}
                  >
                    {photo ? (
                      <img src={photo} alt={name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div>
                    <h1 className="serif" style={{ fontSize: "1.875rem", marginBottom: "4px" }}>{name}</h1>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "8px" }}>
                      <VerificationBadge verified={instructor.verified} level={instructor.verification_level} />
                      <RatingStars rating={rating} totalReviews={totalReviews} />
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "14px", fontSize: "0.875rem", color: "var(--color-text-muted)" }}>
                      {instructor.city && (
                        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <MapPin size={15} /> {instructor.city}, {instructor.country || "India"}
                        </span>
                      )}
                      {instructor.teaching_mode && (
                        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <Video size={15} /> {instructor.teaching_mode} Practice
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Favorite Toggle Button */}
                <button
                  onClick={toggleFavorite}
                  className="btn btn-secondary btn-sm"
                  style={{ display: "flex", alignItems: "center", gap: "6px" }}
                >
                  <Heart size={16} fill={isFavorited ? "var(--color-error)" : "none"} color={isFavorited ? "var(--color-error)" : "var(--color-primary)"} />
                  <span>{isFavorited ? "Favorited" : "Save to Favorites"}</span>
                </button>
              </div>

              {instructor.headline && (
                <div style={{ marginTop: "20px", paddingTop: "18px", borderTop: "1px solid var(--color-border-light)" }}>
                  <h4 style={{ fontSize: "1.125rem", color: "var(--color-primary)", margin: "0 0 8px" }}>
                    {instructor.headline}
                  </h4>
                  {instructor.bio && (
                    <p style={{ color: "var(--color-text-muted)", fontSize: "0.9375rem", lineHeight: "1.7" }}>
                      {instructor.bio}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Specializations & Lineage */}
            <div className="card" style={{ marginBottom: "24px" }}>
              <h3 style={{ fontSize: "1.25rem", marginBottom: "16px" }}>Yoga Lineage & Styles</h3>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "20px" }}>
                {instructor.yoga_styles && instructor.yoga_styles.length > 0 ? (
                  instructor.yoga_styles.map((s) => (
                    <span
                      key={s.id}
                      style={{
                        padding: "6px 14px",
                        borderRadius: "var(--radius-sm)",
                        backgroundColor: "var(--color-bg-card-muted)",
                        color: "var(--color-primary)",
                        fontWeight: 700,
                        fontSize: "0.875rem",
                        border: "1px solid var(--color-border)",
                      }}
                    >
                      🧘 {s.style_name}
                    </span>
                  ))
                ) : (
                  <span style={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}>Hatha & Classical Yoga</span>
                )}
              </div>

              {instructor.conditions && instructor.conditions.length > 0 && (
                <div>
                  <h4 style={{ fontSize: "1rem", marginBottom: "10px", color: "var(--color-primary)" }}>
                    Therapeutic & Health Specializations
                  </h4>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {instructor.conditions.map((c) => (
                      <span key={c.id} className="badge badge-accent">
                        ✓ {c.condition_name} {c.years_experience ? `(${c.years_experience} yrs exp)` : ""}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Verified Certificates */}
            {instructor.certificates && instructor.certificates.length > 0 && (
              <div className="card" style={{ marginBottom: "24px" }}>
                <h3 style={{ fontSize: "1.25rem", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Award size={20} color="var(--color-accent)" /> Verified Credentials & Certificates
                </h3>
                <div style={{ display: "grid", gap: "12px" }}>
                  {instructor.certificates.map((cert) => (
                    <div
                      key={cert.id}
                      style={{
                        padding: "14px 18px",
                        borderRadius: "var(--radius-md)",
                        backgroundColor: "var(--color-bg-main)",
                        border: "1px solid var(--color-border-light)",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, color: "var(--color-primary)", fontSize: "0.9375rem" }}>
                          {cert.certificate_name}
                        </div>
                        <div style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
                          Issued by {cert.issuing_organization || "Yoga Alliance"}
                        </div>
                      </div>
                      <span className="badge badge-success">✓ Verified</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Gallery */}
            {instructor.gallery && instructor.gallery.length > 0 && (
              <div className="card" style={{ marginBottom: "24px" }}>
                <h3 style={{ fontSize: "1.25rem", marginBottom: "16px" }}>Studio & Practice Gallery</h3>
                <div className="grid-3" style={{ gap: "12px" }}>
                  {instructor.gallery.map((img) => (
                    <div
                      key={img.id}
                      style={{
                        borderRadius: "var(--radius-md)",
                        overflow: "hidden",
                        height: "140px",
                        position: "relative",
                        border: "1px solid var(--color-border)",
                      }}
                    >
                      <img src={img.image_url} alt={img.caption || "Practice"} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      {img.caption && (
                        <div
                          style={{
                            position: "absolute",
                            bottom: 0,
                            left: 0,
                            right: 0,
                            background: "rgba(13, 36, 32, 0.75)",
                            color: "#fff",
                            fontSize: "0.75rem",
                            padding: "4px 8px",
                          }}
                        >
                          {img.caption}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Working Hours Schedule */}
            {instructor.availability && instructor.availability.length > 0 && (
              <div className="card" style={{ marginBottom: "24px" }}>
                <h3 style={{ fontSize: "1.25rem", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Clock size={18} color="var(--color-accent)" /> Weekly Availability Hours
                </h3>
                <div className="grid-2" style={{ gap: "10px" }}>
                  {instructor.availability.map((slot, i) => (
                    <div
                      key={i}
                      style={{
                        padding: "10px 14px",
                        backgroundColor: "var(--color-bg-main)",
                        borderRadius: "var(--radius-sm)",
                        fontSize: "0.875rem",
                        display: "flex",
                        justifyContent: "space-between",
                      }}
                    >
                      <span style={{ fontWeight: 600, color: "var(--color-primary)" }}>
                        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][slot.day_of_week % 7]}
                      </span>
                      <span style={{ color: "var(--color-text-muted)" }}>
                        {slot.start_time} – {slot.end_time}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Practitioner Reviews */}
            <div className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                <h3 style={{ fontSize: "1.25rem", margin: 0 }}>Practitioner Reviews ({totalReviews})</h3>
                <RatingStars rating={rating} totalReviews={totalReviews} />
              </div>

              {reviews.length === 0 ? (
                <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}>
                  No reviews posted yet. Be the first practitioner to practice and review!
                </p>
              ) : (
                <div style={{ display: "grid", gap: "16px" }}>
                  {reviews.map((r) => (
                    <div
                      key={r.id}
                      style={{
                        padding: "16px",
                        backgroundColor: "var(--color-bg-main)",
                        borderRadius: "var(--radius-md)",
                        border: "1px solid var(--color-border-light)",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <RatingStars rating={r.rating} showScore={false} size={14} />
                          {r.review_title && (
                            <strong style={{ fontSize: "0.9375rem", color: "var(--color-primary)" }}>{r.review_title}</strong>
                          )}
                        </div>
                        <span style={{ fontSize: "0.75rem", color: "var(--color-text-light)" }}>
                          {new Date(r.created_at || "").toLocaleDateString()}
                        </span>
                      </div>
                      <p style={{ fontSize: "0.875rem", color: "var(--color-text-muted)", margin: "0 0 8px", lineHeight: "1.6" }}>
                        {r.review}
                      </p>
                      <div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)", fontWeight: 600 }}>
                        — {r.reviewer?.full_name || (r as any).clients?.users?.full_name || "Verified Student"}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sticky Booking Action Card */}
          <div>
            <div
              className="card"
              style={{
                position: "sticky",
                top: "100px",
                padding: "26px",
                boxShadow: "var(--shadow-md)",
              }}
            >
              <div style={{ marginBottom: "20px" }}>
                <span style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "1px" }}>
                  Private Session Rate
                </span>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px", marginTop: "4px" }}>
                  <span style={{ fontSize: "2rem", fontWeight: 800, color: "var(--color-primary)" }}>
                    {hourlyRate ? `₹${hourlyRate.toLocaleString()}` : "Inquire"}
                  </span>
                  <span style={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}>/ 60-min session</span>
                </div>
              </div>

              {instructor.offers_free_trial && (
                <div
                  style={{
                    padding: "12px 14px",
                    backgroundColor: "var(--color-accent-light)",
                    border: "1px solid var(--color-accent)",
                    borderRadius: "var(--radius-md)",
                    color: "var(--color-primary)",
                    fontSize: "0.8125rem",
                    fontWeight: 600,
                    marginBottom: "20px",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <Sparkles size={16} color="var(--color-accent)" />
                  <span>Free introductory trial session available!</span>
                </div>
              )}

              <button
                className="btn btn-primary btn-lg"
                onClick={() => onBook(instructor)}
                style={{ width: "100%", marginBottom: "14px", padding: "14px" }}
              >
                Book a Session Now
              </button>

              <div style={{ display: "grid", gap: "10px", fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <CheckCircle size={14} color="var(--color-success)" />
                  <span>Instant slot reservation</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <CheckCircle size={14} color="var(--color-success)" />
                  <span>Zero double-booking protection</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <CheckCircle size={14} color="var(--color-success)" />
                  <span>Flexible rescheduling supported</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 860px) {
          .profile-layout { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
};
