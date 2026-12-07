import { toApplication, toVacancy } from "./map";
import type {
  Application,
  ApplicationStatus,
  CreateApplicationInput,
  CreateVacancyInput,
  Vacancy,
  VacancyStatus,
} from "./types";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "";
const REVALIDATE = 60;

async function api<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("access_token") // adapt to your key
      : null;

  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${BASE_URL}${path}`, { ...init, headers });

  if (res.status === 204) return undefined as T;

  const body = await res.json().catch(() => null);

  if (!res.ok) {
    // Backend envelope: { success, message, errors }
    const message =
      body?.message ??
      body?.errors?.detail ??
      (Array.isArray(body?.errors)
        ? body.errors[0]
        : "Request failed.");
    const err: any = new Error(message);
    err.status = res.status;
    err.errors = body?.errors ?? {};
    throw err;
  }

  return body as T;
}

async function fetchVacanciesServer(
  params: URLSearchParams
): Promise<Vacancy[]> {
  try {
    const res = await fetch(
      `${BASE_URL}/api/v1/careers/vacancies/?${params}`,
      {
        next: { revalidate: REVALIDATE },
        signal: AbortSignal.timeout(10000), // fail fast instead of hanging
      }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results ?? []).map(toVacancy);
  } catch (err) {
    console.error("Failed to fetch vacancies:", err);
    return []; // never let a network error crash the build
  }
}
export async function getAllVacancies(): Promise<Vacancy[]> {
  return fetchVacanciesServer(new URLSearchParams({ page_size: "100" }));
}

export async function getVacanciesByRestaurant(
  slug: string
): Promise<Vacancy[]> {
  return fetchVacanciesServer(
    new URLSearchParams({ restaurant: slug, page_size: "100" })
  );
}

export async function getVacancy(id: number): Promise<Vacancy | undefined> {
  try {
    const res = await fetch(`${BASE_URL}/api/v1/careers/vacancies/${id}/`, {
      next: { revalidate: REVALIDATE },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return undefined;
    return toVacancy(await res.json());
  } catch (err) {
    console.error(`Failed to fetch vacancy ${id}:`, err);
    return undefined;
  }
}

export async function createApplication(
  input: CreateApplicationInput
): Promise<Application> {
  const form = new FormData();
  form.append("vacancy", String(input.vacancyId));
  form.append("full_name", input.fullName.trim());
  form.append("phone", input.phone);
  if (input.email?.trim()) form.append("email", input.email.trim());
  form.append("experience_years", String(input.experienceYears ?? 0));
  if (input.coverNote?.trim()) form.append("cover_note", input.coverNote.trim());
  if (input.cvFile) form.append("cv", input.cvFile);   // ← the file itself

  const res = await fetch(`${BASE_URL}/api/v1/careers/applications/`, {
    method: "POST",
    body: form,
    // Do NOT set Content-Type — the browser adds the multipart boundary
  });

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      body?.message ??
      body?.errors?.detail ??
      body?.errors?.phone?.[0] ??
      body?.errors?.cv?.[0] ??
      body?.errors?.full_name?.[0] ??
      "Failed to submit application.";
    throw new Error(message);
  }
  return toApplication(body);
}


export async function getAdminVacancies(): Promise<Vacancy[]> {
  const data = await api<any>(
    "/api/v1/admin/careers/vacancies/?page_size=100"
  );
  return (data.results ?? []).map(toVacancy);
}

export async function createVacancy(
  input: CreateVacancyInput
): Promise<Vacancy> {
  const payload = {
    title: input.title,
    department: input.department,
    description: input.description,
    job_type: input.jobType,
    location: input.location,
    requirements: input.requirements,
    openings: input.openings,
    deadline: input.deadline,
    salary_min: input.salaryMin ?? null,
    salary_max: input.salaryMax ?? null,
    status: input.status,
  };
  const data = await api<any>("/api/v1/admin/careers/vacancies/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return toVacancy(data);
}

export async function updateVacancy(
  id: number,
  input: CreateVacancyInput
): Promise<Vacancy> {
  const payload = {
    title: input.title,
    department: input.department,
    description: input.description,
    job_type: input.jobType,
    location: input.location,
    requirements: input.requirements,
    openings: input.openings,
    deadline: input.deadline,
    salary_min: input.salaryMin ?? null,
    salary_max: input.salaryMax ?? null,
    status: input.status,
  };
  const data = await api<any>(`/api/v1/admin/careers/vacancies/${id}/`, {
    method: "PATCH",              
    body: JSON.stringify(payload),
  });
  return toVacancy(data);
}
export async function updateVacancyStatus(
  id: number,
  status: VacancyStatus
): Promise<Vacancy> {
  const data = await api<any>(
    `/api/v1/admin/careers/vacancies/${id}/status/`,
    { method: "POST", body: JSON.stringify({ status }) }
  );
  return toVacancy(data);
}

export async function deleteVacancy(id: number): Promise<void> {
  await api<void>(`/api/v1/admin/careers/vacancies/${id}/`, {
    method: "DELETE",
  });
}


export async function getApplicationsByRestaurant(): Promise<Application[]> {
  const data = await api<any>(
    "/api/v1/admin/careers/applications/?page_size=100"
  );
  return (data.results ?? []).map(toApplication);
}

export async function updateApplicationStatus(
  id: number,
  status: ApplicationStatus
): Promise<Application> {
  const data = await api<any>(
    `/api/v1/admin/careers/applications/${id}/`,
    { method: "PATCH", body: JSON.stringify({ status }) }
  );
  return toApplication(data);
}