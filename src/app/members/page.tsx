import Link from "next/link";
import { cleanPhone, showDate, showRupees } from "@/lib/members";
import { needGym } from "@/lib/gym";
import { photoLinks } from "@/lib/storage";
import { createSupabase } from "@/lib/supabase";
import { SearchBox } from "./search-box";

const PAGE_SIZE = 50;

const STATUSES = { active: "Active", expired: "Expired", paused: "Paused" };
type Status = keyof typeof STATUSES;

type Member = {
  id: string;
  full_name: string;
  phone: string;
  photo_path: string | null;
  plan_end: string;
  due_amount: number;
  status: Status;
};

type Filters = { q?: string; status?: string; due?: string; show?: string };

function linkTo(filters: Filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  return `/members${params.size ? `?${params}` : ""}`;
}

function searchPattern(q: string) {
  // a phone number may be typed with spaces or +91
  const text = /^[\d\s+-]+$/.test(q) ? cleanPhone(q) : q;
  // these characters have a special meaning in a database search
  return `%${text.replace(/[%_*\\]/g, "").trim()}%`;
}

export default async function Members({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const one = (key: string) => {
    const value = raw[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const q = one("q")?.slice(0, 100);
  const status = Object.keys(STATUSES).find((s) => s === one("status"));
  const due = one("due") === "1" ? "1" : undefined;
  const show = Math.min(
    Math.max(Math.floor(Number(one("show"))) || PAGE_SIZE, PAGE_SIZE),
    1000,
  );

  const supabase = await createSupabase();
  let query = supabase
    .from("member_list")
    .select("id, full_name, phone, photo_path, plan_end, due_amount, status", {
      count: "exact",
    })
    .order("full_name")
    .order("id")
    .limit(show);
  if (q) query = query.ilike("search_text", searchPattern(q));
  if (status) query = query.eq("status", status);
  if (due) query = query.gt("due_amount", 0);

  const [gym, list] = await Promise.all([
    needGym(supabase),
    query,
  ]);
  if (list.error) throw list.error;

  const members = list.data as Member[];
  const total = list.count ?? 0;

  const photos = await photoLinks(
    supabase,
    members.map((m) => m.photo_path),
  );
  const logo =
    gym.logo_path &&
    supabase.storage.from("gym-logos").getPublicUrl(gym.logo_path).data.publicUrl;

  const chip = (label: string, selected: boolean, href: string) => (
    <Link
      href={href}
      prefetch={false}
      aria-current={selected ? "true" : undefined}
      className={`flex min-h-12 items-center rounded-lg border px-4 font-medium ${
        selected
          ? "border-accent bg-accent text-white"
          : "border-neutral-400 bg-white"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        {logo && (
          <img
            src={logo}
            alt=""
            width={56}
            height={56}
            className="size-14 shrink-0 rounded-lg object-contain"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="break-words text-neutral-600">{gym.name}</p>
          <h1 className="text-3xl font-bold">Members</h1>
        </div>
        <Link
          href="/gym"
          className="flex min-h-12 shrink-0 items-center rounded-lg border border-neutral-400 px-4 font-medium"
        >
          Gym
        </Link>
      </header>

      <Link href="/members/new" className="button">
        Add member
      </Link>

      <SearchBox />

      <nav aria-label="Filter members" className="flex flex-wrap gap-2">
        {chip("All", !status && !due, linkTo({ q }))}
        {Object.entries(STATUSES).map(([key, label]) => (
          <span key={key}>
            {chip(
              label,
              status === key,
              linkTo({ q, due, status: status === key ? undefined : key }),
            )}
          </span>
        ))}
        {chip("Dues", !!due, linkTo({ q, status, due: due ? undefined : "1" }))}
      </nav>

      <p className="text-neutral-600">
        {total} {total === 1 ? "member" : "members"}
      </p>

      {total === 0 && (
        <p>
          {q || status || due
            ? "No member matches this search."
            : "No members yet. Tap Add member to start."}
        </p>
      )}

      <ul className="divide-y divide-neutral-200">
        {members.map((m) => {
          const photo = m.photo_path && photos.get(m.photo_path);
          return (
            <li key={m.id}>
              <Link
                href={`/members/${m.id}`}
                prefetch={false}
                className="flex items-center gap-3 py-3"
              >
              {photo ? (
                <img
                  src={photo}
                  alt=""
                  loading="lazy"
                  width={52}
                  height={52}
                  className="size-13 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-13 shrink-0 items-center justify-center rounded-full bg-neutral-200 text-xl font-semibold"
                >
                  {[...m.full_name][0].toUpperCase()}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{m.full_name}</p>
                <p className="text-base text-neutral-600">{m.phone}</p>
                <p className="text-base text-neutral-600">
                  {m.status === "expired" ? "Ended" : "Ends"}{" "}
                  {showDate(m.plan_end)}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p
                  className={
                    m.status === "expired"
                      ? "font-semibold text-red-700"
                      : "text-neutral-600"
                  }
                >
                  {STATUSES[m.status]}
                </p>
                {m.due_amount > 0 && (
                  <p className="font-semibold">
                    {showRupees(m.due_amount)} due
                  </p>
                )}
              </div>
              </Link>
            </li>
          );
        })}
      </ul>

      {members.length < total && show < 1000 && (
        <Link
          href={linkTo({ q, status, due, show: String(show + PAGE_SIZE) })}
          prefetch={false}
          scroll={false}
          className="flex min-h-14 items-center justify-center rounded-lg border border-accent font-semibold text-accent"
        >
          Show more
        </Link>
      )}
    </div>
  );
}
