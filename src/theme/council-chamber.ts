/**
 * Council Chamber design tokens.
 *
 * Single source of truth for all Council Chamber colors, backgrounds,
 * borders, text, and seat states. Consumed exclusively by CouncilChamber
 * so the chamber never introduces independent colors or effects that
 * diverge from DESIGN.md §2.
 *
 * No gradients, no glow effects, no noise textures, no per-seat rainbow
 * colors. Flat colors, sharp borders, state communicated through tokens
 * — not through decoration.
 */

/**
 * Background layers — mapped to DESIGN.md §2.5 surface hierarchy.
 */
export const CHAMBER_BACKGROUNDS = {
  /** Page/wrapper background — DESIGN background.default (#121212) */
  wrapper: "#121212",
  /** Panel/surface background — DESIGN background.paper (#1e1e1e) */
  panel: "#1e1e1e",
  /** Elevated surface — DESIGN background.elevated (#272727) */
  elevated: "#272727",
  /** Overlay/surface with primary border — DESIGN surface level 3 */
  overlay: "#1e1e1e",
  /** Hover state on a seat or surface */
  hover: "rgba(255, 255, 255, 0.04)",
  /** Focus ring / active selection */
  focus: "#c2185b",
  /** Focus ring offset for keyboard accessibility */
  focusOffset: 2,
} as const;

/**
 * Border and divider colors — DESIGN divider (#333333).
 */
export const CHAMBER_BORDERS = {
  /** Seat border, idle state */
  seatIdle: "#333333",
  /** Seat border, active/occupied state */
  seatActive: "#333333",
  /** Seat border, vacant state */
  seatVacant: "#333333",
  /** Seat border, speaking state — primary main */
  seatSpeaking: "#c2185b",
  /** Divider lines between UI regions */
  divider: "#333333",
  /** Focus ring (2px) */
  focusRing: "#c2185b",
  /** Hover border */
  hoverBorder: "rgba(255, 255, 255, 0.1)",
} as const;

/**
 * Text hierarchy — DESIGN §2.1 text tokens.
 */
export const CHAMBER_TEXT = {
  primary: "#ffffff",
  secondary: "#b0b0b0",
  disabled: "#666666",
  overline: "#c2185b",
} as const;

/**
 * Council seat states.
 *
 * States map directly to a seat's occupancy and role:
 * - idle: no activity, occupied
 * - active: occupied, participating
 * - speaking: current turn owner
 * - vacant: no member assigned
 * - permanent: Permanent Founder (seats 1-4)
 * - atLarge: at-large seat (seats 5-11)
 */
export const CHAMBER_SEATS = {
  /** Default seat fill — matches panel surface */
  fill: "#1e1e1e",
  /** Seat border when idle */
  borderIdle: "#333333",
  /** Seat border when active / occupied */
  borderActive: "#333333",
  /** Seat border when speaking */
  borderSpeaking: "#c2185b",
  /** Seat border when vacant — same divider, lower contrast */
  borderVacant: "#333333",
  /** Permanent founder indicator — primary main */
  permanentIndicator: "#c2185b",
  /** At-large indicator — secondary main */
  atLargeIndicator: "#7b1fa2",
  /** Speaking badge fill — primary main */
  speakingFill: "#c2185b",
  /** Speaking badge text — white on primary */
  speakingText: "#ffffff",
  /** Presence dot — idle */
  presenceIdle: "#666666",
  /** Presence dot — active/working */
  presenceActive: "#2e7d32",
  /** Presence dot — speaking */
  presenceSpeaking: "#c2185b",
  /** Presence dot — vacant/offline */
  presenceVacant: "#333333",
} as const;

/**
 * Active speaker state — used for the speaking indicator badge and
 * the dot next to the speaker's name in the message log.
 */
export const CHAMBER_SPEAKER = {
  /** Badge background when speaking */
  badgeBackground: "#c2185b",
  /** Badge text when speaking */
  badgeText: "#ffffff",
  /** Pulse dot color when speaking */
  pulseDot: "#c2185b",
  /** Inactive speaker text color */
  inactiveText: "#666666",
} as const;

/**
 * Focus and hover states — DESIGN §15 focus requirement (2px primary ring).
 */
export const CHAMBER_INTERACTION = {
  /** Focus ring width in pixels */
  focusWidth: 2,
  /** Focus ring color — primary main */
  focusColor: "#c2185b",
  /** Hover background overlay */
  hoverBackground: "rgba(255, 255, 255, 0.04)",
  /** Hover border color */
  hoverBorder: "rgba(255, 255, 255, 0.1)",
  /** Active/pressed state */
  activeBackground: "rgba(255, 255, 255, 0.08)",
} as const;

/**
 * Seat geometry — circular layout constants shared by the chamber.
 *
 * All 11 seats are arranged evenly around a single circular orbit.
 * Seat positions are calculated as:
 *   x = centerX + orbitRadius * cos(angle)
 *   y = centerY + orbitRadius * sin(angle)
 * where angle = -PI/2 + seatIndex * (2*PI / 11).
 *
 * Collision-free constraint: 2 * orbitRadius * sin(PI/11) >= seatDiameter + 8px clearance
 * Bounds constraint: orbitRadius + seatDiameter/2 <= chamberWidth/2
 */
export const CHAMBER_GEOMETRY = {
  // Base chamber width (responsive, clamped per viewport)
  width: 320,
  height: 320, // circular stage: width === height
  // Orbit radius as a fraction of chamber width (0.80 verified collision-free at all viewports)
  orbitRadiusRatio: 0.8,
  // Seat diameter responsive clamp: min 40px, scales with viewport, max 52px
  seatDiameter: "clamp(40px, 5vw, 52px)",
  // Minimum clearance between adjacent seat bounding boxes
  seatClearance: 8,
} as const;

/**
 * Seat role badge styles — occupied vs vacant, permanent vs at-large.
 */
export const SEAT_ROLE = {
  permanent: {
    background: "rgba(194, 24, 91, 0.15)",
    color: "#c2185b",
    border: "#c2185b",
  },
  atLarge: {
    background: "rgba(123, 31, 162, 0.15)",
    color: "#7b1fa2",
    border: "#7b1fa2",
  },
  vacant: {
    background: "rgba(102, 102, 102, 0.15)",
    color: "#666666",
    border: "#666666",
  },
} as const;
