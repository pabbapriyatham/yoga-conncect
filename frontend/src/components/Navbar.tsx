import React, { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { NotificationBell } from "./NotificationBell";
import {
  Menu,
  X,
  User,
  LogOut,
  Calendar,
  Heart,
  Shield,
  Layers,
  Search,
  Sparkles,
  Terminal,
} from "lucide-react";

interface NavbarProps {
  currentPath: string;
  navigate: (path: string) => void;
  openAuthModal: (mode: "login" | "register") => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentPath, navigate, openAuthModal }) => {
  const { user, role, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const getDashboardPath = () => {
    if (role === "ADMIN") return "#admin/dashboard";
    if (role === "INSTRUCTOR") return "#instructor/dashboard";
    return "#client/dashboard";
  };

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 900,
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        backdropFilter: "blur(10px)",
        borderBottom: "1px solid var(--color-border)",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <div className="container" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "76px" }}>
        {/* Brand Logo */}
        <div
          onClick={() => navigate("#home")}
          style={{
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <div
            style={{
              width: "40px",
              height: "40px",
              borderRadius: "12px",
              background: "linear-gradient(135deg, #15352f, #1e4a42)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#c3a15e",
              boxShadow: "0 4px 12px rgba(21, 53, 47, 0.2)",
            }}
          >
            <Sparkles size={20} />
          </div>
          <div>
            <span style={{ fontSize: "1.375rem", fontWeight: 800, color: "var(--color-primary)", letterSpacing: "-0.5px" }}>
              Yogasphere<span style={{ color: "var(--color-accent)" }}>.</span>
            </span>
            <small style={{ display: "block", fontSize: "0.625rem", textTransform: "uppercase", letterSpacing: "1.5px", color: "var(--color-text-muted)", marginTop: "-2px" }}>
              Wellness Marketplace
            </small>
          </div>
        </div>

        {/* Desktop Navigation Links */}
        <nav style={{ display: "flex", alignItems: "center", gap: "28px" }} className="desktop-nav">
          <a
            href="#home"
            onClick={(e) => { e.preventDefault(); navigate("#home"); }}
            style={{
              fontWeight: 600,
              fontSize: "0.9375rem",
              color: currentPath === "#home" ? "var(--color-accent)" : "var(--color-text-main)",
              transition: "color 0.15s ease",
            }}
          >
            Home
          </a>
          <a
            href="#marketplace"
            onClick={(e) => { e.preventDefault(); navigate("#marketplace"); }}
            style={{
              fontWeight: 600,
              fontSize: "0.9375rem",
              color: currentPath.startsWith("#marketplace") ? "var(--color-accent)" : "var(--color-text-main)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              transition: "color 0.15s ease",
            }}
          >
            <Search size={16} /> Find Instructors
          </a>
          <a
            href="#api-console"
            onClick={(e) => { e.preventDefault(); navigate("#api-console"); }}
            style={{
              fontWeight: 600,
              fontSize: "0.875rem",
              color: currentPath === "#api-console" ? "var(--color-accent)" : "var(--color-text-muted)",
              display: "flex",
              alignItems: "center",
              gap: "5px",
              padding: "4px 8px",
              borderRadius: "6px",
              background: "var(--color-bg-card-muted)",
            }}
          >
            <Terminal size={14} /> API Console
          </a>
        </nav>

        {/* Action Controls & User Section */}
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          {isAuthenticated ? (
            <>
              <NotificationBell />

              <div style={{ position: "relative" }}>
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    background: "var(--color-bg-main)",
                    border: "1px solid var(--color-border)",
                    padding: "6px 14px",
                    borderRadius: "var(--radius-full)",
                    cursor: "pointer",
                  }}
                >
                  <div
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "50%",
                      backgroundColor: "var(--color-primary)",
                      color: "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 700,
                      fontSize: "0.875rem",
                    }}
                  >
                    {user?.full_name?.charAt(0).toUpperCase() || "U"}
                  </div>
                  <div style={{ textAlign: "left" }}>
                    <div style={{ fontSize: "0.8125rem", fontWeight: 700, color: "var(--color-primary)", maxWidth: "110px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {user?.full_name?.split(" ")[0]}
                    </div>
                    <div style={{ fontSize: "0.6875rem", color: "var(--color-accent)", fontWeight: 700, textTransform: "uppercase" }}>
                      {role}
                    </div>
                  </div>
                </button>

                {userDropdownOpen && (
                  <div
                    style={{
                      position: "absolute",
                      top: "calc(100% + 8px)",
                      right: 0,
                      width: "220px",
                      backgroundColor: "#fff",
                      border: "1px solid var(--color-border)",
                      borderRadius: "var(--radius-md)",
                      boxShadow: "var(--shadow-lg)",
                      zIndex: 1000,
                      padding: "8px",
                    }}
                  >
                    <button
                      onClick={() => {
                        navigate(getDashboardPath());
                        setUserDropdownOpen(false);
                      }}
                      style={{
                        width: "100%",
                        padding: "10px 12px",
                        textAlign: "left",
                        background: "none",
                        border: "none",
                        borderRadius: "var(--radius-sm)",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        fontWeight: 600,
                        fontSize: "0.875rem",
                        color: "var(--color-primary)",
                      }}
                    >
                      <Layers size={16} /> My Dashboard
                    </button>

                    {role === "CLIENT" && (
                      <>
                        <button
                          onClick={() => {
                            navigate("#client/bookings");
                            setUserDropdownOpen(false);
                          }}
                          style={{
                            width: "100%",
                            padding: "10px 12px",
                            textAlign: "left",
                            background: "none",
                            border: "none",
                            borderRadius: "var(--radius-sm)",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                            fontSize: "0.875rem",
                            color: "var(--color-text-main)",
                          }}
                        >
                          <Calendar size={16} /> My Bookings
                        </button>
                        <button
                          onClick={() => {
                            navigate("#client/favorites");
                            setUserDropdownOpen(false);
                          }}
                          style={{
                            width: "100%",
                            padding: "10px 12px",
                            textAlign: "left",
                            background: "none",
                            border: "none",
                            borderRadius: "var(--radius-sm)",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                            fontSize: "0.875rem",
                            color: "var(--color-text-main)",
                          }}
                        >
                          <Heart size={16} /> Favorites
                        </button>
                      </>
                    )}

                    {role === "ADMIN" && (
                      <button
                        onClick={() => {
                          navigate("#admin/dashboard");
                          setUserDropdownOpen(false);
                        }}
                        style={{
                          width: "100%",
                          padding: "10px 12px",
                          textAlign: "left",
                          background: "none",
                          border: "none",
                          borderRadius: "var(--radius-sm)",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          fontSize: "0.875rem",
                          color: "var(--color-text-main)",
                        }}
                      >
                        <Shield size={16} /> Admin Portal
                      </button>
                    )}

                    <div style={{ height: "1px", backgroundColor: "var(--color-border-light)", margin: "6px 0" }} />

                    <button
                      onClick={() => {
                        logout();
                        setUserDropdownOpen(false);
                        navigate("#home");
                      }}
                      style={{
                        width: "100%",
                        padding: "10px 12px",
                        textAlign: "left",
                        background: "none",
                        border: "none",
                        borderRadius: "var(--radius-sm)",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        fontSize: "0.875rem",
                        color: "var(--color-error)",
                        fontWeight: 600,
                      }}
                    >
                      <LogOut size={16} /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => openAuthModal("login")}
              >
                Sign In
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => openAuthModal("register")}
              >
                Get Started
              </button>
            </div>
          )}

          {/* Mobile Hamburger Toggle */}
          <button
            className="mobile-toggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              display: "none",
              color: "var(--color-primary)",
            }}
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      <style>{`
        @media (max-width: 820px) {
          .desktop-nav { display: none !important; }
          .mobile-toggle { display: block !important; }
        }
      `}</style>
    </header>
  );
};
