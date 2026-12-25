import { redirect } from "next/navigation";
import { findGym } from "@/lib/gym";
import { createSupabase } from "@/lib/supabase";
import { GymForm } from "../gym/gym-form";
import { signOut } from "../sign-in/actions";
import { JoinButton } from "./join-button";

export default async function Setup() {
  const supabase = await createSupabase();
  const [gym, invites] = await Promise.all([
    findGym(supabase),
    supabase.rpc("my_invites"),
  ]);
  if (gym) redirect("/members");
  if (invites.error) throw invites.error;
  const gyms = invites.data as { gym_id: string; gym_name: string }[];

  return (
    <div className="space-y-6">
      {gyms.length > 0 && (
        <section className="space-y-4 border-b border-neutral-200 pb-6">
          <h1 className="text-3xl font-bold">Join as staff</h1>
          {gyms.map((g) => (
            <JoinButton key={g.gym_id} gymId={g.gym_id} name={g.gym_name} />
          ))}
        </section>
      )}
      <h2 className="text-3xl font-bold">Create your gym</h2>
      {gyms.length === 0 && (
        <p>
          For gym owners. If you are staff, ask the owner to add your phone
          number, then open this page again.
        </p>
      )}
      <GymForm />
      <form action={signOut} className="border-t border-neutral-200 pt-6">
        <button className="button-plain">Sign out</button>
      </form>
    </div>
  );
}
