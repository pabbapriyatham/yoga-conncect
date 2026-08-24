import React from "react";
import { Sparkles, Shield, Heart, Award, ArrowRight } from "lucide-react";

export const Footer: React.FC<{ navigate: (path: string) => void }> = ({ navigate }) => {
  return (
    <footer
      style={{
        backgroundColor: "var(--color-primary-dark)",
        color: "#d9e8e1",
        paddingTop: "70px",
        paddingBottom: "40px",
        borderTop: "1px solid rgba(255, 255, 255, 0.08)",
        marginTop: "80px",
      }}
    >
      <div className="container">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1fr 1fr 1.5fr",
            gap: "40px",
            marginBottom: "50px",
          }}
          className="footer-grid"
        >
          {/* Col 1: Brand & Philosophy */}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "18px" }}>
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "10px",
                  background: "linear-gradient(135deg, #1e4a42, #c3a15e)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff",
                }}
              >
                <Sparkles size={18} />
              </div>
              <span style={{ fontSize: "1.375rem", fontWeight: 800, color: "#fff", letterSpacing: "-0.5px" }}>
                Yogasphere<span style={{ color: "var(--color-accent)" }}>.</span>
              </span>
            </div>
            <p style={{ color: "var(--color-text-light)", fontSize: "0.9375rem", lineHeight: "1.6", maxWidth: "340px", marginBottom: "20px" }}>
              Connecting dedicated practitioners with certified yoga gurus worldwide. Authentic lineage, tailored therapeutic wellness, and seamless booking.
            </p>
            <div style={{ display: "flex", gap: "12px" }}>
              <span className="badge badge-accent" style={{ background: "rgba(195, 161, 94, 0.15)", color: "#c3a15e" }}>
                <Shield size={12} /> Certified Teachers
              </span>
              <span className="badge badge-accent" style={{ background: "rgba(195, 161, 94, 0.15)", color: "#c3a15e" }}>
                <Heart size={12} /> Mindful Practice
              </span>
            </div>
          </div>

          {/* Col 2: Marketplace */}
          <div>
            <h4 style={{ color: "#fff", fontSize: "1rem", marginBottom: "20px", fontWeight: 700 }}>Marketplace</h4>
            <ul style={{ listStyle: "none", display: "grid", gap: "12px", fontSize: "0.875rem", padding: 0 }}>
              <li>
                <a href="#marketplace" onClick={(e) => { e.preventDefault(); navigate("#marketplace"); }} style={{ color: "#c9d7d2", transition: "color 0.15s" }}>
                  Find Instructors
                </a>
              </li>
              <li>
                <a href="#marketplace?teaching_mode=ONLINE" onClick={(e) => { e.preventDefault(); navigate("#marketplace?teaching_mode=ONLINE"); }} style={{ color: "#c9d7d2" }}>
                  Online 1-on-1 Sessions
                </a>
              </li>
              <li>
                <a href="#marketplace?teaching_mode=OFFLINE" onClick={(e) => { e.preventDefault(); navigate("#marketplace?teaching_mode=OFFLINE"); }} style={{ color: "#c9d7d2" }}>
                  In-Studio & Home Practice
                </a>
              </li>
              <li>
                <a href="#marketplace?style_id=1" onClick={(e) => { e.preventDefault(); navigate("#marketplace?style_id=1"); }} style={{ color: "#c9d7d2" }}>
                  Hatha & Vinyasa Flow
                </a>
              </li>
            </ul>
          </div>

          {/* Col 3: Community & Teachers */}
          <div>
            <h4 style={{ color: "#fff", fontSize: "1rem", marginBottom: "20px", fontWeight: 700 }}>Instructors</h4>
            <ul style={{ listStyle: "none", display: "grid", gap: "12px", fontSize: "0.875rem", padding: 0 }}>
              <li>
                <a href="#instructor/dashboard" onClick={(e) => { e.preventDefault(); navigate("#instructor/dashboard"); }} style={{ color: "#c9d7d2" }}>
                  Teacher Dashboard
                </a>
              </li>
              <li>
                <a href="#instructor/certificates" onClick={(e) => { e.preventDefault(); navigate("#instructor/certificates"); }} style={{ color: "#c9d7d2" }}>
                  Verification Center
                </a>
              </li>
              <li>
                <a href="#instructor/availability" onClick={(e) => { e.preventDefault(); navigate("#instructor/availability"); }} style={{ color: "#c9d7d2" }}>
                  Schedule Management
                </a>
              </li>
              <li>
                <a href="#api-console" onClick={(e) => { e.preventDefault(); navigate("#api-console"); }} style={{ color: "#c9d7d2" }}>
                  Direct API Console
                </a>
              </li>
            </ul>
          </div>

          {/* Col 4: Newsletter */}
          <div>
            <h4 style={{ color: "#fff", fontSize: "1rem", marginBottom: "16px", fontWeight: 700 }}>Stay Mindful</h4>
            <p style={{ color: "var(--color-text-light)", fontSize: "0.875rem", marginBottom: "14px" }}>
              Join our weekly wellness newsletter for practice guides and studio updates.
            </p>
            <div style={{ display: "flex", gap: "8px" }}>
              <input
                type="email"
                placeholder="Enter your email"
                style={{
                  padding: "10px 14px",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid rgba(255, 255, 255, 0.15)",
                  background: "rgba(255, 255, 255, 0.05)",
                  color: "#fff",
                  fontSize: "0.875rem",
                  width: "100%",
                }}
              />
              <button className="btn btn-accent btn-sm" style={{ padding: "0 16px" }}>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>

        <div
          style={{
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            paddingTop: "30px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "0.8125rem",
            color: "var(--color-text-light)",
            flexWrap: "wrap",
            gap: "14px",
          }}
        >
          <div>© {new Date().getFullYear()} Yogasphere Marketplace. All rights reserved.</div>
          <div style={{ display: "flex", gap: "20px" }}>
            <span>Privacy Policy</span>
            <span>Terms of Service</span>
            <span>Instructor Standards</span>
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .footer-grid { grid-template-columns: 1fr 1fr !important; }
        }
        @media (max-width: 600px) {
          .footer-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </footer>
  );
};
