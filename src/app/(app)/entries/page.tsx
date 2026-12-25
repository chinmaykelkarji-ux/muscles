import Link from "next/link";
import { needGym } from "@/lib/gym";
import { addDays, isDate, showDate, showTime, todayInIndia } from "@/lib/members";
import { createSupabase } from "@/lib/supabase";

export default async function Entries({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const asked = String((await searchParams).date ?? "");
  const today = todayInIndia();
  const date = isDate(asked) && asked <= today ? asked : today;

  const supabase = await createSupabase();
  const [, list] = await Promise.all([
    needGym(supabase),
    supabase
      .from("entry_list")
      .select("id, member_id, full_name, entered_at, override_reason, card_shared", {
        count: "exact",
      })
      .gte("entered_at", `${date}T00:00:00+05:30`)
      .lt("entered_at", `${addDays(date, 1)}T00:00:00+05:30`)
      .order("entered_at", { ascending: false })
      .limit(1000),
  ]);
  if (list.error) throw list.error;

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">
        {date === today ? "Today's entries" : showDate(date)}
      </h1>
      <div className="grid grid-cols-2 gap-3">
        <Link href={`/entries?date=${addDays(date, -1)}`} className="button-plain">
          Day before
        </Link>
        {date < today && (
          <Link href={`/entries?date=${addDays(date, 1)}`} className="button-plain">
            Next day
          </Link>
        )}
      </div>
      <p className="text-base text-neutral-600">
        {list.count} {list.count === 1 ? "entry" : "entries"}
      </p>
      <ul className="rows empty:hidden">
        {list.data.map((e) => (
          <li key={e.id}>
            <Link
              href={`/members/${e.member_id}`}
              prefetch={false}
              className="flex min-h-14 justify-between gap-4 py-3"
            >
              <span className="min-w-0 break-words">
                <span className="font-semibold">{e.full_name}</span>
                {e.card_shared && (
                  <span className="block font-semibold text-red-700">Card shared?</span>
                )}
                {e.override_reason && (
                  <span className="block text-base text-neutral-600">
                    Allowed: {e.override_reason}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-neutral-600 tabular-nums">{showTime(e.entered_at)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
