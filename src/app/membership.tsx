import { Row, StatusBadge } from "@/app/parts";
import { PLANS, showDate, showDateTime, showRupees, type Plan } from "@/lib/members";

export type Membership = {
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

// What a member sees about themselves: after sign-in, or with their private link.
export function MembershipCard({ m }: { m: Membership }) {
  return (
    <section className="space-y-4">
      <header>
        <p className="break-words text-neutral-600">{m.gym_name}</p>
        <h1 className="text-3xl font-bold break-words">{m.full_name}</h1>
        <p className="mt-2">
          <StatusBadge status={m.status} />
        </p>
      </header>
      <dl className="rows">
        <Row label="Plan" value={PLANS[m.plan].label} />
        <Row label="Start date" value={showDate(m.plan_start)} />
        <Row label="End date" value={showDate(m.plan_end)} strong />
        <Row label="Fees" value={showRupees(m.total_fee)} />
        <Row label="Paid" value={showRupees(m.amount_paid)} />
        <Row label="Dues" value={showRupees(m.due_amount)} strong={m.due_amount > 0} />
      </dl>
      <div>
        <h2 className="mb-2 text-xl font-bold">Entry history</h2>
        {m.entries.length === 0 && <p className="text-neutral-600">No entries yet.</p>}
        <ul className="rows empty:hidden">
          {m.entries.map((moment) => (
            <li key={moment} className="py-3">
              {showDateTime(moment)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
