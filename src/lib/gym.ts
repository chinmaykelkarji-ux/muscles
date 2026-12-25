import { redirect } from "next/navigation";
import { createSupabase } from "./supabase";

export type Gym = {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  logo_path: string | null;
  opening_hours: string | null;
  role: "owner" | "staff";
};

type Supabase = Awaited<ReturnType<typeof createSupabase>>;

// The signed-in person's gym, or null if they have none yet.
export async function findGym(supabase: Supabase): Promise<Gym | null> {
  const { data, error } = await supabase
    .from("my_gym")
    .select("id, name, address, phone, logo_path, opening_hours, role")
    .maybeSingle();
  if (error) throw error;
  return data as Gym | null;
}

// For pages that need a gym: people without one go to gym setup.
export async function needGym(supabase: Supabase): Promise<Gym> {
  return (await findGym(supabase)) ?? redirect("/setup");
}
