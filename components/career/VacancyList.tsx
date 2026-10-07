"use client";

import { useMemo, useState, useEffect } from "react";
import { Vacancy } from "@/lib/career/types";
import VacancyCard from "./VacancyCard";
import {
  Search, X, SlidersHorizontal, ChevronDown, ChevronLeft,
  ChevronRight, Briefcase, Building2, MapPin, ArrowUpDown,
} from "lucide-react";

interface Props {
  vacancies: Vacancy[];
  showRestaurant?: boolean;
}

const ITEMS_PER_PAGE = 9;

export default function VacancyList({
  vacancies,
  showRestaurant = false,
}: Props) {
  const [query, setQuery] = useState("");
  const [restaurant, setRestaurant] = useState("all");
  const [department, setDepartment] = useState("All");
  const [location, setLocation] = useState("All");
  const [sortBy, setSortBy] = useState<"newest" | "deadline" | "title">("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Unique restaurants with counts
  const restaurants = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>();
    vacancies.forEach((v) => {
      const cur = map.get(v.restaurantSlug);
      map.set(v.restaurantSlug, {
        name: v.restaurantName,
        count: (cur?.count ?? 0) + 1,
      });
    });
    return Array.from(map, ([slug, r]) => ({ slug, ...r })).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [vacancies]);

  const departments = useMemo(
    () => ["All", ...Array.from(new Set(vacancies.map((v) => v.department))).filter(Boolean).sort()],
    [vacancies]
  );

  const locations = useMemo(
    () => ["All", ...Array.from(new Set(vacancies.map((v) => v.location))).filter(Boolean).sort()],
    [vacancies]
  );

  // Filter + sort
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = vacancies.filter((v) => {
      if (v.status && v.status !== "open") return false;
      if (restaurant !== "all" && v.restaurantSlug !== restaurant) return false;
      if (department !== "All" && v.department !== department) return false;
      if (location !== "All" && v.location !== location) return false;
      if (!q) return true;
      return [v.title, v.restaurantName, v.department, v.location, v.description]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

    // Sort
  if (sortBy === "newest") {
  list.sort((a, b) => {
    const aT = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bT = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bT - aT;
  });
} else if (sortBy === "deadline") {
  list.sort((a, b) => {
    if (!a.deadline) return 1;
    if (!b.deadline) return -1;
    return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
  });
} else {
  list.sort((a, b) => a.title.localeCompare(b.title));
}

    return list;
  }, [vacancies, query, restaurant, department, location, sortBy]);

  // Reset page on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [query, restaurant, department, location, sortBy]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const startIdx = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginated = filtered.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  const hasFilters =
    query !== "" ||
    restaurant !== "all" ||
    department !== "All" ||
    location !== "All";

  const reset = () => {
    setQuery("");
    setRestaurant("all");
    setDepartment("All");
    setLocation("All");
  };

  const goToPage = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-6">
      {/* ─── Search + Sort Bar ─── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search job, restaurant, location..."
              className="w-full pl-10 pr-9 py-3 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 transition-all"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Restaurant filter (only if showRestaurant) */}
          {showRestaurant && (
            <div className="relative">
              <select
                value={restaurant}
                onChange={(e) => setRestaurant(e.target.value)}
                className="appearance-none w-full lg:w-64 pl-10 pr-10 py-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 font-medium text-gray-700 cursor-pointer"
              >
                <option value="all">All restaurants ({vacancies.length})</option>
                {restaurants.map((r) => (
                  <option key={r.slug} value={r.slug}>
                    {r.name} ({r.count})
                  </option>
                ))}
              </select>
              <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
          )}

          {/* Sort */}
          <div className="relative">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="appearance-none w-full lg:w-52 pl-10 pr-10 py-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 font-medium text-gray-700 cursor-pointer"
            >
              <option value="newest">Newest First</option>
              <option value="deadline">Deadline Soon</option>
              <option value="title">A → Z</option>
            </select>
            <ArrowUpDown className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>

          {/* Mobile filter toggle */}
          <button
            onClick={() => setShowMobileFilters(!showMobileFilters)}
            className="lg:hidden inline-flex items-center justify-center gap-2 px-4 py-3 border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 transition-colors"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
            {hasFilters && <span className="w-2 h-2 rounded-full bg-amber-500" />}
          </button>
        </div>

        {/* Desktop filters */}
        <div className="hidden lg:flex items-center gap-2 mt-3 pt-3 border-t border-gray-100">
          <FilterPill
            label="Department"
            value={department}
            options={departments}
            onChange={setDepartment}
            icon={Briefcase}
          />
          <FilterPill
            label="Location"
            value={location}
            options={locations}
            onChange={setLocation}
            icon={MapPin}
          />
          {hasFilters && (
            <button
              onClick={reset}
              className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
            >
              <X className="w-3 h-3" />
              Clear all
            </button>
          )}
        </div>

        {/* Mobile filters */}
        {showMobileFilters && (
          <div className="lg:hidden mt-3 pt-3 border-t border-gray-100 space-y-3 animate-in slide-in-from-top-2 duration-200">
            <MobileFilter
              label="Department"
              value={department}
              options={departments}
              onChange={setDepartment}
            />
            <MobileFilter
              label="Location"
              value={location}
              options={locations}
              onChange={setLocation}
            />
            {hasFilters && (
              <button
                onClick={reset}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
              >
                <X className="w-3 h-3" />
                Clear all filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* ─── Department Chips (Quick filter) ─── */}
      {departments.length > 2 && (
        <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
          {departments.map((d) => (
            <button
              key={d}
              onClick={() => setDepartment(d)}
              className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all ${
                d === department
                  ? "border-[#513012] bg-[#513012] text-white shadow-sm"
                  : "border-gray-200 bg-white text-gray-600 hover:border-[#513012]/40 hover:text-[#513012]"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      )}

      {/* ─── Results Count ─── */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-600">
          Showing{" "}
          <span className="font-bold text-[#513012]">
            {filtered.length === 0 ? 0 : startIdx + 1}–{Math.min(startIdx + ITEMS_PER_PAGE, filtered.length)}
          </span>{" "}
          of{" "}
          <span className="font-bold text-[#513012]">{filtered.length}</span>{" "}
          {filtered.length === 1 ? "position" : "positions"}
        </p>
        {totalPages > 1 && (
          <p className="text-xs text-gray-400 hidden sm:block">
            Page {currentPage} of {totalPages}
          </p>
        )}
      </div>

      {/* ─── Vacancy Grid ─── */}
      {paginated.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-12 sm:p-16 text-center">
          <div className="w-20 h-20 rounded-full bg-amber-50 flex items-center justify-center mx-auto mb-5">
            <span className="text-4xl">{hasFilters ? "🔍" : "💼"}</span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-gray-700 mb-2">
            {hasFilters ? "No matching positions" : "No open positions"}
          </h3>
          <p className="text-sm text-gray-500 max-w-md mx-auto mb-6">
            {hasFilters
              ? "Try adjusting your search or filters to find more opportunities."
              : "There are currently no open positions. Check back soon!"}
          </p>
          {hasFilters && (
            <button
              onClick={reset}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#513012] text-white text-sm font-semibold rounded-xl hover:bg-[#3f250e] transition-colors"
            >
              <X className="w-4 h-4" />
              Clear all filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {paginated.map((v) => (
            <VacancyCard key={v.id} vacancy={v} showRestaurant={showRestaurant} />
          ))}
        </div>
      )}

      {/* ─── Pagination ─── */}
      {totalPages > 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={goToPage}
        />
      )}
    </div>
  );
}

// ─── Filter Pill (Desktop) ───
function FilterPill({
  label,
  value,
  options,
  onChange,
  icon: Icon,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
  icon?: any;
}) {
  const isActive = value !== "All" && value !== "all";
  return (
    <div className="relative">
      {Icon && (
        <Icon
          className={`absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none ${
            isActive ? "text-white" : "text-gray-400"
          }`}
        />
      )}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`appearance-none pl-9 pr-8 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer focus:outline-none ${
          isActive
            ? "bg-[#513012] text-white border-[#513012]"
            : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
        }`}
      >
        <option value={label === "Department" || label === "Location" ? "All" : "all"}>
          {label}: All
        </option>
        {options
          .filter((o) => o !== "All" && o !== "all")
          .map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
      </select>
      <ChevronDown
        className={`absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none ${
          isActive ? "text-white" : "text-gray-400"
        }`}
      />
    </div>
  );
}

// ─── Mobile Filter ───
function MobileFilter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-500 mb-1.5">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o === "All" ? `All ${label}s` : o}
          </option>
        ))}
      </select>
    </div>
  );
}

// ─── Pagination ───
function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  const pages = useMemo(() => {
    const result: (number | "...")[] = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible + 2) {
      for (let i = 1; i <= totalPages; i++) result.push(i);
      return result;
    }

    result.push(1);
    let start = Math.max(2, currentPage - 1);
    let end = Math.min(totalPages - 1, currentPage + 1);

    if (currentPage <= 3) {
      start = 2;
      end = Math.min(maxVisible, totalPages - 1);
    }
    if (currentPage >= totalPages - 2) {
      start = Math.max(2, totalPages - maxVisible + 1);
      end = totalPages - 1;
    }

    if (start > 2) result.push("...");
    for (let i = start; i <= end; i++) result.push(i);
    if (end < totalPages - 1) result.push("...");

    result.push(totalPages);
    return result;
  }, [currentPage, totalPages]);

  return (
    <div className="flex items-center justify-center gap-1.5 pt-6">
      <button
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        aria-label="Previous page"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {pages.map((p, i) =>
        p === "..." ? (
          <span key={`ellipsis-${i}`} className="px-2 text-gray-400 select-none">
            …
          </span>
        ) : (
          <button
            key={p}
            onClick={() => onPageChange(p)}
            className={`inline-flex items-center justify-center min-w-[40px] h-10 px-3 rounded-xl text-sm font-semibold transition-all ${
              currentPage === p
                ? "bg-[#513012] text-white shadow-md"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50 hover:border-gray-300"
            }`}
          >
            {p}
          </button>
        )
      )}

      <button
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        aria-label="Next page"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}