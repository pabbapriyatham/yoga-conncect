import React, { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { X, LogIn, UserPlus, Sparkles, AlertCircle, ShieldCheck } from "lucide-react";

interface AuthModalProps {
  initialMode?: "login" | "register";
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  initialMode = "login",
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"CLIENT" | "INSTRUCTOR">("CLIENT");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [registeredMsg, setRegisteredMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRegisteredMsg(null);
    setLoading(true);

    try {
      if (mode === "login") {
        await login({ email: email.trim(), password });
        onClose();
        if (onSuccess) onSuccess();
      } else {
        await register({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          role,
          phone: phone.trim() || undefined,
        });

        if (role === "INSTRUCTOR") {
          setRegisteredMsg(
            "Instructor account created! For security & quality verification, an administrator will review and activate your account shortly."
          );
        } else {
          // For client, attempt auto-login
          try {
            await login({ email: email.trim(), password });
            onClose();
            if (onSuccess) onSuccess();
          } catch {
            setRegisteredMsg("Client account registered! Please sign in with your credentials.");
            setMode("login");
          }
        }
      }
    } catch (err: any) {
      setError(err.message || "Authentication failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "440px" }}>
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                background: "linear-gradient(135deg, var(--color-primary), var(--color-accent))",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#fff",
              }}
            >
              <Sparkles size={16} />
            </div>
            <h3 style={{ margin: 0, fontSize: "1.25rem" }}>
              {mode === "login" ? "Welcome Back" : "Create Account"}
            </h3>
          </div>
          <button className="modal-close" onClick={onClose}><X size={20} /></button>
        </div>

        {error && (
          <div
            style={{
              padding: "12px",
              backgroundColor: "var(--color-error-bg)",
              color: "var(--color-error)",
              borderRadius: "var(--radius-md)",
              fontSize: "0.875rem",
              marginBottom: "16px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {registeredMsg && (
          <div
            style={{
              padding: "14px",
              backgroundColor: "var(--color-success-bg)",
              color: "var(--color-success)",
              borderRadius: "var(--radius-md)",
              fontSize: "0.875rem",
              marginBottom: "16px",
              display: "flex",
              alignItems: "flex-start",
              gap: "8px",
            }}
          >
            <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: "2px" }} />
            <span>{registeredMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {mode === "register" && (
            <>
              <div className="form-group">
                <label className="form-label">I want to join as a</label>
                <div className="grid-2" style={{ gap: "10px" }}>
                  <button
                    type="button"
                    onClick={() => setRole("CLIENT")}
                    style={{
                      padding: "10px",
                      borderRadius: "var(--radius-md)",
                      border: `1.5px solid ${role === "CLIENT" ? "var(--color-primary)" : "var(--color-border)"}`,
                      backgroundColor: role === "CLIENT" ? "var(--color-bg-alt)" : "#fff",
                      color: "var(--color-primary)",
                      fontWeight: 700,
                      cursor: "pointer",
                      fontSize: "0.875rem",
                    }}
                  >
                    🧘 Student / Client
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole("INSTRUCTOR")}
                    style={{
                      padding: "10px",
                      borderRadius: "var(--radius-md)",
                      border: `1.5px solid ${role === "INSTRUCTOR" ? "var(--color-accent)" : "var(--color-border)"}`,
                      backgroundColor: role === "INSTRUCTOR" ? "var(--color-accent-light)" : "#fff",
                      color: "var(--color-primary)",
                      fontWeight: 700,
                      cursor: "pointer",
                      fontSize: "0.875rem",
                    }}
                  >
                    🌿 Yoga Instructor
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="E.g. Aarav Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Phone Number (Optional)</label>
                <input
                  type="tel"
                  className="form-input"
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              type="email"
              className="form-input"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              type="password"
              className="form-input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading}
            style={{ width: "100%", marginTop: "10px", padding: "12px" }}
          >
            {loading ? "Processing..." : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <div style={{ textAlign: "center", marginTop: "18px", fontSize: "0.875rem", color: "var(--color-text-muted)" }}>
          {mode === "login" ? (
            <>
              Don't have an account?{" "}
              <button
                type="button"
                onClick={() => { setMode("register"); setError(null); }}
                style={{ background: "none", border: "none", color: "var(--color-accent)", fontWeight: 700, cursor: "pointer" }}
              >
                Sign up free
              </button>
            </>
          ) : (
            <>
              Already registered?{" "}
              <button
                type="button"
                onClick={() => { setMode("login"); setError(null); }}
                style={{ background: "none", border: "none", color: "var(--color-accent)", fontWeight: 700, cursor: "pointer" }}
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
