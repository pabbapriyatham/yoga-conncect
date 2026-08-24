export type UserRole = "CLIENT" | "INSTRUCTOR" | "ADMIN";
export type AccountStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED" | "PENDING";
export type VerificationLevel = "UNVERIFIED" | "PENDING" | "VERIFIED" | "PREMIUM_VERIFIED";
export type VerificationStatus = "PENDING" | "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "EXPIRED";
export type SessionStatus = "PENDING" | "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "RESCHEDULED" | "NO_SHOW";
export type PaymentStatus = "PENDING" | "PROCESSING" | "PAID" | "FAILED" | "REFUNDED";
export type PaymentMethod = "RAZORPAY" | "UPI" | "CARD" | "NET_BANKING" | "WALLET" | "CASH" | "OTHER";
export type TeachingMode = "ONLINE" | "OFFLINE" | "HYBRID";
export type ReviewStatus = "VISIBLE" | "HIDDEN" | "REPORTED";
export type NotificationType = "BOOKING" | "PAYMENT" | "REMINDER" | "REVIEW" | "SYSTEM" | "ORGANIZATION";

export interface User {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  profile_photo?: string | null;
  preferred_language?: string;
  is_email_verified?: boolean;
  account_status?: AccountStatus;
  last_login?: string | null;
  created_at?: string;
}

export interface YogaStyle {
  id: number;
  style_name: string;
  description?: string | null;
}

export interface ServiceItem {
  id: number;
  service_name: string;
  description?: string | null;
}

export interface ConditionItem {
  id: number;
  condition_name: string;
  description?: string | null;
  years_experience?: number | null;
}

export interface LanguageItem {
  id: number;
  language_name: string;
  language_code: string;
}

export interface AvailabilitySlot {
  id?: string;
  day_of_week: number; // 0=Sunday or 1=Monday ... 7=Sunday
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  is_available?: boolean;
}

export interface CertificateItem {
  id: string;
  instructor_id: string;
  certificate_name: string;
  issuing_organization?: string | null;
  certificate_number?: string | null;
  issue_date?: string | null;
  expiry_date?: string | null;
  certificate_url?: string | null;
  verification_status?: VerificationStatus;
  created_at?: string;
  file_name?: string | null;
  file_size?: number | null;
  rejection_reason?: string | null;
}

export interface GalleryItem {
  id: string;
  instructor_id: string;
  image_url: string;
  caption?: string | null;
  created_at?: string;
}

export interface InstructorProfile {
  id: string;
  user_id: string;
  user?: {
    id: string;
    full_name: string;
    email?: string;
    phone?: string;
    profile_photo?: string | null;
    created_at?: string;
    account_status?: AccountStatus;
  };
  headline?: string | null;
  bio?: string | null;
  experience_years?: number | null;
  years_teaching?: number | null;
  years_practicing?: number | null;
  teaching_since?: string | null;
  qualification?: string | null;
  certification_body?: string | null;
  hourly_rate?: number | null;
  trial_session_price?: number | null;
  group_session_price?: number | null;
  corporate_session_price?: number | null;
  currency?: string;
  offers_free_trial?: boolean;
  trial_duration_minutes?: number | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  teaching_mode?: TeachingMode;
  average_rating?: number;
  total_reviews?: number;
  total_sessions?: number;
  verified?: boolean;
  verification_level?: VerificationLevel;
  profile_banner?: string | null;
  profile_completion?: number;
  profile_status?: string;
  featured?: boolean;
  accepting_new_clients?: boolean;
  is_favorited?: boolean;
  response_time?: string | null;
  response_rate?: number | null;
  website?: string | null;
  instagram_url?: string | null;
  linkedin_url?: string | null;
  youtube_url?: string | null;
  cancellation_policy?: string | null;
  max_group_size?: number | null;
  minimum_booking_notice?: number | null;
  yoga_styles?: YogaStyle[];
  services?: ServiceItem[];
  conditions?: ConditionItem[];
  languages?: LanguageItem[];
  gallery?: GalleryItem[];
  certificates?: CertificateItem[];
  availability?: AvailabilitySlot[];
  recent_reviews?: ReviewItem[];
}

export interface ClientProfile {
  id: string;
  user_id: string;
  users?: User;
  date_of_birth?: string | null;
  gender?: string | null;
  emergency_contact?: string | null;
  emergency_contact_name?: string | null;
  health_conditions?: string | null;
  yoga_experience?: string | null;
  fitness_goals?: string | null;
  preferred_session_type?: string | null;
  preferred_language?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface BookingSession {
  id: string;
  client_id: string;
  instructor_id: string;
  service_id?: number | null;
  session_title: string;
  session_description?: string | null;
  session_date: string; // YYYY-MM-DD
  start_time: string; // ISO or HH:mm
  end_time: string; // ISO or HH:mm
  duration_minutes?: number;
  session_mode?: TeachingMode;
  meeting_link?: string | null;
  location?: string | null;
  session_fee?: number;
  platform_fee?: number;
  instructor_amount?: number;
  payment_status?: PaymentStatus;
  session_status: SessionStatus;
  cancellation_reason?: string | null;
  cancelled_by?: string | null;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
  clients?: {
    id: string;
    users: {
      id: string;
      full_name: string;
      email?: string;
      phone?: string;
      profile_photo?: string | null;
    };
  };
  instructors?: {
    id: string;
    city?: string;
    users_instructors_user_idTousers: {
      id: string;
      full_name: string;
      email?: string;
      phone?: string;
      profile_photo?: string | null;
    };
  };
  services?: {
    id: number;
    service_name: string;
  };
  payments?: PaymentRecord[];
  reviews?: ReviewItem | null;
}

export interface ReviewItem {
  id: string;
  session_id: string;
  client_id: string;
  instructor_id: string;
  rating: number;
  review_title?: string | null;
  review?: string | null;
  would_recommend?: boolean;
  anonymous?: boolean;
  review_status?: ReviewStatus;
  created_at?: string;
  reviewer?: {
    full_name: string;
    profile_photo?: string | null;
  };
  clients?: {
    users: {
      full_name: string;
      profile_photo?: string | null;
      email?: string;
    };
  };
  instructors?: {
    users_instructors_user_idTousers: {
      full_name: string;
      email?: string;
    };
  };
}

export interface RatingSummary {
  average_rating: number;
  total_reviews: number;
  distribution: {
    "5_star": number;
    "4_star": number;
    "3_star": number;
    "2_star": number;
    "1_star": number;
  };
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  notification_type?: NotificationType;
  is_read: boolean;
  redirect_url?: string | null;
  created_at: string;
}

export interface PaymentRecord {
  id: string;
  session_id: string;
  client_id: string;
  instructor_id: string;
  payment_method: PaymentMethod;
  transaction_status: string;
  amount: number;
  discount?: number;
  coupon_code?: string | null;
  tax_amount?: number;
  platform_commission?: number;
  instructor_earning?: number;
  invoice_number?: string | null;
  payment_date?: string | null;
  created_at?: string;
}

export interface InstructorPayout {
  id: string;
  instructor_id: string;
  payment_id: string;
  payout_amount: number;
  payout_status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  payout_date?: string | null;
  transaction_reference?: string | null;
  created_at?: string;
  payments?: {
    amount: number;
    invoice_number: string;
    payment_date: string;
  };
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  summary?: any;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
  token?: string;
  user?: User;
  error?: string;
}
