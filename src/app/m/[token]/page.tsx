import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MembershipCard, type Membership } from "@/app/membership";
import { isId } from "@/lib/members";
import { createSupabase } from "@/lib/supabase";

// The link itself is the key, so keep it out of search engines and other sites.
// No name here: WhatsApp shows the title when the link is sent.
export const metadata: Metadata = {
  title: "My gym plan",
  description: "Your plan, dues and entries",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

// A member's page, opened with their private link. They can only look.
export default async function MemberLink({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isId(token)) notFound();
  const supabase = await createSupabase();
  const { data, error } = await supabase.rpc("member_page", { p_token: token });
  if (error) throw error;
  const m = (data as Membership[])[0];
  if (!m) notFound();
  return <MembershipCard m={m} />;
}
