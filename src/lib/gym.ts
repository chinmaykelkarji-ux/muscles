import { redirect } from "next/navigation";
import { cache } from "react";
import type { Plan } from "./members";
import { createSupabase, type Supabase } from "./supabase";

export type Gym = {
  id: string;
  name: string;
  slug: string;
  address: string | null;
  phone: string | null;
  logo_path: string | null;
  opening_hours: string | null;
  role: "owner" | "staff";
  photo_paths: string[];
} & Prices;

export type Prices = Record<`price_${Plan}`, number | null>;

// The signed-in person's gym, or null if they have none yet.
// "cache" = asked once per page, even if several parts need it.
export const findGym = cache(async (supabase: Supabase): Promise<Gym | null> => {
  const { data, error } = await supabase
    .from("my_gym")
    .select(
      "id, name, slug, address, phone, logo_path, opening_hours, role, photo_paths, price_monthly, price_quarterly, price_half_yearly, price_yearly",
    )
    .maybeSingle();
  if (error) throw error;
  return data as Gym | null;
});

// For pages that need a gym: people without one go to gym setup.
export async function needGym(supabase: Supabase): Promise<Gym> {
  return (await findGym(supabase)) ?? redirect("/setup");
}

export async function needOwner() {
  const supabase = await createSupabase();
  const gym = await needGym(supabase);
  if (gym.role !== "owner") redirect("/scan");
  return { supabase, gym };
}
