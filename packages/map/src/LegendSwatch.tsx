import { TOKENS } from "./tokens";
import type { LegendRow } from "./legend";

/**
 * 32×12 line sample drawn like the map layer: draft = dashed black with white casing, planned = hatched,
 * detour = dark grey line with a numbered badge. Decorative: the row's text names it.
 */
export function LegendSwatch({ kind, route = 1 }: { kind: LegendRow["kind"]; route?: number }) {
  const common = {
    width: 32,
    height: 12,
    viewBox: "0 0 32 12",
    "aria-hidden": true as const,
    focusable: "false" as const,
  };
  if (kind === "draft") {
    return (
      <svg {...common}>
        <line x1="0" y1="6" x2="32" y2="6" stroke={TOKENS.white} strokeWidth="6" />
        <line
          x1="1"
          y1="6"
          x2="31"
          y2="6"
          stroke={TOKENS.closureDraft}
          strokeWidth="3"
          strokeDasharray="4 3"
        />
      </svg>
    );
  }
  if (kind === "date") {
    return (
      <svg {...common}>
        <rect
          x="0.5"
          y="0.5"
          width="31"
          height="11"
          rx="3"
          fill={TOKENS.white}
          stroke={TOKENS.closurePlanned}
        />
        <text
          x="16"
          y="8.5"
          textAnchor="middle"
          fontSize="7.5"
          fill={TOKENS.text}
          fontFamily="Arimo, sans-serif"
        >
          3. 5.
        </text>
      </svg>
    );
  }
  if (kind === "planned") {
    return (
      <svg {...common}>
        <defs>
          <pattern
            id="legend-hatch"
            width="4"
            height="4"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="4" height="4" fill={TOKENS.white} />
            <line x1="0" y1="0" x2="0" y2="4" stroke={TOKENS.closurePlanned} strokeWidth="2" />
          </pattern>
        </defs>
        <rect
          x="0.5"
          y="2.5"
          width="31"
          height="7"
          fill="url(#legend-hatch)"
          stroke={TOKENS.closurePlanned}
        />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <line x1="0" y1="6" x2="32" y2="6" stroke={TOKENS.white} strokeWidth="6" />
      <line x1="0" y1="6" x2="32" y2="6" stroke={TOKENS.detour} strokeWidth="3.5" />
      <circle cx="16" cy="6" r="5.5" fill={TOKENS.detour} stroke={TOKENS.white} strokeWidth="1" />
      <text
        x="16"
        y="8.6"
        textAnchor="middle"
        fontSize="7.5"
        fill={TOKENS.white}
        fontFamily="Arimo, sans-serif"
      >
        {route}
      </text>
    </svg>
  );
}
