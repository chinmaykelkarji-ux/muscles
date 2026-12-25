"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { findGym } from "@/lib/gym";
import { cleanPhone, PLANS } from "@/lib/members";
import { removePicture, savePicture } from "@/lib/storage";
import { createSupabase } from "@/lib/supabase";

const TRY_AGAIN = "Could not save. Check your internet and try again.";

// Creates the gym the first time, and changes it after that.
export async function saveGym(form: FormData): Promise<string> {
  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value.replace(/\r\n/g, "\n").trim() : "";
  };
  const details = {
    name: text("name"),
    address: text("address"),
    phone: cleanPhone(text("phone")),
    opening_hours: text("opening_hours"),
  };
  const prices: Record<string, number | null> = {};
  for (const plan of Object.keys(PLANS)) {
    const price = text(`price_${plan}`);
    if (price && !(/^\d{1,7}$/.test(price) && +price >= 1 && +price <= 1000000))
      return "Enter plan prices in rupees, without paise.";
    prices[`price_${plan}`] = price ? Number(price) : null;
  }
  if (!details.name || details.name.length > 100) return "Enter the gym's name.";
  if (!details.address || details.address.length > 300) return "Enter the address.";
  if (!/^[6-9]\d{9}$/.test(details.phone)) return "Enter a 10-digit mobile number.";
  if (!details.opening_hours || details.opening_hours.length > 300)
    return "Enter the opening hours.";

  const supabase = await createSupabase();
  const gym = await findGym(supabase);
  if (gym && gym.role !== "owner") return "Only the owner can change this.";

  let gymId = gym?.id;
  if (!gymId) {
    const { data, error } = await supabase.rpc("create_gym", {
      p_name: details.name,
      p_address: details.address,
      p_phone: details.phone,
      p_opening_hours: details.opening_hours,
    });
    if (error) {
      console.error("create_gym failed:", error.code, error.message);
      return TRY_AGAIN;
    }
    gymId = data as string;
  }

  const logo = await savePicture(supabase, "gym-logos", gymId, form.get("photo"));
  {
    const { data, error } = await supabase
      .from("gyms")
      .update({ ...details, ...prices, ...(logo.path && { logo_path: logo.path }) })
      .eq("id", gymId)
      .select("id");
    if (error || data.length === 0) {
      await removePicture(supabase, "gym-logos", logo.path);
      if (gym) return TRY_AGAIN;
    } else if (logo.path) {
      await removePicture(supabase, "gym-logos", gym?.logo_path ?? null);
    }
  }

  // The gym exists by now, so a new owner continues even if the logo failed.
  if (!gym) redirect(logo.failed ? "/gym?logo=failed" : "/");
  if (logo.failed) return "Details saved, but not the logo. Try the logo again.";
  revalidatePath("/gym");
  return "";
}

export async function joinGym(gymId: string): Promise<string> {
  const supabase = await createSupabase();
  const { error } = await supabase.rpc("join_gym", { p_gym_id: gymId });
  if (error) return "Could not join. Ask the owner to add your number again.";
  redirect("/");
}

const MAX_PHOTOS = 6;

export async function addGymPhoto(form: FormData): Promise<string> {
  const supabase = await createSupabase();
  const gym = await findGym(supabase);
  if (gym?.role !== "owner") return "Only the owner can change this.";
  if (gym.photo_paths.length >= MAX_PHOTOS) return "Remove a photo first.";

  const photo = await savePicture(supabase, "gym-logos", gym.id, form.get("photo"));
  if (!photo.path) return photo.failed ? TRY_AGAIN : "Choose a photo first.";
  const { data, error } = await supabase
    .from("gyms")
    .update({ photo_paths: [...gym.photo_paths, photo.path] })
    .eq("id", gym.id)
    .select("id");
  if (error || data.length === 0) {
    await removePicture(supabase, "gym-logos", photo.path);
    return TRY_AGAIN;
  }
  revalidatePath("/gym");
  return "";
}

export async function removeGymPhoto(path: string): Promise<string> {
  const supabase = await createSupabase();
  const gym = await findGym(supabase);
  if (gym?.role !== "owner" || !gym.photo_paths.includes(path)) return TRY_AGAIN;
  const { data, error } = await supabase
    .from("gyms")
    .update({ photo_paths: gym.photo_paths.filter((p) => p !== path) })
    .eq("id", gym.id)
    .select("id");
  if (error || data.length === 0) return TRY_AGAIN;
  await removePicture(supabase, "gym-logos", path);
  revalidatePath("/gym");
  return "";
}

export async function removeJoinRequest(id: string): Promise<string> {
  const supabase = await createSupabase();
  const { data, error } = await supabase
    .from("join_requests")
    .delete()
    .eq("id", id)
    .select("id");
  if (error || data.length === 0) return "Could not remove. Try again.";
  revalidatePath("/");
  return "";
}

export async function addStaff(form: FormData): Promise<string> {
  const name = String(form.get("full_name") ?? "").trim();
  const phone = cleanPhone(String(form.get("phone") ?? ""));
  if (!name || name.length > 100) return "Enter the staff member's name.";
  if (!/^[6-9]\d{9}$/.test(phone)) return "Enter a 10-digit mobile number.";

  const supabase = await createSupabase();
  const gym = await findGym(supabase);
  if (gym?.role !== "owner") return "Only the owner can add staff.";

  const already = await supabase
    .from("gym_staff")
    .select("user_id")
    .eq("phone", phone);
  if (already.error) return TRY_AGAIN;
  if (already.data.length > 0) return "This number already works at your gym.";

  const { error } = await supabase
    .from("staff_invites")
    .insert({ gym_id: gym.id, phone, full_name: name });
  if (error) {
    return error.code === "23505" ? "This number is already added." : TRY_AGAIN;
  }
  revalidatePath("/gym");
  return "";
}

export async function removeStaff(userId: string): Promise<string> {
  const supabase = await createSupabase();
  const { data, error } = await supabase
    .from("gym_staff")
    .delete()
    .eq("user_id", userId)
    .select("user_id");
  if (error || data.length === 0) return "Could not remove. Try again.";
  revalidatePath("/gym");
  return "";
}

export async function removeInvite(phone: string): Promise<string> {
  const supabase = await createSupabase();
  const { data, error } = await supabase
    .from("staff_invites")
    .delete()
    .eq("phone", phone)
    .select("phone");
  if (error || data.length === 0) return "Could not remove. Try again.";
  revalidatePath("/gym");
  return "";
}
