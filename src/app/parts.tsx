// Small pieces that look the same on every screen.

const STATUSES = {
  active: { label: "Active", look: "bg-blue-50 text-accent" },
  expired: { label: "Expired", look: "bg-red-50 text-red-700" },
  paused: { label: "Paused", look: "bg-neutral-100 text-neutral-700" },
};

export function StatusBadge({ status }: { status: keyof typeof STATUSES }) {
  const { label, look } = STATUSES[status];
  return (
    <span className={`inline-block rounded-full px-3 py-0.5 text-base font-semibold ${look}`}>
      {label}
    </span>
  );
}

// First letters of the name, for people without a photo.
export function Initials({ name, className }: { name: string; className: string }) {
  const words = name.trim().split(/\s+/);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0]];
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center bg-blue-50 font-semibold text-accent ${className}`}
    >
      {picked.map((word) => [...word][0]?.toUpperCase()).join("")}
    </span>
  );
}

export function Row({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <dt className="text-neutral-600">{label}</dt>
      <dd className={`text-right ${strong ? "font-bold" : "font-medium"}`}>{value}</dd>
    </div>
  );
}

export function Logo({ className = "size-12" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={`shrink-0 ${className}`}>
      <rect width="48" height="48" rx="12" className="fill-accent" />
      <path
        d="M16 15v18M32 15v18M10.5 19.5v9M37.5 19.5v9M16 24h16"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
