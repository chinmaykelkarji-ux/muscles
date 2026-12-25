"use server";

import { redirect } from "next/navigation";
import { cleanPhone } from "@/lib/members";
import { createSupabase } from "@/lib/supabase";

export async function sendCode(phoneText: string): Promise<string> {
  const phone = cleanPhone(String(phoneText));
  if (!/^[6-9]\d{9}$/.test(phone)) return "Enter a 10-digit mobile number.";

  const supabase = await createSupabase();
  const { error } = await supabase.auth.signInWithOtp({ phone: `+91${phone}` });
  if (!error) return "";
  if (error.status === 429) return "Please wait a minute, then try again.";
  console.error("OTP not sent:", error.code, error.message);
  return "Could not send the OTP. Try again.";
}

export async function checkCode(
  phoneText: string,
  codeText: string,
): Promise<string> {
  const phone = cleanPhone(String(phoneText));
  const token = String(codeText).replace(/\D/g, "");
  if (token.length !== 6) return "Enter the 6-digit OTP.";

  const supabase = await createSupabase();
  const { error } = await supabase.auth.verifyOtp({
    phone: `+91${phone}`,
    token,
    type: "sms",
  });
  if (error) {
    if (error.status === 429) return "Too many tries. Please wait a few minutes.";
    return "Wrong or old OTP. Check it, or send a new one.";
  }
  redirect("/members");
}

export async function signOut() {
  const supabase = await createSupabase();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in");
}
