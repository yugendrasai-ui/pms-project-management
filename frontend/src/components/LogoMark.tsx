export function LogoMark({ onDark = false }: { onDark?: boolean }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "0.55rem" }}>
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <rect
          x="1.5"
          y="1.5"
          width="25"
          height="25"
          rx="7"
          fill="var(--accent)"
        />
        <path
          d="M9 19.5V8.5H14.2C16.6 8.5 18 9.9 18 12C18 14.1 16.6 15.5 14.2 15.5H9"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="19.5" cy="18.5" r="2" fill="#93C5FD" />
      </svg>
      <span
        style={{
          fontFamily: '"Plus Jakarta Sans", sans-serif',
          fontWeight: 700,
          fontSize: "1.125rem",
          letterSpacing: "-0.02em",
          color: onDark ? "#FFFFFF" : "var(--text-primary)",
        }}
      >
        PMS
      </span>
    </div>
  );
}
