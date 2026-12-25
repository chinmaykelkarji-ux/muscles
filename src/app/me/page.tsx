import Link from "next/link";
import { signOut } from "@/app/sign-in/actions";
import { PLANS, showDate, showDateTime, showRupees, type Plan } from "@/lib/members";
import { createSupabase } from "@/lib/supabase";

type Membership = {
  member_id: string;
  gym_name: string;
  full_name: string;
  plan: Plan;
  plan_start: string;
  plan_end: string;
  total_fee: number;
  amount_paid: number;
  due_amount: number;
  status: "active" | "expired" | "paused";
  entries: string[];
};

// The member's own page. They can only look, nothing here can be changed.
export default async function Me() {
  const supabase = await createSupabase();
  const { data, error } = await supabase.rpc("my_memberships");
  if (error) throw error;
  const memberships = data as Membership[];

  const row = (label: string, value: string, strong = false) => (
    <div className="flex justify-between gap-4 py-2">
      <dt className="text-neutral-600">{label}</dt>
      <dd className={`text-right ${strong ? "font-bold" : ""}`}>{value}</dd>
    </div>
  );

  return (
    <div className="space-y-8">
      {memberships.length === 0 && (
        <p>
          No gym has this phone number. Ask your gym to check the number they
          saved for you.
        </p>
      )}
      {memberships.map((m) => (
        <section key={m.member_id} className="space-y-4">
          <header>
            <p className="break-words text-neutral-600">{m.gym_name}</p>
            <h1 className="text-3xl font-bold break-words">{m.full_name}</h1>
          </header>
          <dl className="divide-y divide-neutral-200">
            {row("Plan", PLANS[m.plan].label)}
            {row("Status", { active: "Active", expired: "Expired", paused: "Paused" }[m.status], true)}
            {row("Start date", showDate(m.plan_start))}
            {row("End date", showDate(m.plan_end), true)}
            {row("Fees", showRupees(m.total_fee))}
            {row("Paid", showRupees(m.amount_paid))}
            {row("Dues", showRupees(m.due_amount), m.due_amount > 0)}
          </dl>
          <div>
            <h2 className="mb-1 text-xl font-bold">Entry history</h2>
            {m.entries.length === 0 && <p>No entries yet.</p>}
            <ul className="divide-y divide-neutral-200">
              {m.entries.map((moment) => (
                <li key={moment} className="py-2">
                  {showDateTime(moment)}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ))}
      <div className="space-y-3 border-t border-neutral-200 pt-6">
        <form action={signOut}>
          <button className="button-plain">Sign out</button>
        </form>
        <Link href="/setup?owner=1" className="back">
          I own a gym
        </Link>
      </div>
    </div>
  );
}
