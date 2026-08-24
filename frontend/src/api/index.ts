import { api } from "./client";
import {
  ApiResponse,
  User,
  InstructorProfile,
  ClientProfile,
  YogaStyle,
  ServiceItem,
  ConditionItem,
  LanguageItem,
  AvailabilitySlot,
  CertificateItem,
  GalleryItem,
  BookingSession,
  ReviewItem,
  RatingSummary,
  NotificationItem,
  PaymentRecord,
  InstructorPayout,
} from "../types";

// ==========================================
// 1. AUTH API
// ==========================================
export const authApi = {
  login: (credentials: { email: string; password: string }) =>
    api.post<ApiResponse<{ user: User; token: string }>>("/api/auth/login", credentials, { skipAuth: true }),

  register: (payload: { full_name: string; email: string; password: string; role: "CLIENT" | "INSTRUCTOR"; phone?: string }) =>
    api.post<ApiResponse<{ user: User }>>("/api/auth/register", payload, { skipAuth: true }),
};

// ==========================================
// 2. CATALOG API
// ==========================================
export const catalogApi = {
  getYogaStyles: () => api.get<ApiResponse<YogaStyle[]>>("/api/catalog/yoga-styles", undefined, { skipAuth: true }),
  getServices: () => api.get<ApiResponse<ServiceItem[]>>("/api/catalog/services", undefined, { skipAuth: true }),
  getConditions: () => api.get<ApiResponse<ConditionItem[]>>("/api/catalog/conditions", undefined, { skipAuth: true }),
  getLanguages: () => api.get<ApiResponse<LanguageItem[]>>("/api/catalog/languages", undefined, { skipAuth: true }),
};

// ==========================================
// 3. INSTRUCTOR & MARKETPLACE API
// ==========================================
export const instructorsApi = {
  // Public marketplace
  getPublicInstructors: (params?: {
    city?: string;
    country?: string;
    teaching_mode?: string;
    style_id?: number;
    service_id?: number;
    condition_id?: number;
    min_price?: number;
    max_price?: number;
    min_rating?: number;
    search?: string;
    featured?: boolean;
    page?: number;
    limit?: number;
  }) => api.get<ApiResponse<InstructorProfile[]>>("/api/instructors", params),

  getPublicInstructorById: (id: string) =>
    api.get<ApiResponse<InstructorProfile>>(`/api/instructors/${id}`),

  // Authenticated instructor profile management
  getMyProfile: () => api.get<ApiResponse<InstructorProfile>>("/api/instructors/me"),

  updateMyProfile: (data: Partial<InstructorProfile>) =>
    api.patch<ApiResponse<InstructorProfile>>("/api/instructors/me", data),

  getMySpecializations: () =>
    api.get<ApiResponse<{ yoga_styles: YogaStyle[]; services: ServiceItem[]; conditions: ConditionItem[] }>>("/api/instructors/me/specializations"),

  updateMySpecializations: (payload: { yoga_style_ids?: number[]; service_ids?: number[]; condition_ids?: Array<{ id: number; years_experience?: number }> }) =>
    api.put<ApiResponse<any>>("/api/instructors/me/specializations", payload),

  getMyLanguages: () =>
    api.get<ApiResponse<LanguageItem[]>>("/api/instructors/me/languages"),

  updateMyLanguages: (payload: { language_ids: number[] }) =>
    api.put<ApiResponse<any>>("/api/instructors/me/languages", payload),

  getMyCertificates: () =>
    api.get<ApiResponse<CertificateItem[]>>("/api/instructors/me/certificates"),

  uploadCertificate: (formData: FormData) =>
    api.upload<ApiResponse<CertificateItem>>("/api/instructors/me/certificates", formData, "POST"),

  deleteCertificate: (id: string) =>
    api.delete<ApiResponse<any>>(`/api/instructors/me/certificates/${id}`),

  getMyGallery: () =>
    api.get<ApiResponse<GalleryItem[]>>("/api/instructors/me/gallery"),

  uploadGalleryImage: (formData: FormData) =>
    api.upload<ApiResponse<GalleryItem>>("/api/instructors/me/gallery", formData, "POST"),

  deleteGalleryImage: (id: string) =>
    api.delete<ApiResponse<any>>(`/api/instructors/me/gallery/${id}`),

  getMyAvailability: () =>
    api.get<ApiResponse<AvailabilitySlot[]>>("/api/instructors/me/availability"),

  updateMyAvailability: (slots: AvailabilitySlot[]) =>
    api.put<ApiResponse<AvailabilitySlot[]>>("/api/instructors/me/availability", { slots }),

  getMyBookings: () =>
    api.get<ApiResponse<BookingSession[]>>("/api/instructors/me/bookings"),
};

// ==========================================
// 4. CLIENT PROFILE API
// ==========================================
export const clientApi = {
  getMyProfile: () => api.get<ApiResponse<ClientProfile>>("/api/clients/me"),
  updateMyProfile: (data: Partial<ClientProfile & { full_name?: string; phone?: string; profile_photo?: string }>) =>
    api.patch<ApiResponse<ClientProfile>>("/api/clients/me", data),
};

// ==========================================
// 5. FAVORITES API
// ==========================================
export const favoritesApi = {
  getFavorites: () => api.get<ApiResponse<InstructorProfile[]>>("/api/favorites"),
  checkFavorite: (instructorId: string) =>
    api.get<ApiResponse<{ is_favorited: boolean }>>(`/api/favorites/${instructorId}`),
  addFavorite: (instructorId: string) =>
    api.post<ApiResponse<any>>(`/api/favorites/${instructorId}`),
  removeFavorite: (instructorId: string) =>
    api.delete<ApiResponse<any>>(`/api/favorites/${instructorId}`),
};

// ==========================================
// 6. BOOKING ENGINE API
// ==========================================
export const bookingsApi = {
  createBooking: (payload: {
    instructor_id: string;
    service_id?: number;
    session_date: string; // YYYY-MM-DD
    start_time: string; // HH:mm
    end_time: string; // HH:mm
    session_mode?: "ONLINE" | "OFFLINE" | "HYBRID";
    location?: string;
    notes?: string;
    is_trial?: boolean;
  }) => api.post<ApiResponse<BookingSession>>("/api/bookings", payload),

  getMyClientBookings: (params?: { status?: string }) =>
    api.get<ApiResponse<BookingSession[]>>("/api/bookings/me", params),

  getBookingById: (id: string) =>
    api.get<ApiResponse<BookingSession>>(`/api/bookings/${id}`),

  acceptBooking: (id: string) =>
    api.patch<ApiResponse<BookingSession>>(`/api/bookings/${id}/accept`),

  rejectBooking: (id: string, reason?: string) =>
    api.patch<ApiResponse<BookingSession>>(`/api/bookings/${id}/reject`, { reason }),

  completeBooking: (id: string) =>
    api.patch<ApiResponse<BookingSession>>(`/api/bookings/${id}/complete`),

  cancelBooking: (id: string, reason: string) =>
    api.post<ApiResponse<BookingSession>>(`/api/bookings/${id}/cancel`, { reason }),

  rescheduleBooking: (id: string, payload: {
    new_session_date: string;
    new_start_time: string;
    new_end_time: string;
    reason?: string;
  }) => api.post<ApiResponse<BookingSession>>(`/api/bookings/${id}/reschedule`, payload),
};

// ==========================================
// 7. REVIEWS API
// ==========================================
export const reviewsApi = {
  getInstructorReviews: (instructorId: string) =>
    api.get<ApiResponse<ReviewItem[]> & { summary?: RatingSummary }>(`/api/reviews/instructors/${instructorId}/reviews`),

  createReview: (instructorId: string, payload: {
    session_id: string;
    rating: number;
    review_title?: string;
    review?: string;
    would_recommend?: boolean;
    anonymous?: boolean;
  }) => api.post<ApiResponse<ReviewItem>>(`/api/reviews/instructors/${instructorId}/reviews`, payload),

  updateReview: (reviewId: string, payload: {
    rating?: number;
    review_title?: string;
    review?: string;
    would_recommend?: boolean;
    anonymous?: boolean;
  }) => api.patch<ApiResponse<ReviewItem>>(`/api/reviews/${reviewId}`, payload),

  deleteReview: (reviewId: string) =>
    api.delete<ApiResponse<any>>(`/api/reviews/${reviewId}`),
};

// ==========================================
// 8. NOTIFICATIONS API
// ==========================================
export const notificationsApi = {
  getNotifications: (params?: { page?: number; limit?: number }) =>
    api.get<ApiResponse<NotificationItem[]>>("/api/notifications", params),

  markAsRead: (id: string) =>
    api.patch<ApiResponse<NotificationItem>>(`/api/notifications/${id}/read`),

  markAllAsRead: () =>
    api.patch<ApiResponse<any>>("/api/notifications/read-all"),
};

// ==========================================
// 9. PAYMENTS & PAYOUTS API
// ==========================================
export const paymentsApi = {
  createPaymentIntent: (bookingId: string, paymentMethod: string = "RAZORPAY") =>
    api.post<ApiResponse<any>>(`/api/payments/bookings/${bookingId}/intent`, { payment_method: paymentMethod }),

  getBookingPaymentDetails: (bookingId: string) =>
    api.get<ApiResponse<{ booking_id: string; session_title: string; session_fee: number; payment_status: string; payments: PaymentRecord[] }>>(`/api/payments/bookings/${bookingId}`),

  getInstructorPayouts: () =>
    api.get<ApiResponse<InstructorPayout[]>>("/api/payments/instructor/payouts"),
};

// ==========================================
// 10. ADMIN MANAGEMENT API
// ==========================================
export const adminApi = {
  getInstructors: (params?: {
    account_status?: string;
    verification_level?: string;
    profile_status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) => api.get<ApiResponse<InstructorProfile[]>>("/api/admin/instructors", params),

  updateInstructorStatus: (id: string, payload: { account_status?: string; profile_status?: string }) =>
    api.patch<ApiResponse<any>>(`/api/admin/instructors/${id}/status`, payload),

  updateInstructorVerification: (id: string, payload: { verified: boolean; verification_level: string }) =>
    api.patch<ApiResponse<any>>(`/api/admin/instructors/${id}/verification`, payload),

  verifyCertificate: (id: string, payload: { verification_status: string; rejection_reason?: string }) =>
    api.patch<ApiResponse<any>>(`/api/admin/certificates/${id}/verify`, payload),

  getBookings: (params?: { status?: string; instructor_id?: string; client_id?: string; search?: string }) =>
    api.get<ApiResponse<BookingSession[]>>("/api/admin/bookings", params),

  getUsers: (params?: { role?: string; account_status?: string; search?: string }) =>
    api.get<ApiResponse<User[]>>("/api/admin/users", params),

  getReviews: (params?: { review_status?: string; rating?: number; instructor_id?: string }) =>
    api.get<ApiResponse<ReviewItem[]>>("/api/admin/reviews", params),

  moderateReview: (id: string, review_status: "VISIBLE" | "HIDDEN" | "REPORTED") =>
    api.patch<ApiResponse<ReviewItem>>(`/api/admin/reviews/${id}/moderate`, { review_status }),
};
