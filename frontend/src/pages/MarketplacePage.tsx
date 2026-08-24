import React, { useEffect, useState } from "react";
import { InstructorProfile, YogaStyle, ServiceItem, ConditionItem } from "../types";
import { instructorsApi, catalogApi } from "../api";
import { InstructorCard } from "../components/InstructorCard";
import { LoadingSpinner, EmptyState, ErrorAlert } from "../components/Common";
import { Search, Filter, X, RefreshCw, ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";

interface MarketplacePageProps {
  initialSearch?: string;
  initialTeachingMode?: string;
  initialStyleId?: number;
  onSelectInstructor: (instructor: InstructorProfile) => void;
  onBookInstructor: (instructor: InstructorProfile) => void;
}

export const MarketplacePage: React.FC<MarketplacePageProps> = ({
  initialSearch = "",
  initialTeachingMode = "",
  initialStyleId,
  onSelectInstructor,
  onBookInstructor,
}) => {
  const [instructors, setInstructors] = useState<InstructorProfile[]>([]);
  const [styles, setStyles] = useState<YogaStyle[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [conditions, setConditions] = useState<ConditionItem[]>([]);

  // Filter States
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [city, setCity] = useState("");
  const [teachingMode, setTeachingMode] = useState(initialTeachingMode);
  const [selectedStyleId, setSelectedStyleId] = useState<number | undefined>(initialStyleId);
  const [selectedServiceId, setSelectedServiceId] = useState<number | undefined>(undefined);
  const [selectedConditionId, setSelectedConditionId] = useState<number | undefined>(undefined);
  const [minPrice, setMinPrice] = useState<number | undefined>(undefined);
  const [maxPrice, setMaxPrice] = useState<number | undefined>(undefined);
  const [minRating, setMinRating] = useState<number | undefined>(undefined);

  // Pagination & Loading
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  // Load catalog filters on mount
  useEffect(() => {
    const loadCatalogs = async () => {
      try {
        const [stylesRes, srvRes, condRes] = await Promise.all([
          catalogApi.getYogaStyles(),
          catalogApi.getServices(),
          catalogApi.getConditions(),
        ]);
        setStyles(stylesRes.data || []);
        setServices(srvRes.data || []);
        setConditions(condRes.data || []);
      } catch (err) {
        console.error("Failed to load catalog data:", err);
      }
    };
    loadCatalogs();
  }, []);

  // Fetch instructors from backend with active filters
  const fetchInstructors = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const params: any = {
        page,
        limit: 9,
        search: searchTerm.trim() || undefined,
        city: city.trim() || undefined,
        teaching_mode: teachingMode || undefined,
        style_id: selectedStyleId,
        service_id: selectedServiceId,
        condition_id: selectedConditionId,
        min_price: minPrice,
        max_price: maxPrice,
        min_rating: minRating,
      };

      const res = await instructorsApi.getPublicInstructors(params);
      setInstructors(res.data || []);
      if (res.pagination) {
        setTotalPages(res.pagination.total_pages || 1);
        setTotalCount(res.pagination.total || 0);
      }
    } catch (err: any) {
      setError(err.message || "Failed to load instructors from marketplace.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchInstructors();
  }, [page, teachingMode, selectedStyleId, selectedServiceId, selectedConditionId, minRating]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchInstructors();
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setCity("");
    setTeachingMode("");
    setSelectedStyleId(undefined);
    setSelectedServiceId(undefined);
    setSelectedConditionId(undefined);
    setMinPrice(undefined);
    setMaxPrice(undefined);
    setMinRating(undefined);
    setPage(1);
  };

  return (
    <div className="container" style={{ padding: "40px 24px" }}>
      {/* Header Bar */}
      <div style={{ marginBottom: "30px" }}>
        <h1 className="serif" style={{ fontSize: "2.25rem", marginBottom: "8px" }}>
          Yoga Instructor Marketplace
        </h1>
        <p style={{ color: "var(--color-text-muted)", fontSize: "1rem" }}>
          Explore certified yoga masters, compare teaching modes, and book your session.
        </p>
      </div>

      {/* Main Layout: Filters Sidebar + Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "280px 1fr", gap: "30px" }} className="marketplace-layout">
        {/* Sidebar Filters */}
        <aside
          style={{
            backgroundColor: "#fff",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius-lg)",
            padding: "24px",
            height: "fit-content",
          }}
          className="filters-sidebar"
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
            <h3 style={{ fontSize: "1.125rem", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
              <Filter size={18} color="var(--color-accent)" /> Filters
            </h3>
            <button
              onClick={handleResetFilters}
              style={{ background: "none", border: "none", color: "var(--color-accent)", fontSize: "0.8125rem", fontWeight: 600, cursor: "pointer" }}
            >
              Reset All
            </button>
          </div>

          {/* City Filter */}
          <div className="form-group">
            <label className="form-label">City</label>
            <input
              type="text"
              className="form-input"
              placeholder="E.g. Rishikesh, Mumbai..."
              value={city}
              onChange={(e) => setCity(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchInstructors()}
            />
          </div>

          {/* Teaching Mode */}
          <div className="form-group">
            <label className="form-label">Practice Mode</label>
            <select
              className="form-select"
              value={teachingMode}
              onChange={(e) => { setTeachingMode(e.target.value); setPage(1); }}
            >
              <option value="">All Modes (Online & Studio)</option>
              <option value="ONLINE">Online 1-on-1</option>
              <option value="OFFLINE">Offline / In-Person</option>
              <option value="HYBRID">Hybrid</option>
            </select>
          </div>

          {/* Yoga Style Filter */}
          <div className="form-group">
            <label className="form-label">Yoga Style / Lineage</label>
            <select
              className="form-select"
              value={selectedStyleId || ""}
              onChange={(e) => {
                setSelectedStyleId(e.target.value ? Number(e.target.value) : undefined);
                setPage(1);
              }}
            >
              <option value="">All Yoga Styles</option>
              {styles.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.style_name}
                </option>
              ))}
            </select>
          </div>

          {/* Health Conditions Focus */}
          <div className="form-group">
            <label className="form-label">Therapeutic / Health Focus</label>
            <select
              className="form-select"
              value={selectedConditionId || ""}
              onChange={(e) => {
                setSelectedConditionId(e.target.value ? Number(e.target.value) : undefined);
                setPage(1);
              }}
            >
              <option value="">Any Specialization</option>
              {conditions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.condition_name}
                </option>
              ))}
            </select>
          </div>

          {/* Specific Services */}
          <div className="form-group">
            <label className="form-label">Session Offering</label>
            <select
              className="form-select"
              value={selectedServiceId || ""}
              onChange={(e) => {
                setSelectedServiceId(e.target.value ? Number(e.target.value) : undefined);
                setPage(1);
              }}
            >
              <option value="">All Offerings</option>
              {services.map((srv) => (
                <option key={srv.id} value={srv.id}>
                  {srv.service_name}
                </option>
              ))}
            </select>
          </div>

          {/* Hourly Rate Filter */}
          <div className="form-group">
            <label className="form-label">Hourly Rate (₹)</label>
            <div className="grid-2" style={{ gap: "8px" }}>
              <input
                type="number"
                placeholder="Min"
                className="form-input"
                value={minPrice || ""}
                onChange={(e) => setMinPrice(e.target.value ? Number(e.target.value) : undefined)}
              />
              <input
                type="number"
                placeholder="Max"
                className="form-input"
                value={maxPrice || ""}
                onChange={(e) => setMaxPrice(e.target.value ? Number(e.target.value) : undefined)}
              />
            </div>
          </div>

          {/* Minimum Rating */}
          <div className="form-group">
            <label className="form-label">Minimum Rating</label>
            <select
              className="form-select"
              value={minRating || ""}
              onChange={(e) => {
                setMinRating(e.target.value ? Number(e.target.value) : undefined);
                setPage(1);
              }}
            >
              <option value="">Any Rating</option>
              <option value="4.5">★ 4.5 & Above</option>
              <option value="4.0">★ 4.0 & Above</option>
              <option value="3.0">★ 3.0 & Above</option>
            </select>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{ width: "100%", marginTop: "10px" }}
            onClick={() => { setPage(1); fetchInstructors(); }}
          >
            Apply Filters
          </button>
        </aside>

        {/* Instructors Listing Area */}
        <main>
          {/* Search Box Bar */}
          <form
            onSubmit={handleSearchSubmit}
            style={{
              display: "flex",
              gap: "10px",
              marginBottom: "20px",
            }}
          >
            <div style={{ position: "relative", flex: 1 }}>
              <Search size={18} style={{ position: "absolute", left: "14px", top: "14px", color: "var(--color-text-muted)" }} />
              <input
                type="text"
                placeholder="Search instructor name, bio, or specialty..."
                className="form-input"
                style={{ paddingLeft: "42px" }}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => { setSearchTerm(""); setPage(1); fetchInstructors(); }}
                  style={{ position: "absolute", right: "12px", top: "12px", background: "none", border: "none", cursor: "pointer", color: "var(--color-text-muted)" }}
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <button type="submit" className="btn btn-primary">
              Search
            </button>
          </form>

          {/* Total Counter & Summary */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", fontSize: "0.875rem", color: "var(--color-text-muted)" }}>
            <span>Showing <strong>{instructors.length}</strong> of <strong>{totalCount}</strong> verified masters</span>
            <button
              type="button"
              onClick={fetchInstructors}
              style={{ background: "none", border: "none", color: "var(--color-accent)", display: "flex", alignItems: "center", gap: "4px", cursor: "pointer", fontSize: "0.8125rem", fontWeight: 600 }}
            >
              <RefreshCw size={13} /> Refresh
            </button>
          </div>

          {/* State Handlers */}
          {error && <ErrorAlert message={error} onRetry={fetchInstructors} />}

          {isLoading ? (
            <LoadingSpinner message="Searching verified yoga masters..." />
          ) : instructors.length === 0 ? (
            <EmptyState
              title="No instructors match your criteria"
              description="Try broadening your filters, searching for a different city, or resetting your rate range."
              action={{ label: "Reset All Filters", onClick: handleResetFilters }}
            />
          ) : (
            <>
              {/* Instructor Grid */}
              <div className="grid-3" style={{ gap: "20px", marginBottom: "30px" }}>
                {instructors.map((instructor) => (
                  <InstructorCard
                    key={instructor.id}
                    instructor={instructor}
                    onSelect={onSelectInstructor}
                    onBook={onBookInstructor}
                  />
                ))}
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "10px", marginTop: "40px" }}>
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={16} /> Previous
                  </button>
                  <span style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--color-primary)" }}>
                    Page {page} of {totalPages}
                  </span>
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      <style>{`
        @media (max-width: 860px) {
          .marketplace-layout { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
};
