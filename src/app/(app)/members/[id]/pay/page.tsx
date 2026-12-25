import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isId, showRupees, todayInIndia } from "@/lib/members";
import { createSupabase } from "@/lib/supabase";
import { PayForm } from "./form";

export default async function Pay({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const supabase = await createSupabase();
  const { data, error } = await supabase
    .from("members")
    .select("full_name, due_amount")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) notFound();
  if (data.due_amount === 0) redirect(`/members/${id}`);

  return (
    <div className="space-y-5">
      <Link href={`/members/${id}`} className="back">
        Back to member
      </Link>
      <h1 className="text-3xl font-bold">Take fees</h1>
      <p className="break-words">
        {data.full_name}. Dues: <b>{showRupees(data.due_amount)}</b>
      </p>
      <PayForm id={id} due={data.due_amount} today={todayInIndia()} />
    </div>
  );
}
