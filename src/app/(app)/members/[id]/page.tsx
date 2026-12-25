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
import { ConfirmButton } from "@/app/form-parts";
import { deleteMember } from "../actions";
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
        "full_name, phone, photo_path, join_date, plan, plan_start, plan_end, fee_amount, carried_due, amount_paid, due_amount, paused, paused_on, notes",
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

  // The member's own link: they sign in there with their phone and OTP.
  const host = (await headers()).get("host");
  const portal = `${host?.startsWith("localhost") ? "http" : "https"}://${host}/me`;

  const row = (label: string, value: string, strong = false) => (
    <div className="flex justify-between gap-4 py-2">
      <dt className="text-neutral-600">{label}</dt>
      <dd className={`text-right ${strong ? "font-bold" : ""}`}>{value}</dd>
    </div>
  );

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
            width={112}
            height={112}
            className="size-28 shrink-0 rounded-lg object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex size-28 shrink-0 items-center justify-center rounded-lg bg-neutral-200 text-4xl font-semibold"
          >
            {[...m.full_name][0].toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl font-bold break-words">{m.full_name}</h1>
          <a href={`tel:+91${m.phone}`} className="back">
            {m.phone}
          </a>
          <p className={expired ? "font-semibold text-red-700" : "font-semibold"}>
            {m.paused
              ? `Paused${m.paused_on ? ` since ${showDate(m.paused_on)}` : ""}`
              : expired
                ? "Expired"
                : "Active"}
          </p>
        </div>
      </header>

      <dl className="divide-y divide-neutral-200">
        {row("Plan", PLANS[m.plan as Plan].label)}
        {row("Start date", showDate(m.plan_start))}
        {row("End date", showDate(m.plan_end))}
        {row("Joined", showDate(m.join_date))}
        {row("Fees", showRupees(m.fee_amount))}
        {m.carried_due > 0 && row("Old dues", showRupees(m.carried_due))}
        {row("Paid", showRupees(m.amount_paid))}
        {row("Dues", showRupees(m.due_amount), m.due_amount > 0)}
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
            `Namaste ${m.full_name}, see your plan, dues and entries at ${gym.name} here: ${portal} Sign in with this phone number.`,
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
          <h2 className="mb-1 text-xl font-bold">Notes</h2>
          <p className="break-words whitespace-pre-wrap">{m.notes}</p>
        </section>
      )}

      <section>
        <h2 className="mb-1 text-xl font-bold">Payment history</h2>
        {payments.data.length === 0 && <p>No payments yet.</p>}
        <ul className="divide-y divide-neutral-200">
          {payments.data.map((p) => (
            <li key={p.id} className="flex justify-between gap-4 py-2">
              <span>
                {showDate(p.paid_on)}
                <span className="block text-base text-neutral-600">
                  Receipt {p.receipt_no}
                </span>
              </span>
              <span className="text-right">
                {showRupees(p.amount)}
                <span className="block text-base text-neutral-600">
                  {p.method === "upi" ? "UPI" : "Cash"}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-1 text-xl font-bold">Entry history</h2>
        {entries.data.length === 0 && <p>No entries yet.</p>}
        <ul className="divide-y divide-neutral-200">
          {entries.data.map((e) => (
            <li key={e.id} className="py-2">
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
