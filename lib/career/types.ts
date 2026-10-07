
export type VacancyStatus = "open" | "closed";

export type JobType = "full-time" | "part-time" | "contract" | "internship";

export type Vacancy = {
  id: string;
  restaurantSlug: string;
  restaurantName: string;
  title: string;
  department: string;
  description: string;
  jobType: JobType;
  location: string;
  requirements: string[];
  openings: number;
  deadline: string;              // ISO date "YYYY-MM-DD"
  status: VacancyStatus;
  salaryMin?: number | null;
  salaryMax?: number | null;
  createdAt: string;
  updatedAt?: string;
};

export type CreateVacancyInput = Omit<Vacancy, "id" | "createdAt" | "updatedAt">;

export type ApplicationStatus = "new" | "shortlisted" | "hired" | "rejected";

export type Application = {
  id: string;
  restaurantSlug: string;
  restaurantName: string;   
  vacancyId: string;
  vacancyTitle: string;
  fullName: string;
  email?: string;
  phone: string;
  experienceYears?: number | null;
  cvFileName?: string | null;
  coverNote?: string | null;
  appliedAt: string;
  status: ApplicationStatus;
};

export type CreateApplicationInput = Omit<
  Application,
  "id" | "appliedAt" | "status"
>;