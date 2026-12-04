const AVATAR_SWATCHES = [
  { bg: "#1E3A5F", fg: "#FFFDF9" },
  { bg: "#265C42", fg: "#FFFDF9" },
  { bg: "#8A4B08", fg: "#FFFDF9" },
  { bg: "#C84B31", fg: "#FFFDF9" },
  { bg: "#4D535B", fg: "#FFFDF9" },
];

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({ name, size = 30 }: { name: string; size?: number }) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  const swatch = AVATAR_SWATCHES[Math.abs(hash) % AVATAR_SWATCHES.length];
  return (
    <span
      title={name}
      aria-label={name}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        minWidth: `${size}px`,
        borderRadius: "4px",
        backgroundColor: swatch.bg,
        color: swatch.fg,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: `${Math.max(10, Math.round(size * 0.4))}px`,
        fontWeight: 600,
        letterSpacing: "0.02em",
      }}
    >
      {initialsFrom(name)}
    </span>
  );
}
