import Link from "next/link";
import { needGym } from "@/lib/gym";
import { addDays, showDate, showRupees, todayInIndia, whatsappLink } from "@/lib/members";
import { createSupabase } from "@/lib/supabase";

const PAGE_SIZE = 50;

export default async function Fees({
  searchParams,
}: {
  searchParams: Promise<{ show?: string | string[] }>;
}) {
  const show = Math.min(
    Math.max(Math.floor(Number((await searchParams).show)) || PAGE_SIZE, PAGE_SIZE),
    1000,
  );
  const today = todayInIndia();
  const supabase = await createSupabase();
  const [gym, totals, due] = await Promise.all([
    needGym(supabase),
    supabase.rpc("fee_totals"),
    supabase
      .from("member_list")
      .select("id, full_name, phone, plan_end, due_amount", { count: "exact" })
      .neq("status", "paused")
      .lte("plan_end", addDays(today, 7))
      .order("plan_end", { ascending: false })
      .order("id")
      .limit(show),
  ]);
  if (totals.error) throw totals.error;
  if (due.error) throw due.error;
  const t = totals.data[0];
  const total = due.count ?? 0;

  function reminder(m: { full_name: string; phone: string; plan_end: string; due_amount: number }) {
    const ended = m.plan_end < today;
    return whatsappLink(
      m.phone,
      `Namaste ${m.full_name}, your plan at ${gym.name} ${ended ? "ended" : "ends"} on ${showDate(m.plan_end)}.` +
        (m.due_amount > 0 ? ` Dues: ${showRupees(m.due_amount)}.` : "") +
        " Please renew to continue. Thank you.",
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Fees</h1>

      {gym.role === "owner" && (
        <section>
          <h2 className="mb-2 text-xl font-bold">Collected</h2>
          <dl className="rows">
            {[
              ["Today", t.today],
              ["This week", t.week],
              ["This month", t.month],
            ].map(([label, amount]) => (
              <div key={label} className="flex justify-between py-3">
                <dt className="text-neutral-600">{label}</dt>
                <dd className="font-bold">{showRupees(amount)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section>
        <h2 className="text-xl font-bold">Due list</h2>
        <p className="mb-2 text-base text-neutral-600">
          Plan ended, or ends within 7 days: {total}
        </p>
        <ul className="rows empty:hidden">
          {due.data.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-3">
              <Link href={`/members/${m.id}`} prefetch={false} className="min-w-0 flex-1">
                <span className="block font-semibold break-words">{m.full_name}</span>
                <span className={`block text-base ${m.plan_end < today ? "text-red-700" : "text-neutral-600"}`}>
                  {m.plan_end < today ? "Ended" : "Ends"} {showDate(m.plan_end)}
                </span>
                {m.due_amount > 0 && (
                  <span className="block text-base font-semibold">
                    {showRupees(m.due_amount)} due
                  </span>
                )}
              </Link>
              <a
                href={reminder(m)}
                target="_blank"
                rel="noreferrer"
                aria-label={`WhatsApp reminder to ${m.full_name}`}
                className="button-plain w-auto shrink-0 px-4 text-base"
              >
                WhatsApp
              </a>
            </li>
          ))}
        </ul>
        {due.data.length < total && show < 1000 && (
          <Link
            href={`/fees?show=${show + PAGE_SIZE}`}
            prefetch={false}
            scroll={false}
            className="button-plain mt-3"
          >
            Show more
          </Link>
        )}
      </section>
    </div>
  );
}
