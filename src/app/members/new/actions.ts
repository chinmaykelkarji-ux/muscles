"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { cleanPhone, isDate, PLANS } from "@/lib/members";
import { createSupabase } from "@/lib/supabase";

const TRY_AGAIN = "Could not save. Check your internet and try again.";

// Returns a message if something is wrong. Goes to the member list if saved.
export async function addMember(form: FormData): Promise<string> {
  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  const rupees = (key: string) =>
    /^\d{1,7}$/.test(text(key)) ? Number(text(key)) : NaN;

  const name = text("full_name");
  const phone = cleanPhone(text("phone"));
  const plan = text("plan");
  const fee = rupees("fee_amount");
  const paid = text("paid") === "" ? 0 : rupees("paid");
  const method = text("method");
  const photo = form.get("photo");

  if (!name || name.length > 100) return "Enter the member's full name.";
  if (!/^[6-9]\d{9}$/.test(phone)) return "Enter a 10-digit mobile number.";
  if (!Object.hasOwn(PLANS, plan)) return "Choose a plan.";
  if (!["join_date", "plan_start", "plan_end"].every((key) => isDate(text(key))))
    return "Fill in all the dates.";
  if (text("plan_end") < text("plan_start"))
    return "Plan end date must be after the start date.";
  if (!(fee <= 1000000)) return "Enter the fees in rupees, without paise.";
  if (!(paid <= fee)) return "Amount paid cannot be more than the fees.";
  if (paid > 0 && method !== "cash" && method !== "upi")
    return "Choose Cash or UPI.";
  if (text("notes").length > 1000) return "Notes are too long.";

  const supabase = await createSupabase();
  const photos = supabase.storage.from("member-photos");
  let photoPath: string | null = null;

  if (photo instanceof File && photo.size > 0) {
    const { data: gym } = await supabase.from("gyms").select("id").maybeSingle();
    if (!gym) return TRY_AGAIN;
    photoPath = `${gym.id}/${randomUUID()}.jpg`;
    const { error } = await photos.upload(photoPath, photo, {
      contentType: "image/jpeg",
    });
    if (error) return "Could not save the photo. Try again.";
  }

  const { error } = await supabase.rpc("add_member", {
    p_full_name: name,
    p_phone: phone,
    p_photo_path: photoPath,
    p_join_date: text("join_date"),
    p_plan: plan,
    p_plan_start: text("plan_start"),
    p_plan_end: text("plan_end"),
    p_fee_amount: fee,
    p_paid: paid,
    p_method: paid > 0 ? method : null,
    p_notes: text("notes"),
  });

  if (error) {
    if (photoPath) await photos.remove([photoPath]);
    if (error.code === "23505")
      return "A member with this phone number already exists.";
    console.error("add_member failed:", error.code, error.message);
    return TRY_AGAIN;
  }

  redirect(`/members?q=${phone}`);
}
