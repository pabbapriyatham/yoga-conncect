import React, { useEffect, useState } from "react";
import { BookingSession, ClientProfile, InstructorProfile, NotificationItem } from "../types";
import { bookingsApi, clientApi, favoritesApi, notificationsApi } from "../api";
import { BookingCard } from "../components/BookingCard";
import { InstructorCard } from "../components/InstructorCard";
import { CancelModal, RescheduleModal, ReviewModal, PaymentModal } from "../components/ActionModals";
import { LoadingSpinner, EmptyState, ErrorAlert } from "../components/Common";
import {
  Calendar,
  Heart,
  User,
  Bell,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Clock,
  Check,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";

interface ClientDashboardProps {
  initialTab?: "bookings" | "favorites" | "profile" | "notifications";
  onSelectInstructor: (instructor: InstructorProfile) => void;
  onBookInstructor: (instructor: InstructorProfile) => void;
}

export const ClientDashboardPage: React.FC<ClientDashboardProps> = ({
  initialTab = "bookings",
  onSelectInstructor,
  onBookInstructor,
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"bookings" | "favorites" | "profile" | "notifications">(initialTab);

  // Bookings state
  const [bookings, setBookings] = useState<BookingSession[]>([]);
  const [bookingFilter, setBookingFilter] = useState<string>("ALL");
  const [loadingBookings, setLoadingBookings] = useState<boolean>(true);

  // Favorites state
  const [favorites, setFavorites] = useState<InstructorProfile[]>([]);
  const [loadingFavorites, setLoadingFavorites] = useState<boolean>(false);

  // Profile state
  const [clientProfile, setClientProfile] = useState<ClientProfile | null>(null);
  const [healthConditions, setHealthConditions] = useState("");
  const [yogaExperience, setYogaExperience] = useState("");
  const [fitnessGoals, setFitnessGoals] = useState("");
  const [preferredSessionType, setPreferredSessionType] = useState("ONLINE");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState<string | null>(null);

  // Notifications state
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);

  // Action Modals State
  const [activeCancelBooking, setActiveCancelBooking] = useState<BookingSession | null>(null);
  const [activeRescheduleBooking, setActiveRescheduleBooking] = useState<BookingSession | null>(null);
  const [activeReviewBooking, setActiveReviewBooking] = useState<BookingSession | null>(null);
  const [activePaymentBooking, setActivePaymentBooking] = useState<BookingSession | null>(null);

  // Load Bookings
  const fetchBookings = async () => {
    try {
      setLoadingBookings(true);
      const res = await bookingsApi.getMyClientBookings({
        status: bookingFilter === "ALL" ? undefined : bookingFilter,
      });
      setBookings(res.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingBookings(false);
    }
  };

  // Load Favorites
  const fetchFavorites = async () => {
    try {
      setLoadingFavorites(true);
      const res = await favoritesApi.getFavorites();
      setFavorites(res.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingFavorites(false);
    }
  };

  // Load Profile
  const fetchProfile = async () => {
    try {
      const res = await clientApi.getMyProfile();
      const p = res.data || (res as any);
      setClientProfile(p);
      if (p) {
        setHealthConditions(p.health_conditions || "");
        setYogaExperience(p.yoga_experience || "");
        setFitnessGoals(p.fitness_goals || "");
        setPreferredSessionType(p.preferred_session_type || "ONLINE");
        setEmergencyContactName(p.emergency_contact_name || "");
        setEmergencyContactPhone(p.emergency_contact || "");
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Load Notifications
  const fetchNotifications = async () => {
    try {
      setLoadingNotifications(true);
      const res = await notificationsApi.getNotifications({ limit: 20 });
      setNotifications(res.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingNotifications(false);
    }
  };

  useEffect(() => {
    fetchBookings();
    fetchFavorites();
    fetchProfile();
    fetchNotifications();
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [bookingFilter]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      setProfileSuccessMsg(null);
      await clientApi.updateMyProfile({
        health_conditions: healthConditions.trim() || undefined,
        yoga_experience: yogaExperience || undefined,
        fitness_goals: fitnessGoals.trim() || undefined,
        preferred_session_type: preferredSessionType,
        emergency_contact_name: emergencyContactName.trim() || undefined,
        emergency_contact: emergencyContactPhone.trim() || undefined,
      });
      setProfileSuccessMsg("Practitioner health profile updated successfully!");
    } catch (e: any) {
      alert(e.message || "Failed to update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="container" style={{ padding: "40px 24px" }}>
      {/* Header Banner */}
      <div
        style={{
          background: "linear-gradient(135deg, var(--color-primary-dark) 0%, var(--color-primary) 100%)",
          color: "#fff",
          borderRadius: "var(--radius-lg)",
          padding: "32px",
          marginBottom: "30px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "16px",
        }}
      >
        <div>
          <span className="badge badge-accent" style={{ background: "rgba(195, 161, 94, 0.2)", color: "#c3a15e", marginBottom: "8px" }}>
            Student Portal
          </span>
          <h1 className="serif" style={{ color: "#fff", fontSize: "2rem", margin: "4px 0" }}>
            Namaste, {user?.full_name || "Practitioner"}
          </h1>
          <p style={{ color: "var(--color-text-light)", fontSize: "0.9375rem", margin: 0 }}>
            Manage your yoga sessions, teacher favorites, health goals, and payments.
          </p>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div
        style={{
          display: "flex",
          gap: "10px",
          borderBottom: "1px solid var(--color-border)",
          marginBottom: "30px",
          overflowX: "auto",
        }}
      >
        <button
          className="btn btn-sm"
          onClick={() => setActiveTab("bookings")}
          style={{
            background: activeTab === "bookings" ? "var(--color-primary)" : "none",
            color: activeTab === "bookings" ? "#fff" : "var(--color-text-muted)",
            borderRadius: "var(--radius-sm) var(--radius-sm) 0 0",
            border: "none",
            padding: "10px 18px",
          }}
        >
          <Calendar size={16} /> My Sessions ({bookings.length})
        </button>

        <button
          className="btn btn-sm"
          onClick={() => setActiveTab("favorites")}
          style={{
            background: activeTab === "favorites" ? "var(--color-primary)" : "none",
            color: activeTab === "favorites" ? "#fff" : "var(--color-text-muted)",
            borderRadius: "var(--radius-sm) var(--radius-sm) 0 0",
            border: "none",
            padding: "10px 18px",
          }}
        >
          <Heart size={16} /> Favorite Masters ({favorites.length})
        </button>

        <button
          className="btn btn-sm"
          onClick={() => setActiveTab("profile")}
          style={{
            background: activeTab === "profile" ? "var(--color-primary)" : "none",
            color: activeTab === "profile" ? "#fff" : "var(--color-text-muted)",
            borderRadius: "var(--radius-sm) var(--radius-sm) 0 0",
            border: "none",
            padding: "10px 18px",
          }}
        >
          <User size={16} /> Health & Practice Profile
        </button>

        <button
          className="btn btn-sm"
          onClick={() => setActiveTab("notifications")}
          style={{
            background: activeTab === "notifications" ? "var(--color-primary)" : "none",
            color: activeTab === "notifications" ? "#fff" : "var(--color-text-muted)",
            borderRadius: "var(--radius-sm) var(--radius-sm) 0 0",
            border: "none",
            padding: "10px 18px",
          }}
        >
          <Bell size={16} /> Notifications
        </button>
      </div>

      {/* 1. BOOKINGS TAB */}
      {activeTab === "bookings" && (
        <div>
          {/* Filter Pills */}
          <div style={{ display: "flex", gap: "8px", marginBottom: "20px", flexWrap: "wrap" }}>
            {["ALL", "PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"].map((st) => (
              <button
                key={st}
                onClick={() => setBookingFilter(st)}
                style={{
                  padding: "6px 14px",
                  borderRadius: "var(--radius-full)",
                  border: `1px solid ${bookingFilter === st ? "var(--color-primary)" : "var(--color-border)"}`,
                  background: bookingFilter === st ? "var(--color-primary)" : "#fff",
                  color: bookingFilter === st ? "#fff" : "var(--color-text-main)",
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {st}
              </button>
            ))}
          </div>

          {loadingBookings ? (
            <LoadingSpinner message="Fetching your practice sessions..." />
          ) : bookings.length === 0 ? (
            <EmptyState
              title="No bookings in this category"
              description="Explore verified yoga masters in the marketplace and book your personalized session."
              action={{ label: "Find Instructors", onClick: () => window.location.hash = "#marketplace" }}
            />
          ) : (
            <div style={{ display: "grid", gap: "16px" }}>
              {bookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  onCancel={(b) => setActiveCancelBooking(b)}
                  onReschedule={(b) => setActiveRescheduleBooking(b)}
                  onReview={(b) => setActiveReviewBooking(b)}
                  onPay={(b) => setActivePaymentBooking(b)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. FAVORITES TAB */}
      {activeTab === "favorites" && (
        <div>
          {loadingFavorites ? (
            <LoadingSpinner message="Loading your saved instructors..." />
          ) : favorites.length === 0 ? (
            <EmptyState
              title="You haven't saved any instructors yet"
              description="Click the heart icon on any instructor card in the marketplace to bookmark them for easy booking."
              action={{ label: "Discover Teachers", onClick: () => window.location.hash = "#marketplace" }}
            />
          ) : (
            <div className="grid-3">
              {favorites.map((inst) => (
                <InstructorCard
                  key={inst.id}
                  instructor={inst}
                  onSelect={onSelectInstructor}
                  onBook={onBookInstructor}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. PROFILE TAB */}
      {activeTab === "profile" && (
        <div style={{ maxWidth: "680px" }}>
          <div className="card">
            <h3 style={{ fontSize: "1.25rem", marginBottom: "6px" }}>Health & Personal Practice Profile</h3>
            <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginBottom: "24px" }}>
              Instructors use these details before sessions to tailor postures, avoid injuries, and align with your wellness goals.
            </p>

            {profileSuccessMsg && (
              <div style={{ padding: "12px", backgroundColor: "var(--color-success-bg)", color: "var(--color-success)", borderRadius: "var(--radius-md)", fontSize: "0.875rem", marginBottom: "20px", display: "flex", alignItems: "center", gap: "8px" }}>
                <Check size={16} /> {profileSuccessMsg}
              </div>
            )}

            <form onSubmit={handleSaveProfile}>
              <div className="form-group">
                <label className="form-label">Existing Health & Medical Conditions</label>
                <textarea
                  className="form-textarea"
                  placeholder="E.g. Lower back stiffness, cervical spondylosis, hypertension, asthma, pregnancy, knee surgery..."
                  value={healthConditions}
                  onChange={(e) => setHealthConditions(e.target.value)}
                  rows={3}
                />
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Yoga Experience Level</label>
                  <select
                    className="form-select"
                    value={yogaExperience}
                    onChange={(e) => setYogaExperience(e.target.value)}
                  >
                    <option value="">Select Level</option>
                    <option value="BEGINNER">Complete Beginner (First time)</option>
                    <option value="INTERMEDIATE">Intermediate (Practicing 1-2 yrs)</option>
                    <option value="ADVANCED">Advanced Practitioner (3+ yrs)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Preferred Session Mode</label>
                  <select
                    className="form-select"
                    value={preferredSessionType}
                    onChange={(e) => setPreferredSessionType(e.target.value)}
                  >
                    <option value="ONLINE">Online 1-on-1 (Video Call)</option>
                    <option value="OFFLINE">In-Studio / In-Person</option>
                    <option value="HYBRID">Hybrid</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Primary Fitness & Wellness Goals</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="E.g. Flexibility, stress reduction, core strength, mindfulness & meditation"
                  value={fitnessGoals}
                  onChange={(e) => setFitnessGoals(e.target.value)}
                />
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Emergency Contact Name</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="E.g. Priya Sharma (Spouse)"
                    value={emergencyContactName}
                    onChange={(e) => setEmergencyContactName(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Emergency Contact Phone</label>
                  <input
                    type="tel"
                    className="form-input"
                    placeholder="+91 98765 43210"
                    value={emergencyContactPhone}
                    onChange={(e) => setEmergencyContactPhone(e.target.value)}
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary" disabled={savingProfile} style={{ marginTop: "14px" }}>
                {savingProfile ? "Saving..." : "Update Health Profile"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 4. NOTIFICATIONS TAB */}
      {activeTab === "notifications" && (
        <div style={{ maxWidth: "680px" }}>
          <div className="card">
            <h3 style={{ fontSize: "1.25rem", marginBottom: "16px" }}>Notification Log</h3>
            {loadingNotifications ? (
              <LoadingSpinner message="Loading notifications..." />
            ) : notifications.length === 0 ? (
              <EmptyState title="No notifications" description="You're all caught up with your schedule." />
            ) : (
              <div style={{ display: "grid", gap: "12px" }}>
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      padding: "14px 18px",
                      borderRadius: "var(--radius-md)",
                      backgroundColor: n.is_read ? "var(--color-bg-main)" : "rgba(195, 161, 94, 0.1)",
                      border: "1px solid var(--color-border-light)",
                    }}
                  >
                    <div style={{ fontWeight: 700, color: "var(--color-primary)", marginBottom: "4px" }}>{n.title}</div>
                    <p style={{ fontSize: "0.875rem", color: "var(--color-text-muted)", margin: "0 0 6px" }}>{n.message}</p>
                    <span style={{ fontSize: "0.6875rem", color: "var(--color-text-light)" }}>
                      {new Date(n.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODALS */}
      {activeCancelBooking && (
        <CancelModal
          booking={activeCancelBooking}
          onClose={() => setActiveCancelBooking(null)}
          onSuccess={() => { setActiveCancelBooking(null); fetchBookings(); }}
        />
      )}

      {activeRescheduleBooking && (
        <RescheduleModal
          booking={activeRescheduleBooking}
          onClose={() => setActiveRescheduleBooking(null)}
          onSuccess={() => { setActiveRescheduleBooking(null); fetchBookings(); }}
        />
      )}

      {activeReviewBooking && (
        <ReviewModal
          booking={activeReviewBooking}
          onClose={() => setActiveReviewBooking(null)}
          onSuccess={() => { setActiveReviewBooking(null); fetchBookings(); }}
        />
      )}

      {activePaymentBooking && (
        <PaymentModal
          booking={activePaymentBooking}
          onClose={() => setActivePaymentBooking(null)}
          onSuccess={() => { setActivePaymentBooking(null); fetchBookings(); }}
        />
      )}
    </div>
  );
};
