"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { findGym } from "@/lib/gym";
import { cleanPhone, isDate, PLANS, todayInIndia } from "@/lib/members";
import { removePicture, savePicture } from "@/lib/storage";
import { createSupabase } from "@/lib/supabase";

const TRY_AGAIN = "Could not save. Check your internet and try again.";
const TOO_MUCH = "Amount paid cannot be more than the dues.";

function reader(form: FormData) {
  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value.replace(/\r\n/g, "\n").trim() : "";
  };
  const rupees = (key: string) =>
    /^\d{1,7}$/.test(text(key)) ? Number(text(key)) : NaN;
  return { text, rupees };
}

// Checks the plan part of a form. Returns a message, or the clean values.
function readPlan(form: FormData) {
  const { text, rupees } = reader(form);
  const plan = text("plan");
  const start = text("plan_start");
  const end = text("plan_end");
  const fee = rupees("fee_amount");
  const paid = text("paid") === "" ? 0 : rupees("paid");
  const method = text("method");

  if (!Object.hasOwn(PLANS, plan)) return "Choose a plan.";
  if (!isDate(start) || !isDate(end)) return "Fill in all the dates.";
  if (end < start) return "Plan end date must be after the start date.";
  if (!(fee <= 1000000)) return "Enter the fees in rupees, without paise.";
  if (!(paid >= 0)) return "Enter the amount paid in rupees, without paise.";
  if (paid > 0 && method !== "cash" && method !== "upi")
    return "Choose Cash or UPI.";
  return { plan, start, end, fee, paid, method: paid > 0 ? method : null };
}

// Adds a member (id is null) or changes one.
// Returns a message if something is wrong. Goes to the member's page if saved.
export async function saveMember(
  id: string | null,
  form: FormData,
): Promise<string> {
  const { text } = reader(form);
  const name = text("full_name");
  const phone = cleanPhone(text("phone"));

  if (!name || name.length > 100) return "Enter the member's full name.";
  if (!/^[6-9]\d{9}$/.test(phone)) return "Enter a 10-digit mobile number.";
  if (!isDate(text("join_date"))) return "Fill in all the dates.";
  if (text("notes").length > 1000) return "Notes are too long.";
  const plan = readPlan(form);
  if (typeof plan === "string") return plan;
  if (!id && plan.paid > plan.fee) return TOO_MUCH;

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
          plan: plan.plan,
          plan_start: plan.start,
          plan_end: plan.end,
          fee_amount: plan.fee,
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
        p_plan: plan.plan,
        p_plan_start: plan.start,
        p_plan_end: plan.end,
        p_fee_amount: plan.fee,
        p_paid: plan.paid,
        p_method: plan.method,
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

// Makes a new private link for the member. The old one stops working.
export async function changeLink(id: string): Promise<string> {
  const supabase = await createSupabase();
  const { error } = await supabase.rpc("change_member_link", { p_member: id });
  if (error) return TRY_AGAIN;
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

export async function takePayment(id: string, form: FormData): Promise<string> {
  const { text, rupees } = reader(form);
  const amount = rupees("amount");
  const method = text("method");
  if (!(amount >= 1)) return "Enter the amount in rupees, without paise.";
  if (method !== "cash" && method !== "upi") return "Choose Cash or UPI.";
  if (!isDate(text("paid_on")) || text("paid_on") > todayInIndia())
    return "Paid date cannot be in the future.";

  const supabase = await createSupabase();
  const { error } = await supabase.rpc("take_payment", {
    p_member: id,
    p_amount: amount,
    p_method: method,
    p_paid_on: text("paid_on"),
  });
  if (error) {
    if (error.code === "23514") return TOO_MUCH;
    console.error("take_payment failed:", error.code, error.message);
    return TRY_AGAIN;
  }
  redirect(`/members/${id}`);
}

export async function renewMember(
  id: string,
  cycle: number,
  form: FormData,
): Promise<string> {
  const plan = readPlan(form);
  if (typeof plan === "string") return plan;

  const supabase = await createSupabase();
  const { error } = await supabase.rpc("renew_member", {
    p_member: id,
    p_cycle: cycle,
    p_plan: plan.plan,
    p_start: plan.start,
    p_end: plan.end,
    p_fee: plan.fee,
    p_paid: plan.paid,
    p_method: plan.method,
  });
  if (error) {
    if (error.code === "23514") return TOO_MUCH;
    if (error.code === "P0001")
      return "This plan was already renewed. Open the member again to check.";
    console.error("renew_member failed:", error.code, error.message);
    return TRY_AGAIN;
  }
  redirect(`/members/${id}`);
}
