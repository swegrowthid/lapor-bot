interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path
        d="M32.89 11.3A15.5 15.5 0 1 1 15.11 11.3"
        fill="none"
        stroke="var(--border)"
        strokeWidth="5"
        strokeLinecap="square"
      />
      <g className="brand-mark-arrow motion-safe:animate-[brand-mark-lift_2.2s_ease-in-out_infinite]">
        <path
          d="M17 28 24 21 31 28"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="4.5"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <path
          d="M24 21V34"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="4.5"
          strokeLinecap="square"
        />
      </g>
      <g className="brand-mark-orbit motion-safe:animate-[brand-mark-orbit_3.2s_ease-in-out_infinite]">
        <circle
          cx="24"
          cy="8.5"
          r="2.6"
          fill="var(--accent)"
          stroke="var(--border)"
          strokeWidth="1.6"
        />
      </g>
    </svg>
  );
}
