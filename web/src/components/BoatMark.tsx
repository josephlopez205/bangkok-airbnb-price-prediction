// The Talat mark: a long-tail boat with a lantern on its canopy, whose wake is a rising price line.
// With `animate`, the boat glides in, the wake draws itself, then the boat bobs and the lantern breathes.
import { useId } from "react";

type Props = { size?: number; animate?: boolean; className?: string; title?: string };

export default function BoatMark({ size = 40, animate = true, className = "", title }: Props) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      className={`boatmark ${animate ? "is-animated" : ""} ${className}`}
      width={size * 1.6}
      height={size}
      viewBox="0 0 96 60"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={`wake-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#35c2b9" stopOpacity="0" />
          <stop offset="0.5" stopColor="#35c2b9" />
          <stop offset="1" stopColor="#f4b54a" />
        </linearGradient>
        <radialGradient id={`glow-${id}`}>
          <stop offset="0" stopColor="#ffe0a8" />
          <stop offset="0.45" stopColor="#f4b54a" stopOpacity="0.85" />
          <stop offset="1" stopColor="#f4b54a" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* the wake: a price line rising towards the boat */}
      <path className="boatmark-wake" d="M2 50 L14 47 L22 49 L32 42 L40 44 L50 36"
            fill="none" stroke={`url(#wake-${id})`} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <g className="boatmark-boat">
        {/* canopy */}
        <path d="M54 30 L57 16 M84 27 L82 15" stroke="#f3e9dc" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M51 17 Q69 6 87 15 Z" fill="#e9774a" />
        {/* lantern */}
        <circle className="boatmark-glow" cx="69" cy="21" r="7" fill={`url(#glow-${id})`} />
        <circle cx="69" cy="21" r="2.6" fill="#ffe0a8" />
        {/* hull with the long-tail prow */}
        <path d="M44 33 Q66 42 94 24 L90 34 Q68 47 48 41 Z" fill="#f3e9dc" />
        <path d="M46 37 Q66 44 91 30" fill="none" stroke="#35c2b9" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}
