export function LogoMark({ onDark = false }: { onDark?: boolean }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "0.6rem" }}>
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <rect
          x="1.5"
          y="1.5"
          width="25"
          height="25"
          rx="5"
          fill={onDark ? "#27466F" : "var(--core-navy)"}
          stroke={onDark ? "#5C85B8" : "var(--border-strong)"}
          strokeWidth="1.5"
        />
        <path
          d="M9 8.5H15.5C18.2614 8.5 20.5 10.7386 20.5 13.5V14.5C20.5 17.2614 18.2614 19.5 15.5 19.5H9V8.5Z"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        <rect x="7" y="19.5" width="4.5" height="3" fill="var(--accent)" />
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
        Docket
      </span>
    </div>
  );
}
