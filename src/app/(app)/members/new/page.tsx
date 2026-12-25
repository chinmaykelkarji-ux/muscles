import Link from "next/link";
import { needGym } from "@/lib/gym";
import { isId, todayInIndia, type Plan } from "@/lib/members";
import { createSupabase } from "@/lib/supabase";
import { MemberForm } from "../member-form";

export default async function NewMember({
  searchParams,
}: {
  searchParams: Promise<{ request?: string | string[] }>;
}) {
  const id = String((await searchParams).request ?? "");
  const supabase = await createSupabase();
  await needGym(supabase);

  let request: { full_name: string; phone: string; plan: Plan } | undefined;
  if (isId(id)) {
    const { data, error } = await supabase
      .from("join_requests")
      .select("full_name, phone, plan")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    request = data ?? undefined;
  }

  return (
    <div className="space-y-5">
      <Link href={request ? "/" : "/members"} className="back">
        Back
      </Link>
      <h1 className="text-3xl font-bold">
        {request ? "Approve member" : "Add member"}
      </h1>
      <MemberForm today={todayInIndia()} request={request} />
    </div>
  );
}
