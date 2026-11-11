

export type VacancyStatus = "draft" | "open" | "closed";

export type JobType = "full-time" | "part-time" | "contract" | "internship";

export type Vacancy = {
  id: number;
  restaurantId: number;
  restaurantSlug: string;
  restaurantName: string;
  title: string;
  department: string;
  description: string;
  jobType: JobType;
  jobTypeLabel?: string;
  location: string;
  requirements: string[];
  openings: number;
  deadline: string | null;
  status: VacancyStatus;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryRange?: string;         // preformatted by the backend
  isExpired?: boolean;
  isAcceptingApplications?: boolean;
  applicationsCount?: number;
  newApplicationsCount?: number;
  createdAt: string;            // from created_on
  updatedAt?: string;           // from updated_on
};

export type CreateVacancyInput = {
  title: string;
  department: string;
  description: string;
  jobType: JobType;
  location: string;
  requirements: string[];
  openings: number;
  deadline: string;
  salaryMin?: number | null;
  salaryMax?: number | null;
  status: VacancyStatus;
};

// ─── Application ────────────────────────────────────────────────────────────

export type ApplicationStatus = "new" | "shortlisted" | "hired" | "rejected";

export type Application = {
  id: number;
  vacancyId: number;
  vacancyTitle: string;
  restaurantId: number;
  restaurantSlug: string;
  restaurantName: string;
  fullName: string;
  phone: string;
  email?: string;
  experienceYears?: number | null;
  cvFileName?: string | null;
  cvUrl?: string | null;
  coverNote?: string | null;
  status: ApplicationStatus;
  statusLabel?: string;
  appliedAt: string;
  reviewedByName?: string;
  reviewedAt?: string | null;
};

export type CreateApplicationInput = {
  vacancyId: number;
  fullName: string;
  phone: string;
  email?: string;
  experienceYears?: number;
  coverNote?: string;
  cvFile?: File | null;
};