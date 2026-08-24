import React, { useState } from "react";
import { api, authStorage } from "../api/client";
import { Terminal, Send, RefreshCw, Activity, Layers, Play } from "lucide-react";
import { useAuth } from "../hooks/useAuth";

export const ApiConsolePage: React.FC = () => {
  const { token, user, role } = useAuth();
  const [method, setMethod] = useState<"GET" | "POST" | "PATCH" | "PUT" | "DELETE">("GET");
  const [endpoint, setEndpoint] = useState<string>("/api/health");
  const [requestBody, setRequestBody] = useState<string>("{}");
  const [responseOutput, setResponseOutput] = useState<any>(null);
  const [statusCode, setStatusCode] = useState<string | number>("Not executed");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [durationMs, setDurationMs] = useState<number | null>(null);

  const presets = [
    { label: "Health Check", method: "GET", path: "/api/health", body: "{}" },
    { label: "Yoga Styles", method: "GET", path: "/api/catalog/yoga-styles", body: "{}" },
    { label: "Services", method: "GET", path: "/api/catalog/services", body: "{}" },
    { label: "Conditions", method: "GET", path: "/api/catalog/conditions", body: "{}" },
    { label: "Languages", method: "GET", path: "/api/catalog/languages", body: "{}" },
    { label: "Public Instructors", method: "GET", path: "/api/instructors", body: "{}" },
    { label: "My Instructor Profile", method: "GET", path: "/api/instructors/me", body: "{}" },
    { label: "My Instructor Specializations", method: "GET", path: "/api/instructors/me/specializations", body: "{}" },
    { label: "My Instructor Availability", method: "GET", path: "/api/instructors/me/availability", body: "{}" },
    { label: "My Client Profile", method: "GET", path: "/api/clients/me", body: "{}" },
    { label: "My Client Bookings", method: "GET", path: "/api/bookings/me", body: "{}" },
    { label: "My Favorites", method: "GET", path: "/api/favorites", body: "{}" },
    { label: "Notifications", method: "GET", path: "/api/notifications", body: "{}" },
    { label: "Admin Instructors", method: "GET", path: "/api/admin/instructors", body: "{}" },
    { label: "Admin Bookings", method: "GET", path: "/api/admin/bookings", body: "{}" },
    { label: "Admin Users", method: "GET", path: "/api/admin/users", body: "{}" },
  ];

  const handleExecute = async () => {
    setIsLoading(true);
    const start = performance.now();
    try {
      let bodyData = undefined;
      if (method !== "GET" && requestBody.trim()) {
        try {
          bodyData = JSON.parse(requestBody);
        } catch {
          alert("Request body is not valid JSON.");
          setIsLoading(false);
          return;
        }
      }

      let res: any;
      if (method === "GET") res = await api.get(endpoint);
      else if (method === "POST") res = await api.post(endpoint, bodyData);
      else if (method === "PATCH") res = await api.patch(endpoint, bodyData);
      else if (method === "PUT") res = await api.put(endpoint, bodyData);
      else if (method === "DELETE") res = await api.delete(endpoint);

      setResponseOutput(res);
      setStatusCode("200 OK");
    } catch (err: any) {
      setResponseOutput({ error: err.message, details: err.data || null });
      setStatusCode(err.status ? `HTTP ${err.status}` : "Connection Error");
    } finally {
      setDurationMs(Math.round(performance.now() - start));
      setIsLoading(false);
    }
  };

  const applyPreset = (preset: typeof presets[0]) => {
    setMethod(preset.method as any);
    setEndpoint(preset.path);
    setRequestBody(preset.body);
  };

  return (
    <div className="container" style={{ padding: "40px 24px" }}>
      {/* Title */}
      <div style={{ marginBottom: "24px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
          <Terminal size={22} color="var(--color-accent)" />
          <h1 className="serif" style={{ fontSize: "2rem", margin: 0 }}>Direct API Tester Console</h1>
        </div>
        <p style={{ color: "var(--color-text-muted)", fontSize: "0.9375rem" }}>
          Execute real REST requests directly against the active Yogasphere backend with automated JWT authorization.
        </p>
      </div>

      {/* Auth State Bar */}
      <div
        style={{
          padding: "14px 20px",
          backgroundColor: "#fff",
          borderRadius: "var(--radius-md)",
          border: "1px solid var(--color-border)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "24px",
          fontSize: "0.875rem",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <div>
          <span>Current Session: </span>
          {user ? (
            <strong style={{ color: "var(--color-primary)" }}>
              {user.full_name} ({role}) — {user.email}
            </strong>
          ) : (
            <span style={{ color: "var(--color-text-muted)" }}>Unauthenticated (Public Request Mode)</span>
          )}
        </div>
        <div>
          <span className={`badge ${token ? "badge-success" : "badge-neutral"}`}>
            {token ? "Bearer JWT Attached" : "No Auth Token"}
          </span>
        </div>
      </div>

      {/* Presets Grid */}
      <div style={{ marginBottom: "20px" }}>
        <span style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)", fontWeight: 700, textTransform: "uppercase" }}>
          Quick Endpoint Presets
        </span>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "8px" }}>
          {presets.map((p, i) => (
            <button
              key={i}
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => applyPreset(p)}
              style={{ fontSize: "0.75rem", padding: "4px 10px" }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Request Form */}
      <div className="card" style={{ marginBottom: "24px" }}>
        <div style={{ display: "flex", gap: "10px", marginBottom: "14px", flexWrap: "wrap" }}>
          <select
            className="form-select"
            style={{ width: "120px", fontWeight: 700 }}
            value={method}
            onChange={(e) => setMethod(e.target.value as any)}
          >
            <option value="GET">GET</option>
            <option value="POST">POST</option>
            <option value="PATCH">PATCH</option>
            <option value="PUT">PUT</option>
            <option value="DELETE">DELETE</option>
          </select>

          <input
            type="text"
            className="form-input"
            style={{ flex: 1, minWidth: "220px", fontFamily: "monospace", fontSize: "0.9375rem" }}
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
          />

          <button
            className="btn btn-primary"
            onClick={handleExecute}
            disabled={isLoading}
            style={{ minWidth: "130px" }}
          >
            <Play size={15} /> {isLoading ? "Sending..." : "Send Request"}
          </button>
        </div>

        {method !== "GET" && (
          <div>
            <label className="form-label">JSON Request Body</label>
            <textarea
              className="form-textarea"
              style={{ fontFamily: "monospace", fontSize: "0.875rem", background: "var(--color-bg-main)" }}
              rows={6}
              value={requestBody}
              onChange={(e) => setRequestBody(e.target.value)}
            />
          </div>
        )}
      </div>

      {/* Response Box */}
      <div className="card" style={{ backgroundColor: "#0d2420", color: "#d9e8e1", border: "none" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", borderBottom: "1px solid rgba(255, 255, 255, 0.1)", paddingBottom: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ fontWeight: 700, color: "#fff", fontSize: "0.9375rem" }}>Server Response</span>
            <span style={{ fontSize: "0.75rem", color: statusCode.toString().includes("200") ? "var(--color-accent)" : "#ff6b6b", fontWeight: 700 }}>
              {statusCode}
            </span>
            {durationMs !== null && (
              <span style={{ fontSize: "0.75rem", color: "#9fb4ad" }}>({durationMs} ms)</span>
            )}
          </div>
          <button
            onClick={() => setResponseOutput(null)}
            style={{ background: "none", border: "none", color: "#9fb4ad", cursor: "pointer" }}
            title="Clear"
          >
            <RefreshCw size={15} />
          </button>
        </div>

        <pre style={{ margin: 0, padding: "8px", overflowX: "auto", maxHeight: "460px", fontSize: "0.8125rem", lineHeight: "1.5", color: "#64c58a" }}>
          {responseOutput ? JSON.stringify(responseOutput, null, 2) : "// Awaiting request execution..."}
        </pre>
      </div>
    </div>
  );
};
