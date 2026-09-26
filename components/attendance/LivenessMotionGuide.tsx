'use client';

/**
 * An animated head that demonstrates the current liveness challenge.
 *
 * The server picks a challenge (`nod`, `tilt`, `move_closer`, `move_away`) and
 * the check-in camera used to answer it with a single sentence. A looping
 * demonstration is faster to copy, works regardless of the reader's language,
 * and removes the "nod or lean in" ambiguity from an error message. The caption
 * stays in the camera sheet for accessibility.
 *
 * The same figure drives the face-enrolment poses (`front`, `turn_left`,
 * `turn_right`), so setup looks like a phone's face lock instead of a page of
 * instructions.
 *
 * The head is two nested groups. `liveness-face` moves the whole head (hair,
 * ears, outline) and `liveness-features` moves only the eyes/nose/mouth, so a
 * turn can narrow the head *and* slide the features further than the head —
 * which is what actually sells a head turning away from the camera. One flat
 * group translating a few pixels reads as a still image, not a turn.
 *
 * The motion is pure CSS (see `globals.css`), so it costs nothing to render and
 * still degrades to a static face under `prefers-reduced-motion`.
 */

const MOTION_CLASS: Record<string, string> = {
  move_closer: 'liveness-closer',
  move_away: 'liveness-away',
  nod: 'liveness-nod',
  tilt: 'liveness-tilt',
  // Enrolment poses. `front` is a settled, centred head; the two turns narrow
  // the head and push the features to one side.
  front: 'liveness-straight',
  turn_left: 'liveness-turn-left',
  turn_right: 'liveness-turn-right',
};

/** Only the turning poses move the features independently of the head. */
const FEATURE_CLASS: Record<string, string> = {
  turn_left: 'liveness-turn-left-features',
  turn_right: 'liveness-turn-right-features',
};

function Arrows({ challenge }: { challenge: string }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  switch (challenge) {
    case 'nod':
      return (
        <g {...common} className="liveness-arrow text-emerald-500">
          <path d="M55 20 L55 30" />
          <path d="M51 24 L55 20 L59 24" />
          <path d="M55 44 L55 34" />
          <path d="M51 40 L55 44 L59 40" />
        </g>
      );
    case 'tilt':
      return (
        <g {...common} className="liveness-arrow text-emerald-500">
          <path d="M14 13 Q32 1 50 13" />
          <path d="M45 8 L50 13 L44 18" />
        </g>
      );
    case 'move_closer':
      return (
        <g {...common} className="liveness-arrow text-emerald-500">
          <path d="M6 32 L17 32" />
          <path d="M12 27 L17 32 L12 37" />
          <path d="M58 32 L47 32" />
          <path d="M52 27 L47 32 L52 37" />
        </g>
      );
    case 'move_away':
      return (
        <g {...common} className="liveness-arrow text-emerald-500">
          <path d="M17 32 L6 32" />
          <path d="M11 27 L6 32 L11 37" />
          <path d="M47 32 L58 32" />
          <path d="M53 27 L58 32 L53 37" />
        </g>
      );
    case 'front':
      // No motion to copy — just a still target to line the face up inside.
      return (
        <g {...common} className="liveness-arrow text-emerald-500">
          <circle cx="32" cy="27" r="23" strokeDasharray="4 5" />
        </g>
      );
    case 'turn_left':
      return (
        <g {...common} className="liveness-arrow text-emerald-500">
          <path d="M20 9 Q5 27 20 45" />
          <path d="M14 39 L20 45 L27 41" />
        </g>
      );
    case 'turn_right':
      return (
        <g {...common} className="liveness-arrow text-emerald-500">
          <path d="M44 9 Q59 27 44 45" />
          <path d="M37 41 L44 45 L50 39" />
        </g>
      );
    default:
      return null;
  }
}

interface LivenessMotionGuideProps {
  challenge: string;
  /**
   * The instruction for this challenge. It is announced to screen readers via
   * the SVG; the camera sheet may also show it as a caption under the animation.
   */
  label?: string;
  className?: string;
}

export default function LivenessMotionGuide({ challenge, label, className = '' }: LivenessMotionGuideProps) {
  const motionClass = MOTION_CLASS[challenge];
  const featureClass = FEATURE_CLASS[challenge];

  return (
    <div className={`flex flex-col items-center justify-center ${className}`}>
      <svg
        viewBox="0 0 64 64"
        className="h-20 w-20 text-emerald-600 sm:h-24 sm:w-24"
        role="img"
        aria-label={label || 'Motion demonstration'}
      >
        {/* Static background: shoulders and the hint arrows never move. */}
        <path
          d="M10 60 Q32 44 54 60"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          opacity={0.3}
        />
        <path
          d="M27 45 L27 52 L37 52 L37 45"
          fill="currentColor"
          opacity={0.12}
        />

        {/* The head itself. `fill-box` keeps the transform origin on the head
            rather than on the whole SVG viewport. */}
        <g className={`liveness-face ${motionClass ?? ''}`}>
          {/* Ears sit just outside the head outline so they are not hidden by
              its translucent fill, and they narrow with the head on a turn. */}
          <ellipse cx="18.5" cy="28" rx="3" ry="4.5" fill="currentColor" opacity={0.15} />
          <ellipse cx="18.5" cy="28" rx="3" ry="4.5" fill="none" stroke="currentColor" strokeWidth={2} />
          <ellipse cx="45.5" cy="28" rx="3" ry="4.5" fill="currentColor" opacity={0.15} />
          <ellipse cx="45.5" cy="28" rx="3" ry="4.5" fill="none" stroke="currentColor" strokeWidth={2} />

          <ellipse cx="32" cy="27" rx="13" ry="16" fill="currentColor" opacity={0.1} />
          <ellipse cx="32" cy="27" rx="13" ry="16" fill="none" stroke="currentColor" strokeWidth={2.5} />

          {/* Fringe sits on the forehead, over the head outline. */}
          <path
            d="M19.5 21 Q19.5 8 32 8 Q44.5 8 44.5 21 Q38 14.5 32 15.5 Q26 14.5 19.5 21 Z"
            fill="currentColor"
            opacity={0.9}
          />

          {/* Eyes, brows, nose and mouth move together, and further than the
              head, when the head turns. */}
          <g className={`liveness-features ${featureClass ?? ''}`}>
            <path d="M23 21.5 Q26 19.5 29 21.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
            <path d="M35 21.5 Q38 19.5 41 21.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
            <circle cx="25.5" cy="25.5" r="2.2" fill="currentColor" />
            <circle cx="38.5" cy="25.5" r="2.2" fill="currentColor" />
            <path
              d="M32 28 L32 33 Q33.5 34.5 31.5 34.5"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
            />
            <path d="M27 38 Q32 42 37 38" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
          </g>
        </g>

        <Arrows challenge={challenge} />
      </svg>
    </div>
  );
}
