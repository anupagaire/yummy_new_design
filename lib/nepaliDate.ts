/**
 * Bikram Sambat (Nepali) ⇄ Gregorian date conversion.
 *
 * Nepali dates cannot be derived from a formula the way the Gregorian calendar
 * can: each BS month has 29–32 days and the year lengths follow an official
 * table, so the month lengths for every supported year are embedded below.
 *
 * The table covers **2000–2090 BS** (≈ 1943–2034 AD), which is the range the
 * commonly used `nepaliCalendarData` dataset covers. Conversion is anchored on
 * the epoch **BS 2000-01-01 = JDN 2430829 = 1943-04-14 AD**.
 *
 * Everything here is pure and safe on the server too: dates are handled as
 * `YYYY-MM-DD` strings or local `Date` objects, never timezone-shifted.
 */

export const BS_START_YEAR = 2000;
export const BS_END_YEAR = 2090;

/** Julian Day Number of BS 2000-01-01 (1943-04-14 Gregorian). */
const BS_EPOCH_JDN = 2430829;

/** English (transliterated) month names, in BS order starting Baisakh. */
export const NEPALI_MONTHS_EN = [
  'Baisakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra',
];

/** Nepali (Devanagari) month names, in BS order starting बैशाख. */
export const NEPALI_MONTHS_NE = [
  'बैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज',
  'कार्तिक', 'मंसिर', 'पुष', 'माघ', 'फाल्गुन', 'चैत',
];

/** Nepali weekday names, indexed by `Date.getDay()` (0 = Sunday). */
export const NEPALI_WEEKDAYS_NE = ['आइत', 'सोम', 'मंगल', 'बुध', 'बिही', 'शुक्र', 'शनि'];

/** Short Nepali weekday labels for a calendar header row. */
export const NEPALI_WEEKDAYS_NE_SHORT = ['आ', 'सो', 'मं', 'बु', 'बि', 'शु', 'श'];

/** Month lengths for each BS year: 12 entries, Baisakh → Chaitra. */
const BS_MONTH_DAYS: Record<number, number[]> = {
  2000: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2001: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2002: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2003: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2004: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2005: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2006: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2007: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2008: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 29, 31],
  2009: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2010: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2011: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2012: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2013: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2014: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2015: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2016: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2017: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2018: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2019: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2020: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2021: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2022: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2023: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2024: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2025: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2026: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2027: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2028: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2029: [31, 31, 32, 31, 32, 30, 30, 29, 30, 29, 30, 30],
  2030: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2031: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2032: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2033: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2034: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2035: [30, 32, 31, 32, 31, 31, 29, 30, 30, 29, 29, 31],
  2036: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2037: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2038: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2039: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2040: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2041: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2042: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2043: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2044: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2045: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2046: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2047: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2048: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2049: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2050: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2051: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2052: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2053: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2054: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2055: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2056: [31, 31, 32, 31, 32, 30, 30, 29, 30, 29, 30, 30],
  2057: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2058: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2059: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2060: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2061: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2062: [30, 32, 31, 32, 31, 31, 29, 30, 29, 30, 29, 31],
  2063: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2064: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2065: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2066: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 29, 31],
  2067: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2068: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2069: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2070: [31, 31, 31, 32, 31, 31, 29, 30, 30, 29, 30, 30],
  2071: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2072: [31, 32, 31, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2073: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31],
  2074: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2075: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2076: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2077: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2078: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2079: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 31, 32, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2082: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2083: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2085: [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2086: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2087: [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30],
  2088: [30, 31, 32, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2089: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2090: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
};

export interface NepaliDate {
  year: number;
  /** 1-based, Baisakh = 1. */
  month: number;
  day: number;
}

export interface GregorianParts {
  year: number;
  month: number;
  day: number;
}

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

/** `2083` → `२०८३`. */
export function toDevanagari(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => DEVANAGARI_DIGITS[Number(digit)]);
}

/** Days in a BS month. Returns 0 when the year is outside the table. */
export function bsMonthLength(year: number, month: number): number {
  const months = BS_MONTH_DAYS[year];
  if (!months || month < 1 || month > 12) return 0;
  return months[month - 1];
}

function bsYearLength(year: number): number {
  const months = BS_MONTH_DAYS[year];
  if (!months) return 0;
  return months.reduce((total, days) => total + days, 0);
}

/** Julian Day Number for a Gregorian calendar date. */
export function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

/** Gregorian calendar date for a Julian Day Number. */
export function jdnToGregorian(jdn: number): GregorianParts {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  return {
    day: e - Math.floor((153 * m + 2) / 5) + 1,
    month: m + 3 - 12 * Math.floor(m / 10),
    year: 100 * b + d - 4800 + Math.floor(m / 10),
  };
}

/**
 * Convert a Gregorian date to Bikram Sambat.
 *
 * Returns `null` outside the supported range so callers can fall back to the
 * plain Gregorian label instead of rendering a wrong Nepali date.
 */
export function gregorianToBs(date: GregorianParts): NepaliDate | null {
  const jdn = gregorianToJdn(date.year, date.month, date.day);
  let remaining = jdn - BS_EPOCH_JDN;
  if (remaining < 0) return null;

  let year = BS_START_YEAR;
  while (year <= BS_END_YEAR && remaining >= bsYearLength(year)) {
    remaining -= bsYearLength(year);
    year += 1;
  }
  if (year > BS_END_YEAR) return null;

  const months = BS_MONTH_DAYS[year];
  let month = 1;
  while (month < 12 && remaining >= months[month - 1]) {
    remaining -= months[month - 1];
    month += 1;
  }
  return { year, month, day: remaining + 1 };
}

/** Convert a Bikram Sambat date to Gregorian. */
export function bsToGregorian(date: NepaliDate): GregorianParts | null {
  const { year, month, day } = date;
  if (!BS_MONTH_DAYS[year] || month < 1 || month > 12) return null;
  if (day < 1 || day > bsMonthLength(year, month)) return null;

  let days = 0;
  for (let y = BS_START_YEAR; y < year; y += 1) days += bsYearLength(y);
  for (let m = 1; m < month; m += 1) days += BS_MONTH_DAYS[year][m - 1];
  days += day - 1;

  return jdnToGregorian(BS_EPOCH_JDN + days);
}

/** Parse a `YYYY-MM-DD` (or a full ISO timestamp) into plain date parts. */
export function parseIsoDate(value: string): GregorianParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/** `Date` (or date parts) → `YYYY-MM-DD`. */
export function toIsoDate(value: Date | GregorianParts): string {
  const parts = value instanceof Date
    ? { year: value.getFullYear(), month: value.getMonth() + 1, day: value.getDate() }
    : value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

/** Local midnight `Date` for a `YYYY-MM-DD` string. */
export function isoToDate(iso: string): Date | null {
  const parts = parseIsoDate(iso);
  if (!parts) return null;
  return new Date(parts.year, parts.month - 1, parts.day);
}

export interface BsLabel {
  /** e.g. "भदौ १०, २०८३" */
  ne: string;
  /** e.g. "Bhadra 10, 2083" */
  en: string;
  /** e.g. "आइत, भदौ १०, २०८३" */
  neWithWeekday: string;
  /** e.g. "Sun, Bhadra 10, 2083" */
  enWithWeekday: string;
  date: NepaliDate;
}

const EN_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Format an AD `YYYY-MM-DD` date as a Nepali (BS) label in both scripts.
 * Returns `null` when the date is outside the supported BS range.
 */
export function formatBsDate(iso: string): BsLabel | null {
  const parts = parseIsoDate(iso);
  if (!parts) return null;
  const bs = gregorianToBs(parts);
  if (!bs) return null;

  const weekday = new Date(parts.year, parts.month - 1, parts.day).getDay();
  const monthNe = NEPALI_MONTHS_NE[bs.month - 1];
  const monthEn = NEPALI_MONTHS_EN[bs.month - 1];
  const dayNe = toDevanagari(bs.day);
  const yearNe = toDevanagari(bs.year);

  return {
    ne: `${monthNe} ${dayNe}, ${yearNe}`,
    en: `${monthEn} ${bs.day}, ${bs.year}`,
    neWithWeekday: `${NEPALI_WEEKDAYS_NE[weekday]}, ${monthNe} ${dayNe}, ${yearNe}`,
    enWithWeekday: `${EN_WEEKDAYS[weekday]}, ${monthEn} ${bs.day}, ${bs.year}`,
    date: bs,
  };
}
