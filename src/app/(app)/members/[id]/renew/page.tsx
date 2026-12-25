import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { addDays, isId, todayInIndia, type Plan } from "@/lib/members";
import { createSupabase } from "@/lib/supabase";
import { RenewForm } from "./form";

export default async function Renew({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const supabase = await createSupabase();
  const { data, error } = await supabase
    .from("members")
    .select("full_name, plan, plan_end, fee_amount, due_amount, cycle_no, paused")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) notFound();
  if (data.paused) redirect(`/members/${id}`);

  // Renewing early: the new plan starts the day after the old one ends.
  const today = todayInIndia();
  const start = data.plan_end >= today ? addDays(data.plan_end, 1) : today;

  return (
    <div className="space-y-5">
      <Link href={`/members/${id}`} className="back">
        Back to member
      </Link>
      <h1 className="text-3xl font-bold">Renew plan</h1>
      <p className="break-words">{data.full_name}</p>
      <RenewForm
        id={id}
        cycle={data.cycle_no}
        oldDues={data.due_amount}
        first={{ plan: data.plan as Plan, start, fee: data.fee_amount }}
      />
    </div>
  );
}
