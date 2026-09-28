'use client';

import {
  useCallback,
  useEffect,
  useRef,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';

/**
 * Accessible dialog shell shared by the dashboard modals.
 *
 * The admin/POS modals were hand-rolled `fixed inset-0` overlays with no
 * `role="dialog"`, no `aria-modal`, no focus trap, no Escape handling and no
 * focus restore — so a keyboard or screen-reader user could tab out of an open
 * form into the page behind it, and closing a dialog dumped focus back on
 * `<body>`. This wrapper centralises those guarantees so every caller gets them
 * for free:
 *
 * - `role="dialog"` + `aria-modal="true"`, named via `labelledBy` (id of the
 *   visible heading) or `ariaLabel`.
 * - Focus moves into the dialog on open and is **restored to the trigger** on
 *   close.
 * - Tab / Shift+Tab cycle inside the dialog (focus trap).
 * - Escape closes it (unless `closeOnEscape={false}`).
 * - Background scroll is locked while open.
 *
 * The visual shell (panel classes/styles, overlay colour) stays with the
 * caller so each modal keeps its existing look.
 */

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** id of the element that labels the dialog (preferred when a heading exists). */
  labelledBy?: string;
  /** Fallback accessible name when there is no visible heading to reference. */
  ariaLabel?: string;
  /** Extra classes for the dialog panel. */
  className?: string;
  /** Inline styles for the dialog panel. */
  style?: CSSProperties;
  /** Overlay classes / style overrides (defaults keep the old look). */
  backdropClassName?: string;
  backdropStyle?: CSSProperties;
  /** Close when the dimmed backdrop is clicked (off by default: forms). */
  closeOnBackdrop?: boolean;
  /** Allow Escape to close (default true). */
  closeOnEscape?: boolean;
  /** Element to focus on open; falls back to the first focusable inside. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

export default function Modal({
  isOpen,
  onClose,
  labelledBy,
  ariaLabel,
  className = '',
  style,
  backdropClassName = '',
  backdropStyle,
  closeOnBackdrop = false,
  closeOnEscape = true,
  initialFocusRef,
  children,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Keep the latest callback without re-binding listeners on every render.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const handleBackdropClick = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      if (closeOnBackdrop && event.target === event.currentTarget) onCloseRef.current();
    },
    [closeOnBackdrop],
  );

  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const visibleFocusables = (): HTMLElement[] => {
      const panel = panelRef.current;
      if (!panel) return [];
      return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.getClientRects().length > 0,
      );
    };

    // Let the dialog paint, then move focus into it — unless a caller has
    // already focused a field of its own (Add Item puts the cursor in search).
    const raf = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      if (panel.contains(document.activeElement)) return;
      (initialFocusRef?.current ?? panel).focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!closeOnEscape) return;
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const panel = panelRef.current;
      if (!panel) return;
      const focusable = visibleFocusables();
      const active = document.activeElement as HTMLElement | null;

      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      // Focus escaped the dialog (e.g. after a backdrop click) — pull it back.
      if (!active || !panel.contains(active)) {
        event.preventDefault();
        first.focus();
        return;
      }
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [isOpen, closeOnEscape, initialFocusRef]);

  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${backdropClassName}`}
      style={{ background: 'rgba(0,0,0,0.5)', ...backdropStyle }}
      onClick={handleBackdropClick}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={labelledBy ? undefined : ariaLabel}
        tabIndex={-1}
        className={className}
        style={style}
      >
        {children}
      </div>
    </div>
  );
}
