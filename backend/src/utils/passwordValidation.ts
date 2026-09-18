export interface PasswordValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validates password strength against Yogasphere security policy.
 * Requirements:
 * 1. Minimum 8 characters
 * 2. At least one uppercase letter (A-Z)
 * 3. At least one lowercase letter (a-z)
 * 4. At least one numeric digit (0-9)
 * 5. At least one special character (non-alphanumeric)
 *
 * Only missing requirements are included in the returned error list.
 */
export function validatePassword(password: unknown): PasswordValidationResult {
  const errors: string[] = [];
  if (typeof password === "string" && Buffer.byteLength(password, "utf8") > 72) {
    errors.push("Password must not exceed 72 UTF-8 bytes");
  }

  if (typeof password !== "string" || password.length < 8) {
    errors.push("Password must be at least 8 characters");
  }

  if (typeof password !== "string" || !/[A-Z]/.test(password)) {
    errors.push("Password must contain at least one uppercase letter");
  }

  if (typeof password !== "string" || !/[a-z]/.test(password)) {
    errors.push("Password must contain at least one lowercase letter");
  }

  if (typeof password !== "string" || !/[0-9]/.test(password)) {
    errors.push("Password must contain at least one number");
  }

  if (typeof password !== "string" || !/[^A-Za-z0-9]/.test(password)) {
    errors.push("Password must contain at least one special character");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
