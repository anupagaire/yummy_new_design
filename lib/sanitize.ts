/**
 * HTML sanitization utility using DOMPurify.
 *
 * DOMPurify requires a DOM environment (window), so it only works in client
 * components. Server components fall back to a regex-based sanitizer.
 */

import DOMPurify from "dompurify";

/**
 * Sanitize admin-authored HTML before rendering with dangerouslySetInnerHTML.
 *
 * - Client (browser): Full DOMPurify protection against XSS.
 * - Server (SSR): Regex fallback strips <script>, <iframe>, and on* handlers.
 */
export function sanitizeHTML(dirty: string): string {
  if (!dirty) return "";

  // Client-side: full DOMPurify
  if (typeof window !== "undefined") {
    return DOMPurify.sanitize(dirty, {
      ALLOWED_TAGS: [
        "p", "br", "strong", "em", "u", "s", "b", "i",
        "h1", "h2", "h3", "h4", "h5", "h6",
        "ul", "ol", "li",
        "a", "img", "figure", "figcaption",
        "blockquote", "pre", "code",
        "table", "thead", "tbody", "tr", "th", "td",
        "div", "span", "hr",
      ],
      ALLOWED_ATTR: [
        "href", "src", "alt", "title", "class", "style",
        "target", "rel", "width", "height",
        "colspan", "rowspan", "scope",
      ],
    });
  }

  // Server-side fallback (no DOM available)
  let clean = dirty;
  clean = clean.replace(/<script[\s\S]*?<\/script>/gi, "");
  clean = clean.replace(/<iframe[\s\S]*?<\/iframe>/gi, "");
  clean = clean.replace(/\son\w+\s*=\s*["'][^"']*["']/gi, "");
  clean = clean.replace(/\son\w+\s*=\s*\S+/gi, "");
  return clean;
}
