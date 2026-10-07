import { vacancies } from "./data";
import {
  Application,
  ApplicationStatus,
  CreateApplicationInput,
  CreateVacancyInput,
  Vacancy,
} from "./types";

// Demo only: in-memory copy of the static data. Resets on refresh.
let store: Vacancy[] = [...vacancies];

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Vacancies
// ---------------------------------------------------------------------------

// Main site: open vacancies from all restaurants
export async function getAllVacancies(): Promise<Vacancy[]> {
  await delay();
  return store.filter((v) => v.status === "open");
}

// Restaurant careers page: open vacancies of one restaurant
export async function getVacanciesByRestaurant(slug: string): Promise<Vacancy[]> {
  await delay();
  return store.filter((v) => v.restaurantSlug === slug && v.status === "open");
}

// Admin: all vacancies of one restaurant, including draft and closed
export async function getAdminVacancies(slug: string): Promise<Vacancy[]> {
  await delay();
  return store.filter((v) => v.restaurantSlug === slug);
}

export async function getVacancy(id: string): Promise<Vacancy | undefined> {
  await delay();
  return store.find((v) => v.id === id);
}

export async function createVacancy(
  input: CreateVacancyInput & { restaurantName: string }
): Promise<Vacancy> {
  await delay();
  const vacancy: Vacancy = {
    ...input,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  store = [vacancy, ...store];
  return vacancy;
}

export async function updateVacancyStatus(id: string, status: Vacancy["status"]) {
  await delay();
  store = store.map((v) => (v.id === id ? { ...v, status } : v));
}

export async function deleteVacancy(id: string) {
  await delay();
  store = store.filter((v) => v.id !== id);
}

// ---------------------------------------------------------------------------
// Applications
// Demo only: saved in localStorage so they survive a page refresh.
// ---------------------------------------------------------------------------

const APPLICATIONS_KEY = "yn_applications";

function readApplications(): Application[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(APPLICATIONS_KEY) || "[]");
  } catch {
    return [];
  }
}

function writeApplications(applications: Application[]) {
  localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(applications));
}

// Public: a candidate applies for a vacancy
export async function createApplication(
  input: CreateApplicationInput
): Promise<Application> {
  await delay(600);
  const application: Application = {
    ...input,
    id: crypto.randomUUID(),
    status: "new",
    appliedAt: new Date().toISOString(),
  };
  writeApplications([application, ...readApplications()]);
  return application;
}

// Admin: applications that belong to one restaurant only
export async function getApplicationsByRestaurant(
  slug: string
): Promise<Application[]> {
  await delay();
  return readApplications().filter((a) => a.restaurantSlug === slug);
}

export async function updateApplicationStatus(
  id: string,
  status: ApplicationStatus
) {
  await delay(150);
  writeApplications(
    readApplications().map((a) => (a.id === id ? { ...a, status } : a))
  );
}