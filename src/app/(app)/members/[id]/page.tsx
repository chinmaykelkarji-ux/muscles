import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { needGym } from "@/lib/gym";
import {
  isId,
  PLANS,
  showDate,
  showDateTime,
  showRupees,
  todayInIndia,
  whatsappLink,
  type Plan,
} from "@/lib/members";
import { photoLinks } from "@/lib/storage";
import { createSupabase } from "@/lib/supabase";
import { Initials, Row, StatusBadge } from "@/app/parts";
import { ConfirmButton } from "@/app/form-parts";
import { changeLink, deleteMember } from "../actions";
import { PauseButton } from "../pause-button";

const HISTORY = 50;

export default async function MemberPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isId(id)) notFound();

  const supabase = await createSupabase();
  const [gym, found, payments, entries] = await Promise.all([
    needGym(supabase),
    supabase
      .from("members")
      .select(
        "full_name, phone, photo_path, join_date, plan, plan_start, plan_end, fee_amount, carried_due, amount_paid, due_amount, paused, paused_on, notes, link_token",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("payments")
      .select("id, amount, paid_on, method, receipt_no")
      .eq("member_id", id)
      .order("receipt_no", { ascending: false })
      .limit(HISTORY),
    supabase
      .from("entries")
      .select("id, entered_at, override_reason")
      .eq("member_id", id)
      .order("entered_at", { ascending: false })
      .limit(HISTORY),
  ]);
  if (found.error) throw found.error;
  if (payments.error) throw payments.error;
  if (entries.error) throw entries.error;
  const m = found.data;
  if (!m) notFound();

  const photo = (await photoLinks(supabase, [m.photo_path])).get(m.photo_path);
  const expired = !m.paused && m.plan_end < todayInIndia();

  // The member's private link. It opens their page without signing in.
  // Always the public address: Vercel's other addresses for this app ask visitors to sign in.
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? (await headers()).get("host");
  const portal = `${host?.startsWith("localhost") ? "http" : "https"}://${host}/m/${m.link_token}`;

  return (
    <div className="space-y-6">
      <Link href="/members" className="back">
        Back to members
      </Link>

      <header className="flex items-center gap-4">
        {photo ? (
          <img
            src={photo}
            alt={`Photo of ${m.full_name}`}
            width={96}
            height={96}
            className="size-24 shrink-0 rounded-xl object-cover"
          />
        ) : (
          <Initials name={m.full_name} className="size-24 rounded-xl text-3xl" />
        )}
        <div className="min-w-0">
          <h1 className="text-2xl font-bold break-words">{m.full_name}</h1>
          <a href={`tel:+91${m.phone}`} className="back">
            {m.phone}
          </a>
          <p>
            <StatusBadge status={m.paused ? "paused" : expired ? "expired" : "active"} />
            {m.paused && m.paused_on && (
              <span className="text-base text-neutral-600"> since {showDate(m.paused_on)}</span>
            )}
          </p>
        </div>
      </header>

      <dl className="rows">
        <Row label="Plan" value={PLANS[m.plan as Plan].label} />
        <Row label="Start date" value={showDate(m.plan_start)} />
        <Row label="End date" value={showDate(m.plan_end)} />
        <Row label="Joined" value={showDate(m.join_date)} />
        <Row label="Fees" value={showRupees(m.fee_amount)} />
        {m.carried_due > 0 && <Row label="Old dues" value={showRupees(m.carried_due)} />}
        <Row label="Paid" value={showRupees(m.amount_paid)} />
        <Row label="Dues" value={showRupees(m.due_amount)} strong={m.due_amount > 0} />
      </dl>

      <div className="space-y-3">
        {m.due_amount > 0 && (
          <Link href={`/members/${id}/pay`} className="button">
            Take fees
          </Link>
        )}
        {!m.paused && (
          <Link
            href={`/members/${id}/renew`}
            className={m.due_amount > 0 ? "button-plain" : "button"}
          >
            Renew plan
          </Link>
        )}
        <Link href={`/members/${id}/card`} className="button-plain">
          QR card
        </Link>
        <a
          href={whatsappLink(
            m.phone,
            `Namaste ${m.full_name}, see your plan, dues and entries at ${gym.name} here: ${portal} This link is only for you, please do not share it.`,
          )}
          target="_blank"
          rel="noreferrer"
          className="button-plain"
        >
          Send member link on WhatsApp
        </a>
      </div>

      {m.notes && (
        <section>
          <h2 className="mb-2 text-xl font-bold">Notes</h2>
          <p className="break-words whitespace-pre-wrap">{m.notes}</p>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-xl font-bold">Payment history</h2>
        {payments.data.length === 0 && <p className="text-neutral-600">No payments yet.</p>}
        <ul className="rows empty:hidden">
          {payments.data.map((p) => (
            <li key={p.id} className="flex justify-between gap-4 py-3">
              <span>
                {showDate(p.paid_on)}
                <span className="block text-base text-neutral-600">
                  Receipt {p.receipt_no}
                </span>
              </span>
              <span className="text-right font-semibold tabular-nums">
                {showRupees(p.amount)}
                <span className="block text-base font-normal text-neutral-600">
                  {p.method === "upi" ? "UPI" : "Cash"}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-xl font-bold">Entry history</h2>
        {entries.data.length === 0 && <p className="text-neutral-600">No entries yet.</p>}
        <ul className="rows empty:hidden">
          {entries.data.map((e) => (
            <li key={e.id} className="py-3">
              {showDateTime(e.entered_at)}
              {e.override_reason && (
                <span className="block text-base text-neutral-600">
                  Allowed: {e.override_reason}
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <div className="space-y-3 border-t border-neutral-200 pt-6">
        <Link href={`/members/${id}/edit`} className="button-plain">
          Edit
        </Link>
        <PauseButton id={id} paused={m.paused} />
        <ConfirmButton
          label="Change member link"
          question={`Make a new link for ${m.full_name}? The old link stops working. Send the new one on WhatsApp.`}
          confirmLabel="Yes, change link"
          action={changeLink.bind(null, id)}
        />
        {gym.role === "owner" && (
          <ConfirmButton
            label="Delete"
            question={`Delete ${m.full_name}? Their details and entry history are removed for good. Payments stay in your totals.`}
            confirmLabel="Yes, delete"
            action={deleteMember.bind(null, id)}
          />
        )}
      </div>
    </div>
  );
}
