import React, { useEffect, useState } from "react";
import { InstructorProfile } from "../types";
import { instructorsApi } from "../api";
import { InstructorCard } from "../components/InstructorCard";
import { LoadingSpinner } from "../components/Common";
import {
  Search,
  Sparkles,
  ShieldCheck,
  CalendarCheck,
  HeartHandshake,
  ArrowRight,
  CheckCircle,
  Video,
  Award,
} from "lucide-react";

interface HomePageProps {
  navigate: (path: string) => void;
  onSelectInstructor: (instructor: InstructorProfile) => void;
  onBookInstructor: (instructor: InstructorProfile) => void;
  openAuthModal: (mode: "login" | "register") => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  navigate,
  onSelectInstructor,
  onBookInstructor,
  openAuthModal,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [featuredInstructors, setFeaturedInstructors] = useState<InstructorProfile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadFeatured = async () => {
      try {
        setIsLoading(true);
        const res = await instructorsApi.getPublicInstructors({ limit: 3 });
        setFeaturedInstructors(res.data || []);
      } catch (err) {
        console.error("Failed to load featured instructors:", err);
      } finally {
        setIsLoading(false);
      }
    };
    loadFeatured();
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`#marketplace?search=${encodeURIComponent(searchTerm)}`);
  };

  return (
    <div>
      {/* 1. HERO SECTION */}
      <section
        style={{
          background: "linear-gradient(180deg, #ffffff 0%, var(--color-bg-main) 100%)",
          padding: "70px 0 90px",
          borderBottom: "1px solid var(--color-border)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div className="container" style={{ position: "relative", zIndex: 2 }}>
          <div style={{ maxWidth: "840px", margin: "0 auto", textAlign: "center" }}>
            {/* Pill Tag */}
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "6px 16px",
                borderRadius: "var(--radius-full)",
                backgroundColor: "var(--color-accent-light)",
                color: "var(--color-primary)",
                fontSize: "0.8125rem",
                fontWeight: 700,
                marginBottom: "24px",
                border: "1px solid rgba(195, 161, 94, 0.3)",
              }}
            >
              <Sparkles size={14} color="var(--color-accent)" />
              <span>India's Premier Marketplace for Certified Yoga Masters</span>
            </div>

            {/* Headline */}
            <h1
              className="serif"
              style={{
                fontSize: "3.25rem",
                fontWeight: 700,
                color: "var(--color-primary)",
                lineHeight: "1.15",
                marginBottom: "20px",
              }}
            >
              Transform Your Body & Mind with Authentic Yoga Masters.
            </h1>

            {/* Subheading */}
            <p
              style={{
                fontSize: "1.125rem",
                color: "var(--color-text-muted)",
                lineHeight: "1.6",
                maxWidth: "680px",
                margin: "0 auto 36px",
              }}
            >
              Book personalized 1-on-1 private practice, therapeutic yoga for specific health conditions, and live online masterclasses from vetted, certified gurus.
            </p>

            {/* Search Bar Container */}
            <form
              onSubmit={handleHeroSearch}
              style={{
                backgroundColor: "#fff",
                padding: "8px",
                borderRadius: "var(--radius-lg)",
                boxShadow: "var(--shadow-lg)",
                border: "1px solid var(--color-border)",
                display: "flex",
                gap: "10px",
                alignItems: "center",
                maxWidth: "620px",
                margin: "0 auto 24px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flex: 1, paddingLeft: "14px" }}>
                <Search size={20} color="var(--color-accent)" />
                <input
                  type="text"
                  placeholder="Search by guru name, yoga style (Hatha, Vinyasa), or city..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{
                    border: "none",
                    outline: "none",
                    width: "100%",
                    fontSize: "0.9375rem",
                    color: "var(--color-primary)",
                  }}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-lg" style={{ padding: "12px 24px" }}>
                Find Masters
              </button>
            </form>

            {/* Quick tags */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", flexWrap: "wrap", fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
              <span>Popular:</span>
              {["Hatha Yoga", "Vinyasa Flow", "Therapeutic Back Care", "Pranayama", "Free Trials"].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => navigate(`#marketplace?search=${encodeURIComponent(tag)}`)}
                  style={{
                    background: "var(--color-bg-card)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "var(--radius-full)",
                    padding: "3px 10px",
                    fontSize: "0.75rem",
                    cursor: "pointer",
                    color: "var(--color-primary)",
                  }}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. VALUE PILLARS */}
      <section style={{ padding: "80px 0", backgroundColor: "#fff", borderBottom: "1px solid var(--color-border)" }}>
        <div className="container">
          <div style={{ textAlign: "center", maxWidth: "600px", margin: "0 auto 50px" }}>
            <h2 className="serif" style={{ fontSize: "2rem", marginBottom: "12px" }}>Why Practice with Yogasphere</h2>
            <p style={{ color: "var(--color-text-muted)", fontSize: "0.9375rem" }}>
              Experience the depth of authentic yogic traditions combined with modern convenience.
            </p>
          </div>

          <div className="grid-3">
            <div className="card" style={{ textAlign: "center", padding: "34px 24px" }}>
              <div
                style={{
                  width: "56px",
                  height: "56px",
                  borderRadius: "16px",
                  backgroundColor: "var(--color-accent-light)",
                  color: "var(--color-accent-hover)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 20px",
                }}
              >
                <ShieldCheck size={28} />
              </div>
              <h3 style={{ fontSize: "1.25rem", marginBottom: "10px" }}>100% Vetted & Verified</h3>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem", lineHeight: "1.6" }}>
                Every teacher's certifications, lineage, and teaching background undergo manual administrator verification.
              </p>
            </div>

            <div className="card" style={{ textAlign: "center", padding: "34px 24px" }}>
              <div
                style={{
                  width: "56px",
                  height: "56px",
                  borderRadius: "16px",
                  backgroundColor: "var(--color-bg-alt)",
                  color: "var(--color-primary)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 20px",
                }}
              >
                <CalendarCheck size={28} />
              </div>
              <h3 style={{ fontSize: "1.25rem", marginBottom: "10px" }}>Real-Time Booking & Protection</h3>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem", lineHeight: "1.6" }}>
                Authoritative server-side pricing, zero double-booking concurrency protection, and instant confirmation.
              </p>
            </div>

            <div className="card" style={{ textAlign: "center", padding: "34px 24px" }}>
              <div
                style={{
                  width: "56px",
                  height: "56px",
                  borderRadius: "16px",
                  backgroundColor: "var(--color-success-bg)",
                  color: "var(--color-success)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 20px",
                }}
              >
                <HeartHandshake size={28} />
              </div>
              <h3 style={{ fontSize: "1.25rem", marginBottom: "10px" }}>Personalized Health Focus</h3>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem", lineHeight: "1.6" }}>
                Filter instructors specializing in specific health conditions, posture alignment, stress, and prenatal yoga.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. FEATURED INSTRUCTORS */}
      <section style={{ padding: "80px 0", backgroundColor: "var(--color-bg-main)" }}>
        <div className="container">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "40px", flexWrap: "wrap", gap: "16px" }}>
            <div>
              <span className="badge badge-accent" style={{ marginBottom: "8px" }}>Featured Gurus</span>
              <h2 className="serif" style={{ fontSize: "2rem", margin: 0 }}>Meet Top-Rated Instructors</h2>
            </div>
            <button
              className="btn btn-secondary"
              onClick={() => navigate("#marketplace")}
              style={{ display: "flex", alignItems: "center", gap: "6px" }}
            >
              Explore All Instructors <ArrowRight size={16} />
            </button>
          </div>

          {isLoading ? (
            <LoadingSpinner message="Fetching featured yoga masters..." />
          ) : (
            <div className="grid-3">
              {featuredInstructors.map((instructor) => (
                <InstructorCard
                  key={instructor.id}
                  instructor={instructor}
                  onSelect={onSelectInstructor}
                  onBook={onBookInstructor}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. HOW IT WORKS */}
      <section style={{ padding: "80px 0", backgroundColor: "#fff", borderTop: "1px solid var(--color-border)" }}>
        <div className="container">
          <div style={{ textAlign: "center", maxWidth: "600px", margin: "0 auto 50px" }}>
            <span className="badge badge-neutral" style={{ marginBottom: "8px" }}>Simple 3-Step Journey</span>
            <h2 className="serif" style={{ fontSize: "2rem" }}>How Yogasphere Works</h2>
          </div>

          <div className="grid-3" style={{ position: "relative" }}>
            <div style={{ padding: "20px", textAlign: "center" }}>
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "50%",
                  backgroundColor: "var(--color-primary)",
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1.25rem",
                  fontWeight: 800,
                  margin: "0 auto 16px",
                }}
              >
                1
              </div>
              <h3 style={{ fontSize: "1.125rem", marginBottom: "8px" }}>Discover Master Gurus</h3>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}>
                Filter by yoga style, teaching mode, experience, rate, and health specializations.
              </p>
            </div>

            <div style={{ padding: "20px", textAlign: "center" }}>
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "50%",
                  backgroundColor: "var(--color-accent)",
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1.25rem",
                  fontWeight: 800,
                  margin: "0 auto 16px",
                }}
              >
                2
              </div>
              <h3 style={{ fontSize: "1.125rem", marginBottom: "8px" }}>Pick Your Time Slot</h3>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}>
                Select an open availability window with conflict-free instant slot reservation.
              </p>
            </div>

            <div style={{ padding: "20px", textAlign: "center" }}>
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "50%",
                  backgroundColor: "var(--color-primary-light)",
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1.25rem",
                  fontWeight: 800,
                  margin: "0 auto 16px",
                }}
              >
                3
              </div>
              <h3 style={{ fontSize: "1.125rem", marginBottom: "8px" }}>Practice & Transform</h3>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}>
                Enjoy 1-on-1 private practice, track your sessions, and review your teacher.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. INSTRUCTOR CTA */}
      <section
        style={{
          background: "linear-gradient(135deg, var(--color-primary-dark) 0%, var(--color-primary) 100%)",
          color: "#fff",
          padding: "80px 0",
          textAlign: "center",
        }}
      >
        <div className="container" style={{ maxWidth: "700px" }}>
          <span className="badge badge-accent" style={{ background: "rgba(195, 161, 94, 0.2)", color: "#c3a15e", marginBottom: "16px" }}>
            For Certified Yoga Teachers
          </span>
          <h2 className="serif" style={{ color: "#fff", fontSize: "2.5rem", marginBottom: "16px" }}>
            Share Your Lineage with Global Practitioners
          </h2>
          <p style={{ color: "var(--color-text-light)", fontSize: "1.0625rem", lineHeight: "1.6", marginBottom: "32px" }}>
            Build your independent practice. Manage your availability schedule, accept bookings, showcase verified certificates, and receive direct client payouts.
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: "16px" }}>
            <button
              className="btn btn-accent btn-lg"
              onClick={() => openAuthModal("register")}
            >
              Join as Yoga Instructor
            </button>
            <button
              className="btn btn-outline btn-lg"
              style={{ color: "#fff", borderColor: "rgba(255, 255, 255, 0.4)" }}
              onClick={() => navigate("#api-console")}
            >
              Try API Tester
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
