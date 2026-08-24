import React, { useEffect, useState } from "react";
import {
  InstructorProfile,
  BookingSession,
  YogaStyle,
  ServiceItem,
  ConditionItem,
  LanguageItem,
  CertificateItem,
  GalleryItem,
  AvailabilitySlot,
  InstructorPayout,
} from "../types";
import { instructorsApi, catalogApi, paymentsApi, bookingsApi } from "../api";
import { BookingCard } from "../components/BookingCard";
import { FileUploader } from "../components/FileUploader";
import { AvailabilityEditor } from "../components/AvailabilityEditor";
import { VerificationBadge, StatusBadge, LoadingSpinner, EmptyState, ErrorAlert } from "../components/Common";
import {
  Layers,
  User,
  Award,
  Image as ImageIcon,
  Clock,
  Calendar,
  DollarSign,
  CheckCircle,
  Plus,
  Trash2,
  AlertCircle,
  Sparkles,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";

export const InstructorDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<
    "overview" | "profile" | "specializations" | "languages" | "certificates" | "gallery" | "availability" | "bookings" | "payouts"
  >("overview");

  // Profile data
  const [profile, setProfile] = useState<InstructorProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form edit states
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [experienceYears, setExperienceYears] = useState<number | string>("");
  const [hourlyRate, setHourlyRate] = useState<number | string>("");
  const [trialPrice, setTrialPrice] = useState<number | string>("");
  const [offersFreeTrial, setOffersFreeTrial] = useState(false);
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("India");
  const [teachingMode, setTeachingMode] = useState<"ONLINE" | "OFFLINE" | "HYBRID">("ONLINE");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaveSuccess, setProfileSaveSuccess] = useState(false);

  // Catalog master data
  const [allStyles, setAllStyles] = useState<YogaStyle[]>([]);
  const [allServices, setAllServices] = useState<ServiceItem[]>([]);
  const [allConditions, setAllConditions] = useState<ConditionItem[]>([]);
  const [allLanguages, setAllLanguages] = useState<LanguageItem[]>([]);

  // Selected IDs
  const [selectedStyleIds, setSelectedStyleIds] = useState<number[]>([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState<number[]>([]);
  const [selectedConditionItems, setSelectedConditionItems] = useState<Array<{ id: number; years_experience?: number }>>([]);
  const [selectedLanguageIds, setSelectedLanguageIds] = useState<number[]>([]);

  // Certificates & Gallery
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [certName, setCertName] = useState("");
  const [certOrg, setCertOrg] = useState("Yoga Alliance");
  const [certFile, setCertFile] = useState<File | null>(null);
  const [uploadingCert, setUploadingCert] = useState(false);

  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [galleryCaption, setGalleryCaption] = useState("");
  const [galleryFile, setGalleryFile] = useState<File | null>(null);
  const [uploadingGallery, setUploadingGallery] = useState(false);

  // Availability & Bookings & Payouts
  const [availabilitySlots, setAvailabilitySlots] = useState<AvailabilitySlot[]>([]);
  const [bookings, setBookings] = useState<BookingSession[]>([]);
  const [payouts, setPayouts] = useState<InstructorPayout[]>([]);

  // Load instructor profile and all related modules
  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError(null);

      const [profRes, stylesRes, srvRes, condRes, langRes] = await Promise.all([
        instructorsApi.getMyProfile(),
        catalogApi.getYogaStyles(),
        catalogApi.getServices(),
        catalogApi.getConditions(),
        catalogApi.getLanguages(),
      ]);

      const p = profRes.data || (profRes as any);
      setProfile(p);
      setAllStyles(stylesRes.data || []);
      setAllServices(srvRes.data || []);
      setConditionsFromProfile(p, condRes.data || []);
      setAllLanguages(langRes.data || []);

      if (p) {
        setHeadline(p.headline || "");
        setBio(p.bio || "");
        setExperienceYears(p.experience_years ?? "");
        setHourlyRate(p.hourly_rate ?? "");
        setTrialPrice(p.trial_session_price ?? "");
        setOffersFreeTrial(Boolean(p.offers_free_trial));
        setCity(p.city || "");
        setCountry(p.country || "India");
        setTeachingMode(p.teaching_mode || "ONLINE");
        setSelectedStyleIds((p.yoga_styles || []).map((s: any) => s.id));
        setSelectedServiceIds((p.services || []).map((s: any) => s.id));
        setSelectedLanguageIds((p.languages || []).map((l: any) => l.id));
        setCertificates(p.certificates || []);
        setGallery(p.gallery || []);
        setAvailabilitySlots(p.availability || []);
      }

      // Load bookings & payouts in parallel
      const [bookingsRes, payoutsRes] = await Promise.all([
        instructorsApi.getMyBookings().catch(() => ({ data: [] })),
        paymentsApi.getInstructorPayouts().catch(() => ({ data: [] })),
      ]);
      setBookings(bookingsRes.data || []);
      setPayouts(payoutsRes.data || []);
    } catch (err: any) {
      setError(err.message || "Failed to load instructor dashboard data.");
    } finally {
      setLoading(false);
    }
  };

  const setConditionsFromProfile = (p: any, allC: ConditionItem[]) => {
    setAllConditions(allC);
    if (p && p.conditions) {
      setSelectedConditionItems(
        p.conditions.map((c: any) => ({
          id: c.id,
          years_experience: c.years_experience || 1,
        }))
      );
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  // Profile Save
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      setProfileSaveSuccess(false);
      const res = await instructorsApi.updateMyProfile({
        headline: headline.trim() || undefined,
        bio: bio.trim() || undefined,
        experience_years: experienceYears !== "" ? Number(experienceYears) : undefined,
        hourly_rate: hourlyRate !== "" ? Number(hourlyRate) : undefined,
        trial_session_price: trialPrice !== "" ? Number(trialPrice) : undefined,
        offers_free_trial: offersFreeTrial,
        city: city.trim() || undefined,
        country: country.trim() || undefined,
        teaching_mode: teachingMode,
      });
      setProfile(res.data || (res as any));
      setProfileSaveSuccess(true);
    } catch (e: any) {
      alert(e.message || "Failed to save profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  // Specializations Save
  const handleSaveSpecializations = async () => {
    try {
      await instructorsApi.updateMySpecializations({
        yoga_style_ids: selectedStyleIds,
        service_ids: selectedServiceIds,
        condition_ids: selectedConditionItems,
      });
      alert("Specializations & styles updated!");
      loadDashboard();
    } catch (e: any) {
      alert(e.message || "Failed to update specializations.");
    }
  };

  // Languages Save
  const handleSaveLanguages = async () => {
    try {
      await instructorsApi.updateMyLanguages({ language_ids: selectedLanguageIds });
      alert("Spoken languages updated!");
      loadDashboard();
    } catch (e: any) {
      alert(e.message || "Failed to update languages.");
    }
  };

  // Upload Certificate
  const handleUploadCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certFile || !certName.trim()) {
      alert("Please enter certificate title and attach a document.");
      return;
    }

    try {
      setUploadingCert(true);
      const formData = new FormData();
      formData.append("certificate_name", certName.trim());
      formData.append("issuing_organization", certOrg.trim());
      formData.append("certificate", certFile);

      const res = await instructorsApi.uploadCertificate(formData);
      const newCert = res.data || (res as any);
      setCertificates((prev) => [newCert, ...prev]);
      setCertName("");
      setCertFile(null);
      alert("Certificate uploaded! Under administrator review.");
    } catch (e: any) {
      alert(e.message || "Failed to upload certificate.");
    } finally {
      setUploadingCert(false);
    }
  };

  // Delete Certificate
  const handleDeleteCertificate = async (id: string) => {
    if (!confirm("Are you sure you want to remove this certificate?")) return;
    try {
      await instructorsApi.deleteCertificate(id);
      setCertificates((prev) => prev.filter((c) => c.id !== id));
    } catch (e: any) {
      alert(e.message || "Failed to delete certificate.");
    }
  };

  // Upload Gallery Image
  const handleUploadGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!galleryFile) {
      alert("Please choose an image file.");
      return;
    }

    try {
      setUploadingGallery(true);
      const formData = new FormData();
      formData.append("caption", galleryCaption.trim());
      formData.append("image", galleryFile);

      const res = await instructorsApi.uploadGalleryImage(formData);
      const newImg = res.data || (res as any);
      setGallery((prev) => [newImg, ...prev]);
      setGalleryCaption("");
      setGalleryFile(null);
    } catch (e: any) {
      alert(e.message || "Failed to upload gallery image.");
    } finally {
      setUploadingGallery(false);
    }
  };

  // Delete Gallery Image
  const handleDeleteGallery = async (id: string) => {
    if (!confirm("Delete this gallery image?")) return;
    try {
      await instructorsApi.deleteGalleryImage(id);
      setGallery((prev) => prev.filter((g) => g.id !== id));
    } catch (e: any) {
      alert(e.message || "Failed to delete image.");
    }
  };

  // Availability Save
  const handleSaveAvailability = async (slots: AvailabilitySlot[]) => {
    const res = await instructorsApi.updateMyAvailability(slots);
    setAvailabilitySlots(res.data || slots);
  };

  // Booking Actions
  const handleAcceptBooking = async (id: string) => {
    try {
      await bookingsApi.acceptBooking(id);
      setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, session_status: "CONFIRMED" } : b)));
    } catch (e: any) {
      alert(e.message || "Failed to accept booking.");
    }
  };

  const handleRejectBooking = async (id: string) => {
    const reason = prompt("Enter reason for declining this request:");
    if (reason === null) return;
    try {
      await bookingsApi.rejectBooking(id, reason);
      setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, session_status: "CANCELLED" } : b)));
    } catch (e: any) {
      alert(e.message || "Failed to decline booking.");
    }
  };

  const handleCompleteBooking = async (id: string) => {
    try {
      await bookingsApi.completeBooking(id);
      setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, session_status: "COMPLETED" } : b)));
    } catch (e: any) {
      alert(e.message || "Failed to complete booking.");
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ padding: "60px 24px" }}>
        <LoadingSpinner message="Loading your instructor portal..." />
      </div>
    );
  }

  const completionScore = profile?.profile_completion ?? 0;

  return (
    <div className="container" style={{ padding: "40px 24px" }}>
      {/* Top Banner with Profile Completion */}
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
          gap: "20px",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
            <span className="badge badge-accent" style={{ background: "rgba(195, 161, 94, 0.2)", color: "#c3a15e" }}>
              Instructor Studio
            </span>
            <VerificationBadge verified={profile?.verified} level={profile?.verification_level} />
          </div>
          <h1 className="serif" style={{ color: "#fff", fontSize: "2rem", margin: "4px 0" }}>
            {user?.full_name || "Guru"} Dashboard
          </h1>
          <p style={{ color: "var(--color-text-light)", fontSize: "0.9375rem", margin: 0 }}>
            {profile?.headline || "Manage your yoga teaching practice, slots, credentials, and earnings."}
          </p>
        </div>

        {/* Server-derived Profile Completion Widget */}
        <div
          style={{
            backgroundColor: "rgba(255, 255, 255, 0.08)",
            padding: "16px 22px",
            borderRadius: "var(--radius-md)",
            border: "1px solid rgba(255, 255, 255, 0.15)",
            textAlign: "right",
            minWidth: "220px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
            <span style={{ fontSize: "0.8125rem", color: "var(--color-text-light)" }}>Profile Completion</span>
            <strong style={{ fontSize: "1.25rem", color: "#c3a15e" }}>{completionScore}%</strong>
          </div>
          <div style={{ height: "6px", backgroundColor: "rgba(255, 255, 255, 0.2)", borderRadius: "3px", overflow: "hidden" }}>
            <div
              style={{
                width: `${completionScore}%`,
                height: "100%",
                backgroundColor: completionScore > 80 ? "var(--color-success)" : "var(--color-accent)",
                borderRadius: "3px",
                transition: "width 0.4s ease",
              }}
            />
          </div>
          <small style={{ display: "block", fontSize: "0.6875rem", color: "var(--color-text-light)", marginTop: "6px" }}>
            * Authoritative backend scoring
          </small>
        </div>
      </div>

      {/* Tabs Bar */}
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
          ["overview", "Overview", Layers],
          ["profile", "Profile Editor", User],
          ["specializations", "Specializations", Award],
          ["languages", "Languages", Award],
          ["certificates", `Certificates (${certificates.length})`, Award],
          ["gallery", `Gallery (${gallery.length})`, ImageIcon],
          ["availability", "Weekly Schedule", Clock],
          ["bookings", `Bookings (${bookings.length})`, Calendar],
          ["payouts", "Earnings & Payouts", DollarSign],
        ].map(([id, label, Icon]: any) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            style={{
              background: activeTab === id ? "var(--color-primary)" : "none",
              color: activeTab === id ? "#fff" : "var(--color-text-muted)",
              borderRadius: "var(--radius-sm) var(--radius-sm) 0 0",
              border: "none",
              padding: "10px 16px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontWeight: 600,
              fontSize: "0.875rem",
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div>
          <div className="grid-3" style={{ marginBottom: "30px" }}>
            <div className="card">
              <span style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", textTransform: "uppercase" }}>Total Practice Sessions</span>
              <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--color-primary)", marginTop: "4px" }}>
                {bookings.length}
              </div>
            </div>
            <div className="card">
              <span style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", textTransform: "uppercase" }}>Average Student Rating</span>
              <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--color-accent)", marginTop: "4px" }}>
                ★ {Number(profile?.average_rating || 0).toFixed(1)}
              </div>
            </div>
            <div className="card">
              <span style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", textTransform: "uppercase" }}>Current Hourly Rate</span>
              <div style={{ fontSize: "2rem", fontWeight: 800, color: "var(--color-primary)", marginTop: "4px" }}>
                ₹{Number(profile?.hourly_rate || 0).toLocaleString()}
              </div>
            </div>
          </div>

          <h3 style={{ fontSize: "1.25rem", marginBottom: "16px" }}>Pending & Upcoming Sessions</h3>
          {bookings.length === 0 ? (
            <EmptyState title="No active booking requests" description="When practitioners request slots with you, they will appear here." />
          ) : (
            <div style={{ display: "grid", gap: "14px" }}>
              {bookings.slice(0, 5).map((b) => (
                <BookingCard
                  key={b.id}
                  booking={b}
                  onAccept={handleAcceptBooking}
                  onReject={handleRejectBooking}
                  onComplete={handleCompleteBooking}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PROFILE EDITOR */}
      {activeTab === "profile" && (
        <div style={{ maxWidth: "720px" }}>
          <div className="card">
            <h3 style={{ fontSize: "1.25rem", marginBottom: "6px" }}>Instructor Public Profile</h3>
            <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginBottom: "20px" }}>
              These details are displayed on your marketplace profile card and public guru page.
            </p>

            {profileSaveSuccess && (
              <div style={{ padding: "12px", backgroundColor: "var(--color-success-bg)", color: "var(--color-success)", borderRadius: "var(--radius-md)", fontSize: "0.875rem", marginBottom: "20px" }}>
                ✓ Profile saved and profile completion score updated!
              </div>
            )}

            <form onSubmit={handleSaveProfile}>
              <div className="form-group">
                <label className="form-label">Professional Headline</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="E.g. Ashtanga & Hatha Yoga Master | 10+ Years Lineage"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Teaching Philosophy & Bio</label>
                <textarea
                  className="form-textarea"
                  placeholder="Describe your training, traditional teachers, lineage, alignment focus, and student transformation journey..."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={5}
                />
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Years of Experience</label>
                  <input
                    type="number"
                    className="form-input"
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Hourly Session Fee (₹)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">City</label>
                  <input
                    type="text"
                    className="form-input"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Teaching Mode</label>
                  <select
                    className="form-select"
                    value={teachingMode}
                    onChange={(e) => setTeachingMode(e.target.value as any)}
                  >
                    <option value="ONLINE">Online 1-on-1 (Live Video)</option>
                    <option value="OFFLINE">Offline / In-Studio</option>
                    <option value="HYBRID">Hybrid (Both Online & Offline)</option>
                  </select>
                </div>
              </div>

              <div style={{ padding: "16px", backgroundColor: "var(--color-bg-main)", borderRadius: "var(--radius-md)", margin: "16px 0 24px" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={offersFreeTrial}
                    onChange={(e) => setOffersFreeTrial(e.target.checked)}
                    style={{ width: "18px", height: "18px", accentColor: "var(--color-accent)" }}
                  />
                  Offer complimentary free trial session to first-time students
                </label>
              </div>

              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                {savingProfile ? "Saving Profile..." : "Save Public Profile"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: SPECIALIZATIONS */}
      {activeTab === "specializations" && (
        <div style={{ maxWidth: "760px" }}>
          <div className="card">
            <h3 style={{ fontSize: "1.25rem", marginBottom: "6px" }}>Yoga Styles & Lineage</h3>
            <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginBottom: "16px" }}>
              Select all yoga traditions you are certified to teach.
            </p>

            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "30px" }}>
              {allStyles.map((s) => {
                const isSelected = selectedStyleIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedStyleIds((prev) =>
                        isSelected ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                      );
                    }}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "var(--radius-md)",
                      border: `1.5px solid ${isSelected ? "var(--color-primary)" : "var(--color-border)"}`,
                      backgroundColor: isSelected ? "var(--color-primary)" : "#fff",
                      color: isSelected ? "#fff" : "var(--color-text-main)",
                      fontSize: "0.875rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {isSelected ? "✓ " : "+ "} {s.style_name}
                  </button>
                );
              })}
            </div>

            <h3 style={{ fontSize: "1.25rem", marginBottom: "6px" }}>Health & Therapeutic Specializations</h3>
            <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginBottom: "16px" }}>
              Indicate specific health conditions you provide yoga therapy for.
            </p>

            <div style={{ display: "grid", gap: "10px", marginBottom: "30px" }}>
              {allConditions.map((c) => {
                const existing = selectedConditionItems.find((item) => item.id === c.id);
                return (
                  <div
                    key={c.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "10px 14px",
                      borderRadius: "var(--radius-sm)",
                      backgroundColor: existing ? "var(--color-accent-light)" : "var(--color-bg-main)",
                      border: "1px solid var(--color-border-light)",
                    }}
                  >
                    <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", fontSize: "0.875rem", fontWeight: 600 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(existing)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedConditionItems((prev) => [...prev, { id: c.id, years_experience: 1 }]);
                          } else {
                            setSelectedConditionItems((prev) => prev.filter((item) => item.id !== c.id));
                          }
                        }}
                      />
                      {c.condition_name}
                    </label>

                    {existing && (
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.8125rem" }}>
                        <span>Years Experience:</span>
                        <input
                          type="number"
                          value={existing.years_experience || 1}
                          min={1}
                          max={40}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10) || 1;
                            setSelectedConditionItems((prev) =>
                              prev.map((item) => (item.id === c.id ? { ...item, years_experience: val } : item))
                            );
                          }}
                          style={{ width: "60px", padding: "4px 8px", borderRadius: "4px", border: "1px solid #ccc" }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button type="button" className="btn btn-primary" onClick={handleSaveSpecializations}>
              Save Specializations
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: LANGUAGES */}
      {activeTab === "languages" && (
        <div style={{ maxWidth: "600px" }}>
          <div className="card">
            <h3 style={{ fontSize: "1.25rem", marginBottom: "6px" }}>Spoken Languages</h3>
            <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginBottom: "20px" }}>
              Select the languages you can conduct practice sessions in.
            </p>

            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "30px" }}>
              {allLanguages.map((l) => {
                const isSelected = selectedLanguageIds.includes(l.id);
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      setSelectedLanguageIds((prev) =>
                        isSelected ? prev.filter((id) => id !== l.id) : [...prev, l.id]
                      );
                    }}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "var(--radius-md)",
                      border: `1.5px solid ${isSelected ? "var(--color-primary)" : "var(--color-border)"}`,
                      backgroundColor: isSelected ? "var(--color-primary)" : "#fff",
                      color: isSelected ? "#fff" : "var(--color-text-main)",
                      fontSize: "0.875rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {isSelected ? "✓ " : "+ "} {l.language_name}
                  </button>
                );
              })}
            </div>

            <button type="button" className="btn btn-primary" onClick={handleSaveLanguages}>
              Save Spoken Languages
            </button>
          </div>
        </div>
      )}

      {/* TAB 5: CERTIFICATES */}
      {activeTab === "certificates" && (
        <div style={{ maxWidth: "760px" }}>
          {/* Upload Form */}
          <div className="card" style={{ marginBottom: "24px" }}>
            <h3 style={{ fontSize: "1.25rem", marginBottom: "6px" }}>Upload Teaching Certificate</h3>
            <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginBottom: "16px" }}>
              Upload your 200hr/500hr Yoga Alliance or university accreditation (PDF, JPEG, PNG, max 5MB).
            </p>

            <form onSubmit={handleUploadCertificate}>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Certificate Title</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="E.g. RYT-200 Hatha & Vinyasa"
                    value={certName}
                    onChange={(e) => setCertName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Issuing Body / Institution</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="E.g. Yoga Alliance, Rishikesh Yogpeeth"
                    value={certOrg}
                    onChange={(e) => setCertOrg(e.target.value)}
                  />
                </div>
              </div>

              <FileUploader
                accept="application/pdf,image/jpeg,image/png"
                maxSizeMB={5}
                label="Certificate Document"
                hint="Attach PDF or high-resolution photo of certificate"
                onFileSelect={(f) => setCertFile(f)}
              />

              <button type="submit" className="btn btn-primary" disabled={uploadingCert || !certFile}>
                {uploadingCert ? "Uploading to Cloud Storage..." : "Upload Certificate"}
              </button>
            </form>
          </div>

          {/* Certificate List */}
          <div className="card">
            <h3 style={{ fontSize: "1.25rem", marginBottom: "16px" }}>Uploaded Certificates ({certificates.length})</h3>
            {certificates.length === 0 ? (
              <EmptyState title="No certificates uploaded" description="Upload your teaching credentials to earn the Verified Guru badge." />
            ) : (
              <div style={{ display: "grid", gap: "12px" }}>
                {certificates.map((c) => (
                  <div
                    key={c.id}
                    style={{
                      padding: "16px",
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
                        {c.certificate_name}
                      </div>
                      <div style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
                        {c.issuing_organization || "Accredited Body"} · Uploaded on {new Date(c.created_at || "").toLocaleDateString()}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <StatusBadge status={c.verification_status || "PENDING"} />
                      <button
                        type="button"
                        onClick={() => handleDeleteCertificate(c.id)}
                        style={{ background: "none", border: "none", color: "var(--color-error)", cursor: "pointer" }}
                        title="Delete"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: GALLERY */}
      {activeTab === "gallery" && (
        <div style={{ maxWidth: "760px" }}>
          {/* Upload Form */}
          <div className="card" style={{ marginBottom: "24px" }}>
            <h3 style={{ fontSize: "1.25rem", marginBottom: "6px" }}>Add Studio & Asana Photos</h3>
            <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", marginBottom: "16px" }}>
              Upload JPEG, PNG, or WebP photos of your practice studio and posture demonstrations (max 5MB).
            </p>

            <form onSubmit={handleUploadGallery}>
              <div className="form-group">
                <label className="form-label">Photo Caption (Optional)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="E.g. Sunrise Vinyasa Flow on Rishikesh Ghats"
                  value={galleryCaption}
                  onChange={(e) => setGalleryCaption(e.target.value)}
                />
              </div>

              <FileUploader
                accept="image/jpeg,image/png,image/webp"
                maxSizeMB={5}
                label="Photo File"
                hint="High-resolution JPEG, PNG, or WebP"
                onFileSelect={(f) => setGalleryFile(f)}
              />

              <button type="submit" className="btn btn-primary" disabled={uploadingGallery || !galleryFile}>
                {uploadingGallery ? "Uploading Photo..." : "Add to Gallery"}
              </button>
            </form>
          </div>

          {/* Photos Grid */}
          <div className="card">
            <h3 style={{ fontSize: "1.25rem", marginBottom: "16px" }}>Gallery Photos ({gallery.length})</h3>
            {gallery.length === 0 ? (
              <EmptyState title="No gallery photos yet" description="Photos showcase your practice authenticity to prospective students." />
            ) : (
              <div className="grid-3" style={{ gap: "16px" }}>
                {gallery.map((img) => (
                  <div
                    key={img.id}
                    style={{
                      borderRadius: "var(--radius-md)",
                      overflow: "hidden",
                      border: "1px solid var(--color-border)",
                      position: "relative",
                      height: "180px",
                    }}
                  >
                    <img src={img.image_url} alt={img.caption || "Studio"} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    <button
                      type="button"
                      onClick={() => handleDeleteGallery(img.id)}
                      style={{
                        position: "absolute",
                        top: "8px",
                        right: "8px",
                        background: "rgba(211, 47, 47, 0.9)",
                        color: "#fff",
                        border: "none",
                        borderRadius: "50%",
                        width: "28px",
                        height: "28px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                      }}
                      title="Delete image"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 7: AVAILABILITY SCHEDULE */}
      {activeTab === "availability" && (
        <div style={{ maxWidth: "760px" }}>
          <AvailabilityEditor initialSlots={availabilitySlots} onSave={handleSaveAvailability} />
        </div>
      )}

      {/* TAB 8: BOOKINGS */}
      {activeTab === "bookings" && (
        <div>
          <h3 style={{ fontSize: "1.25rem", marginBottom: "16px" }}>Student Session Requests ({bookings.length})</h3>
          {bookings.length === 0 ? (
            <EmptyState title="No session bookings yet" description="Share your profile link with students to receive session requests." />
          ) : (
            <div style={{ display: "grid", gap: "14px" }}>
              {bookings.map((b) => (
                <BookingCard
                  key={b.id}
                  booking={b}
                  onAccept={handleAcceptBooking}
                  onReject={handleRejectBooking}
                  onComplete={handleCompleteBooking}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 9: PAYOUTS & EARNINGS */}
      {activeTab === "payouts" && (
        <div>
          <div className="grid-3" style={{ marginBottom: "24px" }}>
            <div className="card">
              <span style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", textTransform: "uppercase" }}>Completed Payouts</span>
              <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--color-success)", marginTop: "4px" }}>
                ₹{payouts.filter((p) => p.payout_status === "COMPLETED").reduce((acc, curr) => acc + Number(curr.payout_amount || 0), 0).toLocaleString()}
              </div>
            </div>
            <div className="card">
              <span style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", textTransform: "uppercase" }}>Pending Payouts</span>
              <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--color-accent)", marginTop: "4px" }}>
                ₹{payouts.filter((p) => p.payout_status === "PENDING").reduce((acc, curr) => acc + Number(curr.payout_amount || 0), 0).toLocaleString()}
              </div>
            </div>
            <div className="card">
              <span style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", textTransform: "uppercase" }}>Platform Commission</span>
              <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "var(--color-primary)", marginTop: "4px" }}>
                10%
              </div>
            </div>
          </div>

          <div className="card">
            <h3 style={{ fontSize: "1.25rem", marginBottom: "16px" }}>Payout Disbursement History</h3>
            {payouts.length === 0 ? (
              <EmptyState title="No payout history yet" description="Payouts are automatically logged as sessions are completed." />
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
                  <thead>
                    <tr style={{ borderBottom: "2px solid var(--color-border)", textAlign: "left" }}>
                      <th style={{ padding: "10px" }}>Payout ID</th>
                      <th style={{ padding: "10px" }}>Amount</th>
                      <th style={{ padding: "10px" }}>Status</th>
                      <th style={{ padding: "10px" }}>Reference</th>
                      <th style={{ padding: "10px" }}>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payouts.map((p) => (
                      <tr key={p.id} style={{ borderBottom: "1px solid var(--color-border-light)" }}>
                        <td style={{ padding: "12px 10px", fontFamily: "monospace" }}>{p.id.slice(0, 8)}...</td>
                        <td style={{ padding: "12px 10px", fontWeight: 700 }}>₹{Number(p.payout_amount).toLocaleString()}</td>
                        <td style={{ padding: "12px 10px" }}><StatusBadge status={p.payout_status} /></td>
                        <td style={{ padding: "12px 10px", color: "var(--color-text-muted)" }}>{p.transaction_reference || "Direct Bank"}</td>
                        <td style={{ padding: "12px 10px", color: "var(--color-text-muted)" }}>
                          {new Date(p.created_at || "").toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
