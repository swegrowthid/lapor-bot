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
        d="M24 3.5 42.5 12.5V29L24 44.5 5.5 29V12.5Z"
        fill="var(--panel)"
        stroke="var(--border)"
        strokeWidth="3.5"
        strokeLinejoin="miter"
      />
      <path
        d="M13 32 20.5 24.5 25.5 28.5 35 18"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="4.5"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <g className="brand-mark-motion motion-safe:animate-[brand-mark-lift_2.4s_ease-in-out_infinite]">
        <path
          d="M29.5 18H35V23.5"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="4.5"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      </g>
    </svg>
  );
}
