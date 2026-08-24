import React, { useState, useEffect } from "react";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { AuthModal } from "./components/AuthModal";
import { BookingModal } from "./components/BookingModal";
import { HomePage } from "./pages/HomePage";
import { MarketplacePage } from "./pages/MarketplacePage";
import { InstructorDetailPage } from "./pages/InstructorDetailPage";
import { ClientDashboardPage } from "./pages/ClientDashboardPage";
import { InstructorDashboardPage } from "./pages/InstructorDashboardPage";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { ApiConsolePage } from "./pages/ApiConsolePage";
import { InstructorProfile } from "./types";
import "./styles/theme.css";

const MainRouter: React.FC = () => {
  const { user, role, isAuthenticated } = useAuth();
  const [currentPath, setCurrentPath] = useState<string>(window.location.hash || "#home");
  const [selectedInstructorId, setSelectedInstructorId] = useState<string | null>(null);
  const [bookingInstructor, setBookingInstructor] = useState<InstructorProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<"login" | "register">("login");

  // Sync hash change
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash || "#home";
      setCurrentPath(hash);

      // Check if hash matches instructor detail: e.g. #instructor-detail/:id
      if (hash.startsWith("#instructor-detail/")) {
        const id = hash.split("/")[1];
        if (id) setSelectedInstructorId(id);
      } else {
        setSelectedInstructorId(null);
      }
      window.scrollTo(0, 0);
    };

    window.addEventListener("hashchange", handleHashChange);
    handleHashChange();

    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const navigate = (path: string) => {
    window.location.hash = path;
  };

  const handleOpenAuth = (mode: "login" | "register") => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const handleSelectInstructor = (inst: InstructorProfile) => {
    setSelectedInstructorId(inst.id);
    navigate(`#instructor-detail/${inst.id}`);
  };

  const handleBookInstructor = (inst: InstructorProfile) => {
    if (!isAuthenticated) {
      handleOpenAuth("login");
      return;
    }
    if (role !== "CLIENT") {
      alert("Only Client accounts can book yoga sessions. Please sign in as a Client.");
      return;
    }
    setBookingInstructor(inst);
  };

  const handleBookingSuccess = (bookingId: string) => {
    setBookingInstructor(null);
    alert("Booking session requested successfully! Your teacher will review the slot shortly.");
    navigate("#client/dashboard");
  };

  // Route Rendering Logic
  const renderCurrentPage = () => {
    // 1. Instructor Detail Page
    if (selectedInstructorId || currentPath.startsWith("#instructor-detail/")) {
      const id = selectedInstructorId || currentPath.split("/")[1];
      return (
        <InstructorDetailPage
          instructorId={id}
          onBack={() => navigate("#marketplace")}
          onBook={handleBookInstructor}
        />
      );
    }

    // 2. Marketplace Search
    if (currentPath.startsWith("#marketplace")) {
      const urlParams = new URLSearchParams(currentPath.split("?")[1] || "");
      const searchParam = urlParams.get("search") || "";
      const modeParam = urlParams.get("teaching_mode") || "";
      const styleParam = urlParams.get("style_id") ? Number(urlParams.get("style_id")) : undefined;

      return (
        <MarketplacePage
          initialSearch={searchParam}
          initialTeachingMode={modeParam}
          initialStyleId={styleParam}
          onSelectInstructor={handleSelectInstructor}
          onBookInstructor={handleBookInstructor}
        />
      );
    }

    // 3. Client Dashboard & Sub-routes
    if (currentPath.startsWith("#client")) {
      if (!isAuthenticated) {
        return (
          <div className="container" style={{ padding: "80px 24px", textAlign: "center" }}>
            <h2 className="serif">Client Sign In Required</h2>
            <p style={{ color: "var(--color-text-muted)", margin: "14px 0 24px" }}>
              Please sign in to access your practice sessions, favorites, and profile.
            </p>
            <button className="btn btn-primary" onClick={() => handleOpenAuth("login")}>
              Sign In
            </button>
          </div>
        );
      }

      const subTab = currentPath.includes("favorites")
        ? "favorites"
        : currentPath.includes("profile")
        ? "profile"
        : currentPath.includes("notifications")
        ? "notifications"
        : "bookings";

      return (
        <ClientDashboardPage
          initialTab={subTab}
          onSelectInstructor={handleSelectInstructor}
          onBookInstructor={handleBookInstructor}
        />
      );
    }

    // 4. Instructor Dashboard
    if (currentPath.startsWith("#instructor")) {
      if (!isAuthenticated || (role !== "INSTRUCTOR" && role !== "ADMIN")) {
        return (
          <div className="container" style={{ padding: "80px 24px", textAlign: "center" }}>
            <h2 className="serif">Instructor Access Restricted</h2>
            <p style={{ color: "var(--color-text-muted)", margin: "14px 0 24px" }}>
              Please sign in with a registered Instructor or Admin account.
            </p>
            <button className="btn btn-primary" onClick={() => handleOpenAuth("login")}>
              Sign In as Instructor
            </button>
          </div>
        );
      }
      return <InstructorDashboardPage />;
    }

    // 5. Admin Portal
    if (currentPath.startsWith("#admin")) {
      if (!isAuthenticated || role !== "ADMIN") {
        return (
          <div className="container" style={{ padding: "80px 24px", textAlign: "center" }}>
            <h2 className="serif">Administrator Authentication Required</h2>
            <p style={{ color: "var(--color-text-muted)", margin: "14px 0 24px" }}>
              This portal requires administrative privileges.
            </p>
            <button className="btn btn-primary" onClick={() => handleOpenAuth("login")}>
              Admin Sign In
            </button>
          </div>
        );
      }
      return <AdminDashboardPage />;
    }

    // 6. Direct API Console
    if (currentPath.startsWith("#api-console")) {
      return <ApiConsolePage />;
    }

    // Default: Home Page
    return (
      <HomePage
        navigate={navigate}
        onSelectInstructor={handleSelectInstructor}
        onBookInstructor={handleBookInstructor}
        openAuthModal={handleOpenAuth}
      />
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <Navbar
        currentPath={currentPath}
        navigate={navigate}
        openAuthModal={handleOpenAuth}
      />

      <main style={{ flex: 1 }}>{renderCurrentPage()}</main>

      <Footer navigate={navigate} />

      {/* Global Modals */}
      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
      />

      {bookingInstructor && (
        <BookingModal
          instructor={bookingInstructor}
          onClose={() => setBookingInstructor(null)}
          onSuccess={handleBookingSuccess}
        />
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <MainRouter />
    </AuthProvider>
  );
};

export default App;
