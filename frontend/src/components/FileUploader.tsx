import React, { useState, useRef } from "react";
import { Upload, FileText, Image as ImageIcon, X, CheckCircle2, AlertCircle } from "lucide-react";

interface FileUploaderProps {
  accept: string; // e.g. "application/pdf,image/jpeg,image/png"
  maxSizeMB?: number;
  label?: string;
  hint?: string;
  onFileSelect: (file: File) => void;
}

export const FileUploader: React.FC<FileUploaderProps> = ({
  accept,
  maxSizeMB = 5,
  label = "Upload File",
  hint = "PDF, JPEG, or PNG up to 5MB",
  onFileSelect,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateAndSet = (file: File) => {
    setError(null);
    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      setError(`File size exceeds ${maxSizeMB}MB limit.`);
      return;
    }

    const acceptedTypes = accept.split(",").map((t) => t.trim());
    const matchesMime = acceptedTypes.some((type) => {
      if (type.endsWith("/*")) {
        return file.type.startsWith(type.replace("/*", ""));
      }
      return file.type === type;
    });

    if (!matchesMime && accept !== "*") {
      setError("Unsupported file format.");
      return;
    }

    setSelectedFile(file);
    onFileSelect(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSet(e.dataTransfer.files[0]);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedFile(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div style={{ marginBottom: "16px" }}>
      {label && <label className="form-label">{label}</label>}

      <div
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        style={{
          border: `2px dashed ${isDragging ? "var(--color-accent)" : error ? "var(--color-error)" : "var(--color-border)"}`,
          borderRadius: "var(--radius-md)",
          padding: "24px 20px",
          textAlign: "center",
          backgroundColor: isDragging ? "var(--color-accent-light)" : "var(--color-bg-card-muted)",
          cursor: "pointer",
          transition: "all 0.15s ease",
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          style={{ display: "none" }}
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              validateAndSet(e.target.files[0]);
            }
          }}
        />

        {selectedFile ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", textAlign: "left" }}>
              <div style={{ color: "var(--color-success)" }}>
                <CheckCircle2 size={24} />
              </div>
              <div>
                <div style={{ fontSize: "0.875rem", fontWeight: 700, color: "var(--color-primary)" }}>
                  {selectedFile.name}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>
                  {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClear}
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--color-text-muted)" }}
            >
              <X size={18} />
            </button>
          </div>
        ) : (
          <div>
            <div style={{ color: "var(--color-accent)", marginBottom: "8px" }}>
              <Upload size={28} />
            </div>
            <div style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--color-primary)", marginBottom: "2px" }}>
              Click to select or drag and drop file here
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--color-text-muted)" }}>{hint}</div>
          </div>
        )}
      </div>

      {error && (
        <div style={{ fontSize: "0.75rem", color: "var(--color-error)", marginTop: "6px", display: "flex", alignItems: "center", gap: "4px" }}>
          <AlertCircle size={13} /> {error}
        </div>
      )}
    </div>
  );
};
