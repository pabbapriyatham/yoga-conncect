import { prisma } from "../lib/prisma";

export async function calculateAndSaveProfileCompletion(instructorId: string): Promise<number> {
    const instructor = await prisma.instructors.findUnique({
        where: { id: instructorId },
        include: {
            instructor_yoga_styles: true,
            instructor_services: true,
            instructor_conditions: true,
            instructor_languages: true,
            instructor_certificates: true,
            instructor_gallery: true,
            availability: true,
        },
    });

    if (!instructor) return 0;

    let score = 0;

    // 1. Basic Profile (headline and bio) - 15 points
    if (instructor.headline && instructor.headline.trim().length > 0) score += 7;
    if (instructor.bio && instructor.bio.trim().length >= 20) score += 8;

    // 2. Experience & Teaching Mode - 10 points
    if ((instructor.experience_years && instructor.experience_years > 0) || (instructor.years_teaching && instructor.years_teaching > 0)) {
        score += 5;
    }
    if (instructor.teaching_mode && instructor.teaching_mode.trim().length > 0) {
        score += 5;
    }

    // 3. Location (City & Country) - 10 points
    if (instructor.city && instructor.city.trim().length > 0) score += 5;
    if (instructor.country && instructor.country.trim().length > 0) score += 5;

    // 4. Pricing (hourly_rate) - 10 points
    if (instructor.hourly_rate && Number(instructor.hourly_rate) > 0) {
        score += 10;
    }

    // 5. Yoga Styles (at least 1) - 15 points
    if (instructor.instructor_yoga_styles.length > 0) {
        score += 15;
    }

    // 6. Services (at least 1) - 10 points
    if (instructor.instructor_services.length > 0) {
        score += 10;
    }

    // 7. Conditions (at least 1) - 5 points
    if (instructor.instructor_conditions.length > 0) {
        score += 5;
    }

    // 8. Languages (at least 1) - 10 points
    if (instructor.instructor_languages.length > 0) {
        score += 10;
    }

    // 9. Certificates (at least 1 uploaded) - 10 points
    if (instructor.instructor_certificates.length > 0) {
        score += 10;
    }

    // 10. Gallery or Banner - 10 points
    if (instructor.instructor_gallery.length > 0 || (instructor.profile_banner && instructor.profile_banner.trim().length > 0)) {
        score += 10;
    }

    // 11. Availability (at least 1 slot) - 5 points
    if (instructor.availability.length > 0) {
        score += 5;
    }

    const finalScore = Math.min(100, Math.max(0, score));

    if (instructor.profile_completion !== finalScore) {
        await prisma.instructors.update({
            where: { id: instructorId },
            data: { profile_completion: finalScore },
        });
    }

    return finalScore;
}
