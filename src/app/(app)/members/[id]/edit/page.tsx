import Link from "next/link";
import { notFound } from "next/navigation";
import { isId, todayInIndia } from "@/lib/members";
import { createSupabase } from "@/lib/supabase";
import { MemberForm, type EditableMember } from "../../member-form";

export default async function EditMember({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isId(id)) notFound();

  const supabase = await createSupabase();
  const { data, error } = await supabase
    .from("members")
    .select(
      "id, full_name, phone, photo_path, join_date, plan, plan_start, plan_end, fee_amount, carried_due, amount_paid, notes",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) notFound();

  return (
    <div className="space-y-5">
      <Link href={`/members/${id}`} className="back">
        Back to member
      </Link>
      <h1 className="text-3xl font-bold">Edit member</h1>
      <MemberForm today={todayInIndia()} member={data as EditableMember} />
    </div>
  );
}
