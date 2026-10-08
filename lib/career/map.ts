// lib/career/map.ts
import type { Application, Vacancy } from "./types";

export function toVacancy(v: any): Vacancy {
  return {
    id: v.id,
    restaurantId: v.restaurant,
    restaurantSlug: v.restaurant_slug,
    restaurantName: v.restaurant_name,
    title: v.title,
    department: v.department,
    description: v.description,
    jobType: v.job_type,
    jobTypeLabel: v.job_type_label,
    location: v.location,
    requirements: Array.isArray(v.requirements) ? v.requirements : [],
    openings: v.openings,
    deadline: v.deadline ?? null,
    status: v.status,
    salaryMin: v.salary_min ?? null,
    salaryMax: v.salary_max ?? null,
    salaryRange: v.salary_range ?? "",
    isExpired: v.is_expired,
    isAcceptingApplications: v.is_accepting_applications,
    applicationsCount: v.applications_count,
    newApplicationsCount: v.new_applications_count,
    createdAt: v.created_on,
    updatedAt: v.updated_on,
  };
}

export function toApplication(a: any): Application {
  return {
    id: a.id,
    vacancyId: a.vacancy,
    vacancyTitle: a.vacancy_title,
    restaurantId: a.restaurant,
    restaurantSlug: a.restaurant_slug,
    restaurantName: a.restaurant_name,
    fullName: a.full_name,
    phone: a.phone,
    email: a.email || undefined,
    experienceYears: a.experience_years,
    cvFileName: a.cv_file_name || null,
    cvUrl: a.cv_url || null,
    coverNote: a.cover_note || null,
    status: a.status,
    statusLabel: a.status_label,
    appliedAt: a.applied_at,
    reviewedByName: a.reviewed_by_name,
    reviewedAt: a.reviewed_at,
  };
}