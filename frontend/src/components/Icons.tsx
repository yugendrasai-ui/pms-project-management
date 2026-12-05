import React from "react";

interface IconProps {
  size?: number;
  className?: string;
}

const baseProps = (size: number): React.SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
});

export function IconDashboard({ size = 17 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <rect x="2.5" y="2.5" width="6" height="6" rx="1.5" />
      <rect x="11.5" y="2.5" width="6" height="6" rx="1.5" />
      <rect x="2.5" y="11.5" width="6" height="6" rx="1.5" />
      <rect x="11.5" y="11.5" width="6" height="6" rx="1.5" />
    </svg>
  );
}

export function IconFolder({ size = 17 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <path d="M2.5 5.5A1.5 1.5 0 0 1 4 4h3.6l1.7 2H16a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 16 16H4a1.5 1.5 0 0 1-1.5-1.5v-9Z" />
    </svg>
  );
}

export function IconShield({ size = 17 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <path d="M10 2.5 16 5v4.6c0 3.7-2.6 6.8-6 7.9-3.4-1.1-6-4.2-6-7.9V5l6-2.5Z" />
      <path d="M7.5 10.2 9.3 12l3.4-3.6" />
    </svg>
  );
}

export function IconChecklist({ size = 17 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <path d="M8.5 5.5h8.5" />
      <path d="M8.5 10h8.5" />
      <path d="M8.5 14.5h8.5" />
      <path d="M3 5.5l1.2 1.2L6.2 4.5" />
      <path d="M3 10l1.2 1.2L6.2 9" />
      <circle cx="4.3" cy="14.5" r="1" />
    </svg>
  );
}

export function IconCheckCircle({ size = 17 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <circle cx="10" cy="10" r="7.25" />
      <path d="M7 10.2l2.1 2.1 4-4.2" />
    </svg>
  );
}

export function IconClock({ size = 17 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <circle cx="10" cy="10" r="7.25" />
      <path d="M10 6v4.2l2.8 1.6" />
    </svg>
  );
}

export function IconActivity({ size = 17 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <path d="M2.5 10.5h3.2l2-4.8 3.6 8.6 2.2-3.8h4" />
    </svg>
  );
}

export function IconPlus({ size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <path d="M10 4v12" />
      <path d="M4 10h12" />
    </svg>
  );
}

export function IconSearch({ size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <circle cx="8.8" cy="8.8" r="5.3" />
      <path d="m13 13 4 4" />
    </svg>
  );
}

export function IconCalendar({ size = 14 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <rect x="2.8" y="4" width="14.4" height="13" rx="2" />
      <path d="M6.5 2.5v3" />
      <path d="M13.5 2.5v3" />
      <path d="M2.8 8.2h14.4" />
    </svg>
  );
}

export function IconSun({ size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <circle cx="10" cy="10" r="3.4" />
      <path d="M10 2.5v1.6M10 15.9v1.6M2.5 10h1.6M15.9 10h1.6M4.7 4.7l1.1 1.1M14.2 14.2l1.1 1.1M15.3 4.7l-1.1 1.1M5.8 14.2l-1.1 1.1" />
    </svg>
  );
}

export function IconMoon({ size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <path d="M15.8 12.6A6.5 6.5 0 0 1 7.4 4.2a6.6 6.6 0 1 0 8.4 8.4Z" />
    </svg>
  );
}

export function IconLogout({ size = 16 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <path d="M8 3.5H4.8A1.8 1.8 0 0 0 3 5.3v9.4a1.8 1.8 0 0 0 1.8 1.8H8" />
      <path d="M12.5 6.5 16.5 10l-4 3.5" />
      <path d="M7.5 10h9" />
    </svg>
  );
}

export function IconLock({ size = 14 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <rect x="4" y="9" width="12" height="8" rx="1.8" />
      <path d="M6.8 9V6.5a3.2 3.2 0 0 1 6.4 0V9" />
    </svg>
  );
}

export function IconCheck({ size = 14 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <path d="M4.5 10.5 8.2 14l7.3-7.8" />
    </svg>
  );
}

export function IconGrip({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <circle cx="5.5" cy="4" r="1.15" />
      <circle cx="10.5" cy="4" r="1.15" />
      <circle cx="5.5" cy="8" r="1.15" />
      <circle cx="10.5" cy="8" r="1.15" />
      <circle cx="5.5" cy="12" r="1.15" />
      <circle cx="10.5" cy="12" r="1.15" />
    </svg>
  );
}

export function IconBoard({ size = 15 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <rect x="2.5" y="3" width="4" height="14" rx="1" />
      <rect x="8" y="3" width="4" height="10" rx="1" />
      <rect x="13.5" y="3" width="4" height="12" rx="1" />
    </svg>
  );
}

export function IconList({ size = 15 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <path d="M3.5 5.5h13" />
      <path d="M3.5 10h13" />
      <path d="M3.5 14.5h13" />
    </svg>
  );
}

export function IconMenu({ size = 17 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <path d="M3 5.5h14" />
      <path d="M3 10h14" />
      <path d="M3 14.5h14" />
    </svg>
  );
}

export function IconArrowLeft({ size = 15 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <path d="M15.5 10H4.5" />
      <path d="M9.5 5 4.5 10l5 5" />
    </svg>
  );
}

export function IconBell({ size = 15 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <path d="M10 3a4.5 4.5 0 0 0-4.5 4.5v3.1l-1.4 2.1a.6.6 0 0 0 .5.9h10.8a.6.6 0 0 0 .5-.9l-1.4-2.1V7.5A4.5 4.5 0 0 0 10 3Z" />
      <path d="M8.3 15.8a1.9 1.9 0 0 0 3.4 0" />
    </svg>
  );
}

export function IconPlay({ size = 13 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <polygon points="6.5,4.5 15.5,10 6.5,15.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconStop({ size = 13 }: IconProps) {
  return (
    <svg {...baseProps(size)}>
      <rect x="5" y="5" width="10" height="10" rx="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}
