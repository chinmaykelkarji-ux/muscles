import Link from "next/link";
import { ConfirmButton } from "@/app/form-parts";
import { needOwner } from "@/lib/gym";
import { addDays, PLANS, showDate, showRupees, showTime, todayInIndia, type Plan } from "@/lib/members";
import { removeJoinRequest } from "./gym/actions";

export default async function Dashboard() {
  const { supabase, gym } = await needOwner();
  const today = todayInIndia();
  const [totals, due, shared, requests] = await Promise.all([
    supabase.rpc("dashboard"),
    supabase
      .from("member_list")
      .select("id, full_name, plan_end, due_amount")
      .neq("status", "paused")
      .lte("plan_end", addDays(today, 7))
      .order("plan_end", { ascending: false })
      .order("id")
      .limit(5),
    supabase
      .from("entry_list")
      .select("id, member_id, full_name, entered_at")
      .eq("card_shared", true)
      .gte("entered_at", `${today}T00:00:00+05:30`)
      .order("entered_at", { ascending: false })
      .limit(20),
    supabase
      .from("join_requests")
      .select("id, full_name, phone, plan")
      .order("created_at")
      .limit(50),
  ]);
  for (const result of [totals, due, shared, requests]) {
    if (result.error) throw result.error;
  }
  const t = totals.data![0];

  const box = (label: string, value: string, href: string, note?: string) => (
    <Link href={href} className="card flex flex-col p-4 hover:border-neutral-400">
      <span className="text-base text-neutral-600">{label}</span>
      <span className="mt-1 text-3xl font-bold tracking-tight break-words tabular-nums">{value}</span>
      {note && <span className="text-base text-neutral-600">{note}</span>}
    </Link>
  );

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold break-words">{gym.name}</h1>

      {shared.data!.length > 0 && (
        <section role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4">
          <h2 className="text-xl font-bold text-red-700">Card shared?</h2>
          <p className="text-base">
            The same card was scanned on two phones within 10 minutes today.
          </p>
          <ul>
            {shared.data!.map((e) => (
              <li key={e.id}>
                <Link href={`/members/${e.member_id}`} className="back">
                  {e.full_name}, {showTime(e.entered_at)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3">
        {box("Entries today", String(t.entries_today), "/entries")}
        {box("Active members", String(t.active_members), "/members?status=active")}
        {box(
          "Dues pending",
          showRupees(t.dues_total),
          "/members?due=1",
          `${t.dues_members} ${t.dues_members === 1 ? "member" : "members"}`,
        )}
        {box("Plans ending in 7 days", String(t.expiring), "/fees")}
      </div>

      {requests.data!.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl font-bold">New join requests</h2>
          <ul className="rows">
            {requests.data!.map((r) => (
              <li key={r.id} className="space-y-3 py-4">
                <div>
                  <p className="font-semibold break-words">{r.full_name}</p>
                  <a href={`tel:+91${r.phone}`} className="back">
                    {r.phone}
                  </a>
                  <p>{PLANS[r.plan as Plan].label}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Link href={`/members/new?request=${r.id}`} className="button">
                    Approve
                  </Link>
                  <ConfirmButton
                    label="Reject"
                    question={`Reject ${r.full_name}?`}
                    confirmLabel="Yes, reject"
                    action={removeJoinRequest.bind(null, r.id)}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-xl font-bold">Who is due</h2>
        {due.data!.length === 0 && <p className="text-neutral-600">No plan has ended or ends within 7 days.</p>}
        <ul className="rows empty:hidden">
          {due.data!.map((m) => (
            <li key={m.id}>
              <Link
                href={`/members/${m.id}`}
                prefetch={false}
                className="flex min-h-14 items-center justify-between gap-4 py-3"
              >
                <span className="min-w-0">
                  <span className="block font-semibold break-words">{m.full_name}</span>
                  <span className={`text-base ${m.plan_end < today ? "text-red-700" : "text-neutral-600"}`}>
                    {m.plan_end < today ? "Ended" : "Ends"} {showDate(m.plan_end)}
                  </span>
                </span>
                {m.due_amount > 0 && (
                  <span className="shrink-0 font-semibold">{showRupees(m.due_amount)} due</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/fees" className="button-plain mt-3">
          See full due list
        </Link>
      </section>
    </div>
  );
}
