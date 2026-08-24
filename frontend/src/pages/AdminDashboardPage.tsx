import React, { useEffect, useState } from "react";
import { InstructorProfile, User, BookingSession, ReviewItem, CertificateItem } from "../types";
import { adminApi } from "../api";
import { StatusBadge, VerificationBadge, LoadingSpinner, EmptyState, ErrorAlert } from "../components/Common";
import { Shield, Users, Award, Calendar, Star, Check, X, Eye, EyeOff, Search } from "lucide-react";

export const AdminDashboardPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"instructors" | "users" | "bookings" | "reviews">("instructors");

  // State collections
  const [instructors, setInstructors] = useState<InstructorProfile[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [bookings, setBookings] = useState<BookingSession[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Filter
  const [search, setSearch] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [instRes, usersRes, bookRes, revRes] = await Promise.all([
        adminApi.getInstructors().catch(() => ({ data: [] })),
        adminApi.getUsers().catch(() => ({ data: [] })),
        adminApi.getBookings().catch(() => ({ data: [] })),
        adminApi.getReviews().catch(() => ({ data: [] })),
      ]);
      setInstructors(instRes.data || []);
      setUsers(usersRes.data || []);
      setBookings(bookRes.data || []);
      setReviews(revRes.data || []);
    } catch (err: any) {
      setError(err.message || "Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Admin Actions
  const handleToggleInstructorStatus = async (instructorId: string, currentStatus?: string) => {
    const newStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    if (!confirm(`Are you sure you want to change instructor status to ${newStatus}?`)) return;

    try {
      await adminApi.updateInstructorStatus(instructorId, { account_status: newStatus });
      setInstructors((prev) =>
        prev.map((inst) =>
          inst.id === instructorId
            ? { ...inst, user: { ...inst.user!, account_status: newStatus as any } }
            : inst
        )
      );
    } catch (e: any) {
      alert(e.message || "Action failed.");
    }
  };

  const handleVerifyInstructor = async (instructorId: string, verified: boolean) => {
    const level = verified ? "VERIFIED" : "UNVERIFIED";
    try {
      await adminApi.updateInstructorVerification(instructorId, { verified, verification_level: level });
      setInstructors((prev) =>
        prev.map((inst) =>
          inst.id === instructorId
            ? { ...inst, verified, verification_level: level as any }
            : inst
        )
      );
    } catch (e: any) {
      alert(e.message || "Action failed.");
    }
  };

  const handleVerifyCert = async (certId: string, status: "APPROVED" | "REJECTED") => {
    try {
      await adminApi.verifyCertificate(certId, { verification_status: status });
      alert(`Certificate marked as ${status}`);
      loadData();
    } catch (e: any) {
      alert(e.message || "Action failed.");
    }
  };

  const handleModerateReview = async (reviewId: string, status: "VISIBLE" | "HIDDEN") => {
    try {
      await adminApi.moderateReview(reviewId, status);
      setReviews((prev) =>
        prev.map((r) => (r.id === reviewId ? { ...r, review_status: status as any } : r))
      );
    } catch (e: any) {
      alert(e.message || "Action failed.");
    }
  };

  return (
    <div className="container" style={{ padding: "40px 24px" }}>
      {/* Header Banner */}
      <div
        style={{
          background: "linear-gradient(135deg, #0d2420 0%, #15352f 100%)",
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
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
            <Shield size={18} color="var(--color-accent)" />
            <span className="badge badge-accent" style={{ background: "rgba(195, 161, 94, 0.2)", color: "#c3a15e" }}>
              Administrator Control Center
            </span>
          </div>
          <h1 className="serif" style={{ color: "#fff", fontSize: "2rem", margin: "4px 0" }}>
            Marketplace Management
          </h1>
          <p style={{ color: "var(--color-text-light)", fontSize: "0.9375rem", margin: 0 }}>
            Audit and moderate instructors, verify credentials, review users, and manage platform bookings.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          borderBottom: "1px solid var(--color-border)",
          marginBottom: "30px",
          overflowX: "auto",
        }}
      >
        {[
          ["instructors", `Instructors (${instructors.length})`, Award],
          ["users", `Users (${users.length})`, Users],
          ["bookings", `All Bookings (${bookings.length})`, Calendar],
          ["reviews", `Reviews (${reviews.length})`, Star],
        ].map(([id, label, Icon]: any) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            style={{
              background: activeTab === id ? "var(--color-primary)" : "none",
              color: activeTab === id ? "#fff" : "var(--color-text-muted)",
              borderRadius: "var(--radius-sm) var(--radius-sm) 0 0",
              border: "none",
              padding: "10px 18px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontWeight: 600,
              fontSize: "0.875rem",
              cursor: "pointer",
            }}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner message="Fetching platform administration data..." />
      ) : error ? (
        <ErrorAlert message={error} onRetry={loadData} />
      ) : (
        <>
          {/* TAB 1: INSTRUCTORS */}
          {activeTab === "instructors" && (
            <div className="card">
              <h3 style={{ fontSize: "1.25rem", marginBottom: "16px" }}>Registered Instructors & Verification Status</h3>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
                  <thead>
                    <tr style={{ borderBottom: "2px solid var(--color-border)", textAlign: "left" }}>
                      <th style={{ padding: "12px 10px" }}>Instructor</th>
                      <th style={{ padding: "12px 10px" }}>Location</th>
                      <th style={{ padding: "12px 10px" }}>Completion</th>
                      <th style={{ padding: "12px 10px" }}>Account Status</th>
                      <th style={{ padding: "12px 10px" }}>Verification</th>
                      <th style={{ padding: "12px 10px", textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {instructors.map((inst) => (
                      <tr key={inst.id} style={{ borderBottom: "1px solid var(--color-border-light)" }}>
                        <td style={{ padding: "14px 10px" }}>
                          <strong>{inst.user?.full_name || "Instructor"}</strong>
                          <div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>{inst.user?.email}</div>
                        </td>
                        <td style={{ padding: "14px 10px" }}>{inst.city || "—"}, {inst.country || "India"}</td>
                        <td style={{ padding: "14px 10px" }}>
                          <strong>{inst.profile_completion || 0}%</strong>
                        </td>
                        <td style={{ padding: "14px 10px" }}>
                          <StatusBadge status={inst.user?.account_status || "PENDING"} />
                        </td>
                        <td style={{ padding: "14px 10px" }}>
                          <VerificationBadge verified={inst.verified} level={inst.verification_level} />
                        </td>
                        <td style={{ padding: "14px 10px", textAlign: "right" }}>
                          <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end" }}>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleToggleInstructorStatus(inst.id, inst.user?.account_status)}
                            >
                              {inst.user?.account_status === "ACTIVE" ? "Suspend" : "Activate"}
                            </button>
                            <button
                              className={`btn btn-sm ${inst.verified ? "btn-secondary" : "btn-primary"}`}
                              onClick={() => handleVerifyInstructor(inst.id, !inst.verified)}
                            >
                              {inst.verified ? "Revoke Verification" : "Verify Guru"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: USERS */}
          {activeTab === "users" && (
            <div className="card">
              <h3 style={{ fontSize: "1.25rem", marginBottom: "16px" }}>Platform Users ({users.length})</h3>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
                  <thead>
                    <tr style={{ borderBottom: "2px solid var(--color-border)", textAlign: "left" }}>
                      <th style={{ padding: "12px 10px" }}>Full Name</th>
                      <th style={{ padding: "12px 10px" }}>Email</th>
                      <th style={{ padding: "12px 10px" }}>Role</th>
                      <th style={{ padding: "12px 10px" }}>Status</th>
                      <th style={{ padding: "12px 10px" }}>Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} style={{ borderBottom: "1px solid var(--color-border-light)" }}>
                        <td style={{ padding: "12px 10px", fontWeight: 600 }}>{u.full_name}</td>
                        <td style={{ padding: "12px 10px", color: "var(--color-text-muted)" }}>{u.email}</td>
                        <td style={{ padding: "12px 10px" }}>
                          <span className={`badge ${u.role === "ADMIN" ? "badge-accent" : u.role === "INSTRUCTOR" ? "badge-info" : "badge-neutral"}`}>
                            {u.role}
                          </span>
                        </td>
                        <td style={{ padding: "12px 10px" }}>
                          <StatusBadge status={u.account_status || "ACTIVE"} />
                        </td>
                        <td style={{ padding: "12px 10px", color: "var(--color-text-light)" }}>
                          {new Date(u.created_at || "").toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: BOOKINGS */}
          {activeTab === "bookings" && (
            <div className="card">
              <h3 style={{ fontSize: "1.25rem", marginBottom: "16px" }}>Marketplace Sessions Log ({bookings.length})</h3>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
                  <thead>
                    <tr style={{ borderBottom: "2px solid var(--color-border)", textAlign: "left" }}>
                      <th style={{ padding: "12px 10px" }}>Session Title</th>
                      <th style={{ padding: "12px 10px" }}>Date & Time</th>
                      <th style={{ padding: "12px 10px" }}>Student</th>
                      <th style={{ padding: "12px 10px" }}>Instructor</th>
                      <th style={{ padding: "12px 10px" }}>Fee</th>
                      <th style={{ padding: "12px 10px" }}>Session Status</th>
                      <th style={{ padding: "12px 10px" }}>Payment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.id} style={{ borderBottom: "1px solid var(--color-border-light)" }}>
                        <td style={{ padding: "12px 10px", fontWeight: 700 }}>{b.session_title}</td>
                        <td style={{ padding: "12px 10px" }}>
                          {new Date(b.session_date).toLocaleDateString()} ({typeof b.start_time === "string" ? b.start_time.slice(0, 5) : ""})
                        </td>
                        <td style={{ padding: "12px 10px" }}>{b.clients?.users?.full_name || "Student"}</td>
                        <td style={{ padding: "12px 10px" }}>{b.instructors?.users_instructors_user_idTousers?.full_name || "Instructor"}</td>
                        <td style={{ padding: "12px 10px", fontWeight: 600 }}>₹{Number(b.session_fee || 0).toLocaleString()}</td>
                        <td style={{ padding: "12px 10px" }}><StatusBadge status={b.session_status} /></td>
                        <td style={{ padding: "12px 10px" }}><StatusBadge status={b.payment_status || "PENDING"} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: REVIEWS MODERATION */}
          {activeTab === "reviews" && (
            <div className="card">
              <h3 style={{ fontSize: "1.25rem", marginBottom: "16px" }}>Practitioner Reviews Moderation ({reviews.length})</h3>
              <div style={{ display: "grid", gap: "16px" }}>
                {reviews.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      padding: "16px",
                      borderRadius: "var(--radius-md)",
                      backgroundColor: "var(--color-bg-main)",
                      border: "1px solid var(--color-border-light)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: "16px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                        <span style={{ fontWeight: 700 }}>★ {r.rating}</span>
                        {r.review_title && <strong>— {r.review_title}</strong>}
                        <span className={`badge ${r.review_status === "VISIBLE" ? "badge-success" : "badge-error"}`}>
                          {r.review_status}
                        </span>
                      </div>
                      <p style={{ fontSize: "0.875rem", color: "var(--color-text-muted)", margin: "0 0 6px" }}>
                        {r.review}
                      </p>
                      <div style={{ fontSize: "0.75rem", color: "var(--color-text-light)" }}>
                        By {r.reviewer?.full_name || (r as any).clients?.users?.full_name || "Student"} on {new Date(r.created_at || "").toLocaleDateString()}
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "8px" }}>
                      {r.review_status === "VISIBLE" ? (
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleModerateReview(r.id, "HIDDEN")}
                        >
                          <EyeOff size={14} /> Hide Review
                        </button>
                      ) : (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => handleModerateReview(r.id, "VISIBLE")}
                        >
                          <Eye size={14} /> Publish Review
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
