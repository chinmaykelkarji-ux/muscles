export const PLANS = {
  monthly: { label: "Monthly", months: 1 },
  quarterly: { label: "Quarterly", months: 3 },
  half_yearly: { label: "Half-yearly", months: 6 },
  yearly: { label: "Yearly", months: 12 },
} as const;

export type Plan = keyof typeof PLANS;

// Dates are plain "2026-12-25" text everywhere, so time zones cannot shift them.

export function todayInIndia() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
}

export function isDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Last day of the plan: 1 Jan + monthly = 31 Jan.
export function planEndDate(start: string, plan: Plan) {
  if (!isDate(start)) return "";
  const [year, month, day] = start.split("-").map(Number);
  const target = month - 1 + PLANS[plan].months;
  const daysInTarget = new Date(Date.UTC(year, target + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, target, Math.min(day, daysInTarget) - 1))
    .toISOString()
    .slice(0, 10);
}

export function showDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function showRupees(amount: number) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

// "+91 98765 43210", "098765 43210" -> "9876543210"
export function cleanPhone(text: string) {
  const digits = text.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

// Member ids look like d2a1ef5d-fca6-4fd5-98d6-cef9f9030866
export function isId(text: string) {
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(text);
}
