import { Page } from '@playwright/test';

export const mockCatalogStyles = {
  data: [
    { id: 1, style_name: 'Hatha Yoga' },
    { id: 2, style_name: 'Vinyasa Yoga' },
    { id: 3, style_name: 'Ashtanga Yoga' },
    { id: 4, style_name: 'Yin Yoga' }
  ]
};

export const mockCatalogServices = {
  data: [
    { id: 10, service_name: '1-on-1 Private Session' },
    { id: 11, service_name: 'Group Practice' },
    { id: 12, service_name: 'Therapeutic Yoga' }
  ]
};

export const mockCatalogLanguages = {
  data: [
    { id: 100, language_name: 'English' },
    { id: 101, language_name: 'Hindi' },
    { id: 102, language_name: 'Sanskrit' }
  ]
};

export const mockInstructorsList = {
  success: true,
  data: [
    {
      id: 'inst-1111-1111-1111-111111111111',
      headline: 'Certified Ashtanga & Vinyasa Master with 12 Years Experience',
      bio: 'Deepening mindful movement, breath regulation and personalized alignment.',
      city: 'Bengaluru',
      country: 'India',
      hourly_rate: 1500,
      average_rating: 4.9,
      total_reviews: 38,
      verified: true,
      is_favorited: false,
      teaching_mode: 'HYBRID',
      profile_banner: 'https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=800&q=80',
      user: {
        full_name: 'Aarav Sharma',
        profile_photo: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80'
      }
    },
    {
      id: 'inst-2222-2222-2222-222222222222',
      headline: 'Restorative Yin Yoga & Sound Meditation Specialist',
      bio: 'Gentle, somatic practices designed to soothe the nervous system.',
      city: 'Mumbai',
      country: 'India',
      hourly_rate: 1200,
      average_rating: 4.8,
      total_reviews: 24,
      verified: true,
      is_favorited: true,
      teaching_mode: 'ONLINE',
      profile_banner: null,
      user: {
        full_name: 'Priya Patel',
        profile_photo: null
      }
    }
  ],
  pagination: {
    page: 1,
    limit: 12,
    total: 2,
    total_pages: 1
  }
};

export const mockInstructorDetail = {
  success: true,
  data: {
    id: 'inst-1111-1111-1111-111111111111',
    headline: 'Certified Ashtanga & Vinyasa Master with 12 Years Experience',
    bio: 'Deepening mindful movement, breath regulation and personalized alignment. Trained directly in Mysore.',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    timezone: 'Asia/Kolkata',
    hourly_rate: 1500,
    currency: 'INR',
    average_rating: 4.9,
    total_reviews: 38,
    verified: true,
    teaching_mode: 'HYBRID',
    experience_years: 12,
    qualification: 'RYT-500 Yoga Alliance Certified',
    profile_banner: 'https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=800&q=80',
    user: {
      full_name: 'Aarav Sharma',
      profile_photo: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80'
    },
    yoga_styles: [
      { id: 1, style_name: 'Hatha Yoga' },
      { id: 2, style_name: 'Vinyasa Yoga' }
    ],
    services: [
      { id: 10, service_name: '1-on-1 Private Session' },
      { id: 11, service_name: 'Group Practice' }
    ],
    languages: [
      { id: 100, language_name: 'English' },
      { id: 101, language_name: 'Hindi' }
    ],
    certificates: [
      { id: 'cert-1', certificate_name: '500-Hour Advanced Teacher Training', issuing_organization: 'Yoga Alliance', verification_status: 'VERIFIED' }
    ],
    availability: [
      { id: 'av-1', day_of_week: 1, start_time: '07:00', end_time: '11:00', is_available: true },
      { id: 'av-2', day_of_week: 3, start_time: '17:00', end_time: '20:00', is_available: true }
    ],
    gallery: [
      { id: 'gal-1', image_url: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=400&q=80', caption: 'Morning Mysore Studio' }
    ],
    recent_reviews: [
      { id: 'rev-1', rating: 5, review_title: 'Transformative instructor', review: 'Aarav is mindful, punctual, and creates deep awareness of breath.', reviewer: { full_name: 'Ananya Rao' } }
    ]
  }
};

export const mockStudentSession = {
  token: 'mock-student-jwt-token-xyz',
  user: {
    id: 'usr-student-0001',
    full_name: 'Sunita Mehra',
    email: 'sunita.student@example.com',
    phone: '+919876543210',
    role: 'CLIENT',
    account_status: 'ACTIVE'
  }
};

export const mockInstructorSession = {
  token: 'mock-instructor-jwt-token-xyz',
  user: {
    id: 'usr-instructor-0001',
    full_name: 'Aarav Sharma',
    email: 'aarav.sharma@example.com',
    phone: '+919876543211',
    role: 'INSTRUCTOR',
    account_status: 'ACTIVE'
  }
};

export const mockAdminSession = {
  token: 'mock-admin-jwt-token-xyz',
  user: {
    id: 'usr-admin-0001',
    full_name: 'Yogasphere Super Admin',
    email: 'admin@yogasphere.internal',
    phone: '+919876543299',
    role: 'ADMIN',
    account_status: 'ACTIVE'
  }
};

export const mockStudentBookings = {
  data: [
    {
      id: 'book-001',
      session_title: 'Morning Vinyasa Flow',
      session_date: '2026-11-20T00:00:00.000Z',
      start_time: '08:00:00',
      end_time: '09:00:00',
      session_status: 'CONFIRMED',
      payment_status: 'PAID',
      session_fee: 1500,
      instructors: {
        id: 'inst-1111-1111-1111-111111111111',
        timezone: 'Asia/Kolkata',
        users_instructors_user_idTousers: { full_name: 'Aarav Sharma' }
      },
      services: { service_name: '1-on-1 Private Session' },
      reviews: []
    },
    {
      id: 'book-002',
      session_title: 'Evening Breathwork & Pranayama',
      session_date: '2026-11-25T00:00:00.000Z',
      start_time: '18:00:00',
      end_time: '19:00:00',
      session_status: 'PENDING',
      payment_status: 'PENDING',
      session_fee: 1200,
      instructors: {
        id: 'inst-2222-2222-2222-222222222222',
        timezone: 'Asia/Kolkata',
        users_instructors_user_idTousers: { full_name: 'Priya Patel' }
      },
      services: { service_name: 'Therapeutic Yoga' },
      reviews: []
    }
  ]
};

export const mockStudentFavorites = {
  data: [
    {
      id: 'inst-2222-2222-2222-222222222222',
      full_name: 'Priya Patel',
      headline: 'Restorative Yin Yoga & Sound Meditation Specialist',
      city: 'Mumbai',
      hourly_rate: 1200,
      average_rating: 4.8,
      total_reviews: 24,
      verified: true
    }
  ]
};

export const mockStudentNotifications = {
  data: [
    {
      id: 'notif-001',
      title: 'Booking Confirmed',
      message: 'Aarav Sharma confirmed your session for Nov 20 at 08:00 AM.',
      is_read: false,
      created_at: '2026-11-10T22:30:00.000Z'
    }
  ],
  summary: { unread_count: 1 }
};

export const mockStudentProfile = {
  data: {
    users: {
      full_name: 'Sunita Mehra',
      email: 'sunita.student@example.com',
      phone: '+919876543210',
      preferred_language: 'English'
    },
    preferred_language: 'English',
    yoga_experience: 'Intermediate practitioner (3 years)',
    fitness_goals: 'Flexibility, stress relief and mindful posture.',
    preferred_session_type: '1-on-1 Private Session'
  }
};

export async function setupMockRoutes(page: Page, options: { role?: 'CLIENT' | 'INSTRUCTOR' | 'ADMIN' | null } = {}) {
  await page.route('**/api/catalog/yoga-styles', route => route.fulfill({ json: mockCatalogStyles }));
  await page.route('**/api/catalog/services', route => route.fulfill({ json: mockCatalogServices }));
  await page.route('**/api/catalog/languages', route => route.fulfill({ json: mockCatalogLanguages }));
  await page.route('**/api/instructors?*', route => route.fulfill({ json: mockInstructorsList }));
  await page.route('**/api/instructors/*', route => route.fulfill({ json: mockInstructorDetail }));

  if (options.role === 'CLIENT') {
    await page.route('**/api/auth/me', route => route.fulfill({ json: { success: true, user: mockStudentSession.user } }));
    await page.route('**/api/bookings/me?*', route => route.fulfill({ json: mockStudentBookings }));
    await page.route('**/api/favorites', route => route.fulfill({ json: mockStudentFavorites }));
    await page.route('**/api/favorites/*', route => route.fulfill({ json: { success: true, message: 'Updated' } }));
    await page.route('**/api/notifications?*', route => route.fulfill({ json: mockStudentNotifications }));
    await page.route('**/api/clients/me', route => route.fulfill({ json: mockStudentProfile }));
    await page.route('**/api/payments/bookings/*', route => route.fulfill({ json: { success: true, data: { booking_id: 'book-001', session_title: 'Morning Vinyasa Flow', payment_status: 'PAID', session_fee: 1500, payments: [{ currency: 'INR' }] } } }));
  } else if (options.role === 'INSTRUCTOR') {
    await page.route('**/api/auth/me', route => route.fulfill({ json: { success: true, user: mockInstructorSession.user } }));
    await page.route('**/api/instructors/me', route => route.fulfill({ json: { success: true, data: { ...mockInstructorDetail.data, profile_status: 'PUBLISHED', profile_completion: 95 } } }));
    await page.route('**/api/instructors/me/availability', route => route.fulfill({ json: { success: true, data: mockInstructorDetail.data.availability } }));
    await page.route('**/api/instructors/me/blocked-dates', route => route.fulfill({ json: { success: true, data: [{ date: '2026-12-25', reason: 'Holiday' }] } }));
    await page.route('**/api/instructors/me/bookings?*', route => route.fulfill({ json: { success: true, data: mockStudentBookings.data } }));
    await page.route('**/api/instructors/me/certificates', route => route.fulfill({ json: { success: true, data: mockInstructorDetail.data.certificates } }));
    await page.route('**/api/instructors/me/gallery', route => route.fulfill({ json: { success: true, data: mockInstructorDetail.data.gallery } }));
    await page.route('**/api/instructors/me/specializations', route => route.fulfill({ json: { success: true, data: { yoga_styles: [1, 2], services: [10], conditions: [] } } }));
    await page.route('**/api/instructors/me/languages', route => route.fulfill({ json: { success: true, data: [{ id: 100, language_name: 'English' }] } }));
    await page.route('**/api/payments/instructor/payouts', route => route.fulfill({ json: { success: true, data: [{ id: 'payout-1', invoice_number: 'INV-2026-001', amount: 1350, currency: 'INR', transaction_status: 'SETTLED' }] } }));
    await page.route('**/api/notifications?*', route => route.fulfill({ json: mockStudentNotifications }));
  } else if (options.role === 'ADMIN') {
    await page.route('**/api/auth/me', route => route.fulfill({ json: { success: true, user: mockAdminSession.user } }));
  } else {
    await page.route('**/api/auth/me', route => route.fulfill({ status: 401, json: { message: 'Unauthorized' } }));
  }
}
