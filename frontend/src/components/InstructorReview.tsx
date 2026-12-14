import { useEffect, useRef, useState } from "react";
import { api } from "../api";

export type CertificateForReview = {
  id: string;
  certificate_name: string;
  issuing_organization?: string | null;
  verification_status?: string | null;
  rejection_reason?: string | null;
  certificate_url?: string | null;
  instructor?: { full_name?: string | null };
};

export type CertificateDecision = "APPROVED" | "REJECTED";

type InstructorProfile = {
  id: string;
  user: { full_name: string; email: string; account_status: string };
  headline: string | null;
  bio: string | null;
  qualification: string | null;
  certification_body: string | null;
  years_teaching: number | null;
  hourly_rate: string | number | null;
  currency: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  teaching_mode: string | null;
  profile_status: "DRAFT" | "PUBLISHED" | null;
  profile_completion: number | null;
  verified: boolean | null;
  styles: string[];
  languages: string[];
  services: string[];
  gallery: { id: string; image_url: string; caption: string | null }[];
};

type ProfileReviewProps = {
  instructorId: string;
  refreshKey: number;
  busy: boolean;
  onClose: () => void;
  onAccountStatus: (status: "ACTIVE" | "INACTIVE") => void;
  onVerification: (name: string, verified: boolean) => void;
  onPublication: (status: "DRAFT" | "PUBLISHED") => void;
  onCertificateDecision: (certificate: CertificateForReview, status: CertificateDecision) => void;
};

type ReviewData = {
  profile: InstructorProfile;
  certificates: CertificateForReview[];
  totalPages: number;
};

function safeLink(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export function CertificateReviewRow({ certificate, busy, onDecision }: {
  certificate: CertificateForReview;
  busy: boolean;
  onDecision: (status: CertificateDecision) => void;
}) {
  const url = safeLink(certificate.certificate_url);
  return (
    <article className="admin-row">
      <div>
        <b>{certificate.certificate_name}</b>
        <span>{[certificate.instructor?.full_name, certificate.issuing_organization].filter(Boolean).join(" · ") || "Issuing organization not listed"}</span>
        <small>{certificate.verification_status ?? "PENDING"}{certificate.rejection_reason ? ` · ${certificate.rejection_reason}` : ""}</small>
        {url && <a href={url} target="_blank" rel="noreferrer">Open certificate</a>}
      </div>
      <div className="booking-actions">
        {certificate.verification_status !== "APPROVED" && (
          <button className="dark-btn" disabled={busy} onClick={() => onDecision("APPROVED")}>Approve certificate</button>
        )}
        {certificate.verification_status !== "REJECTED" && (
          <button className="outline-btn" disabled={busy} onClick={() => onDecision("REJECTED")}>Reject certificate</button>
        )}
      </div>
    </article>
  );
}

export function InstructorReview({
  instructorId, refreshKey, busy, onClose, onAccountStatus, onVerification, onPublication, onCertificateDecision,
}: ProfileReviewProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [data, setData] = useState<ReviewData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);

  useEffect(() => { heading.current?.focus(); }, [instructorId]);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const query = new URLSearchParams({ instructor_id: instructorId, page: String(page), limit: "20" });
    setLoading(true);
    setError("");
    Promise.all([
      api<{ data: InstructorProfile }>(`/api/admin/instructors/${instructorId}`, options),
      api<{ data: CertificateForReview[]; pagination: { total_pages: number } }>(`/api/admin/certificates?${query}`, options),
    ]).then(([profile, certificates]) => {
      if (controller.signal.aborted) return;
      setData({ profile: profile.data, certificates: certificates.data, totalPages: certificates.pagination.total_pages });
    }).catch(error => {
      if (controller.signal.aborted) return;
      setError(error instanceof Error ? error.message : "Could not load the instructor profile");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [instructorId, page, refreshKey, retry]);

  const profile = data?.profile;
  const published = profile?.profile_status === "PUBLISHED";
  const actionDisabled = busy || loading || Boolean(error);
  const location = [profile?.city, profile?.state, profile?.country].filter(Boolean).join(", ");

  return (
    <section className="portal-panel instructor-review" aria-labelledby="instructor-review-title" aria-busy={loading}>
      <header className="panel-head">
        <h2 id="instructor-review-title" ref={heading} tabIndex={-1}>
          {profile ? `Review ${profile.user.full_name}` : "Review instructor"}
        </h2>
        <button className="outline-btn" onClick={onClose}>Close review</button>
      </header>
      {loading && <p role="status">Loading instructor profile and certificates…</p>}
      {error && <>
        <p className="portal-message error" role="alert">{error}</p>
        <button className="outline-btn" onClick={() => setRetry(current => current + 1)}>Retry review</button>
      </>}
      {data && profile && <>
        <p>{profile.headline || "No headline"} · {profile.user.email}</p>
        <p>Account {profile.user.account_status} · Profile {profile.profile_status ?? "DRAFT"} · {profile.verified ? "Verified" : "Unverified"} · {profile.profile_completion ?? 0}% complete</p>
        <h3>Biography</h3>
        <p className="instructor-review-bio">{profile.bio || "No biography provided."}</p>
        <dl className="instructor-review-details">
          <div><dt>Location</dt><dd>{location || "Not provided"}</dd></div>
          <div><dt>Teaching format</dt><dd>{profile.teaching_mode || "Not provided"}</dd></div>
          <div><dt>Years teaching</dt><dd>{profile.years_teaching ?? "Not provided"}</dd></div>
          <div><dt>Hourly rate</dt><dd>{profile.hourly_rate == null ? "Not provided" : `${profile.hourly_rate} ${profile.currency ?? ""}`}</dd></div>
          <div><dt>Qualification</dt><dd>{[profile.qualification, profile.certification_body].filter(Boolean).join(" · ") || "Not provided"}</dd></div>
          <div><dt>Yoga styles</dt><dd>{profile.styles.join(", ") || "None selected"}</dd></div>
          <div><dt>Languages</dt><dd>{profile.languages.join(", ") || "None selected"}</dd></div>
          <div><dt>Services</dt><dd>{profile.services.join(", ") || "None selected"}</dd></div>
        </dl>
        <h3>Certificates</h3>
        {data.certificates.length === 0 && <p>No certificates uploaded.</p>}
        {data.certificates.map(certificate => (
          <CertificateReviewRow key={certificate.id} certificate={certificate} busy={actionDisabled}
            onDecision={status => onCertificateDecision(certificate, status)} />
        ))}
        {data.totalPages > 1 && <div className="instructor-review-actions">
          <button className="outline-btn" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>Previous certificates</button>
          <span>Page {page} of {data.totalPages}</span>
          <button className="outline-btn" disabled={loading || page >= data.totalPages} onClick={() => setPage(page + 1)}>Next certificates</button>
        </div>}
        <h3>Gallery</h3>
        {profile.gallery.length === 0 ? <p>No gallery images uploaded.</p> : (
          <ul>
            {profile.gallery.map((item, index) => {
              const url = safeLink(item.image_url);
              return <li key={item.id}>{url
                ? <a href={url} target="_blank" rel="noreferrer">{item.caption || `Open gallery image ${index + 1}`}</a>
                : item.caption || "Image link unavailable"}</li>;
            })}
          </ul>
        )}
        <div className="instructor-review-actions">
          {profile.user.account_status === "PENDING" && <>
            <button className="outline-btn" disabled={actionDisabled} onClick={() => onAccountStatus("ACTIVE")}>Activate account</button>
            <button className="outline-btn" disabled={actionDisabled} onClick={() => onAccountStatus("INACTIVE")}>Reject account</button>
          </>}
          <button className="outline-btn" disabled={actionDisabled} onClick={() => onVerification(profile.user.full_name, !profile.verified)}>
            {profile.verified ? "Remove verification" : "Verify instructor"}
          </button>
          <button className="dark-btn" disabled={actionDisabled || (!published && profile.user.account_status !== "ACTIVE")}
            onClick={() => onPublication(published ? "DRAFT" : "PUBLISHED")}>
            {published ? "Unpublish profile" : "Publish profile"}
          </button>
        </div>
      </>}
    </section>
  );
}
