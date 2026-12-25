"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { findGym } from "@/lib/gym";
import { cleanPhone, isDate, PLANS } from "@/lib/members";
import { removePicture, savePicture } from "@/lib/storage";
import { createSupabase } from "@/lib/supabase";

const TRY_AGAIN = "Could not save. Check your internet and try again.";

// Adds a member (id is null) or changes one.
// Returns a message if something is wrong. Goes to the member's page if saved.
export async function saveMember(
  id: string | null,
  form: FormData,
): Promise<string> {
  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value.replace(/\r\n/g, "\n").trim() : "";
  };
  const rupees = (key: string) =>
    /^\d{1,7}$/.test(text(key)) ? Number(text(key)) : NaN;

  const name = text("full_name");
  const phone = cleanPhone(text("phone"));
  const plan = text("plan");
  const fee = rupees("fee_amount");
  const paid = text("paid") === "" ? 0 : rupees("paid");
  const method = text("method");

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
  const gym = await findGym(supabase);
  if (!gym) return TRY_AGAIN;

  let oldPhoto: string | null = null;
  if (id) {
    const { data } = await supabase
      .from("members")
      .select("photo_path")
      .eq("id", id)
      .maybeSingle();
    if (!data) return "This member was deleted.";
    oldPhoto = data.photo_path;
  }

  const photo = await savePicture(supabase, "member-photos", gym.id, form.get("photo"));
  if (photo.failed) return "Could not save the photo. Try again.";

  const { data, error } = id
    ? await supabase
        .from("members")
        .update({
          full_name: name,
          phone,
          join_date: text("join_date"),
          plan,
          plan_start: text("plan_start"),
          plan_end: text("plan_end"),
          fee_amount: fee,
          notes: text("notes") || null,
          ...(photo.path && { photo_path: photo.path }),
        })
        .eq("id", id)
        .select("id")
    : await supabase.rpc("add_member", {
        p_full_name: name,
        p_phone: phone,
        p_photo_path: photo.path,
        p_join_date: text("join_date"),
        p_plan: plan,
        p_plan_start: text("plan_start"),
        p_plan_end: text("plan_end"),
        p_fee_amount: fee,
        p_paid: paid,
        p_method: paid > 0 ? method : null,
        p_notes: text("notes"),
      });

  if (error || (id && data.length === 0)) {
    await removePicture(supabase, "member-photos", photo.path);
    if (error?.code === "23505")
      return "A member with this phone number already exists.";
    if (id && error?.code === "23514")
      return "Fees cannot be less than the amount already paid.";
    console.error("saveMember failed:", error?.code, error?.message);
    return TRY_AGAIN;
  }
  if (photo.path) await removePicture(supabase, "member-photos", oldPhoto);

  redirect(`/members/${id ?? data}`);
}

export async function setPaused(id: string, paused: boolean): Promise<string> {
  const supabase = await createSupabase();
  const { data, error } = await supabase
    .from("members")
    .update({ paused })
    .eq("id", id)
    .select("id");
  if (error || data.length === 0) return TRY_AGAIN;
  revalidatePath(`/members/${id}`);
  return "";
}

// The database only lets the owner do this.
export async function deleteMember(id: string): Promise<string> {
  const supabase = await createSupabase();
  const { data, error } = await supabase
    .from("members")
    .delete()
    .eq("id", id)
    .select("photo_path");
  if (error || data.length === 0) return "Could not delete. Try again.";
  await removePicture(supabase, "member-photos", data[0].photo_path);
  redirect("/members");
}
