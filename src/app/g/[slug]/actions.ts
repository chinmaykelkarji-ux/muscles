"use server";

import { cleanPhone, PLANS } from "@/lib/members";
import { createSupabase } from "@/lib/supabase";

export async function requestJoin(slug: string, form: FormData): Promise<string> {
  const name = String(form.get("full_name") ?? "").trim();
  const phone = cleanPhone(String(form.get("phone") ?? ""));
  const plan = String(form.get("plan") ?? "");
  if (!name || name.length > 100) return "Enter your full name.";
  if (!/^[6-9]\d{9}$/.test(phone)) return "Enter a 10-digit mobile number.";
  if (!Object.hasOwn(PLANS, plan)) return "Choose a plan.";

  const supabase = await createSupabase();
  const { error } = await supabase.rpc("request_join", {
    p_slug: slug,
    p_full_name: name,
    p_phone: phone,
    p_plan: plan,
  });
  return error ? "Could not send. Check your internet and try again." : "";
}
