import Link from "next/link";
import { needGym } from "@/lib/gym";
import { createSupabase } from "@/lib/supabase";
import { ConfirmButton } from "@/app/form-parts";
import { signOut } from "@/app/sign-in/actions";
import { removeGymPhoto, removeInvite, removeStaff } from "./actions";
import { AddPhoto } from "./add-photo";
import { AddStaff } from "./add-staff";
import { GymForm } from "./gym-form";

export default async function GymPage({
  searchParams,
}: {
  searchParams: Promise<{ logo?: string }>;
}) {
  const { logo } = await searchParams;
  const supabase = await createSupabase();
  const gym = await needGym(supabase);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold break-words">{gym.name}</h1>
      {logo === "failed" && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-700">
          Your gym is ready, but the logo was not saved. Try the logo again.
        </p>
      )}
      {gym.role === "owner" && (
        <>
          <Link href={`/g/${gym.slug}`} target="_blank" className="button-plain">
            Open public page
          </Link>
          <GymForm gym={gym} />
          <section className="space-y-5 border-t border-neutral-200 pt-6">
            <h2 className="text-2xl font-bold">Photos of the gym</h2>
            {gym.photo_paths.map((path) => (
              <div key={path} className="space-y-3">
                <img
                  src={supabase.storage.from("gym-logos").getPublicUrl(path).data.publicUrl}
                  alt=""
                  className="w-full rounded-xl"
                />
                <ConfirmButton
                  label="Remove photo"
                  question="Remove this photo?"
                  confirmLabel="Yes, remove"
                  action={removeGymPhoto.bind(null, path)}
                />
              </div>
            ))}
            {gym.photo_paths.length < 6 && <AddPhoto />}
          </section>
          <StaffSection />
        </>
      )}
      <form action={signOut} className="border-t border-neutral-200 pt-6">
        <button className="button-plain">Sign out</button>
      </form>
    </div>
  );
}

async function StaffSection() {
  const supabase = await createSupabase();
  const [staff, invites] = await Promise.all([
    supabase
      .from("gym_staff")
      .select("user_id, full_name, phone")
      .eq("role", "staff")
      .order("full_name"),
    supabase.from("staff_invites").select("phone, full_name").order("full_name"),
  ]);
  if (staff.error) throw staff.error;
  if (invites.error) throw invites.error;

  return (
    <section className="space-y-5 border-t border-neutral-200 pt-6">
      <h2 className="text-2xl font-bold">Staff</h2>
      <p className="text-neutral-600">
        Add their phone number. They open this app, sign in with their own OTP
        and tap Join.
      </p>
      <ul className="rows empty:hidden">
        {staff.data.map((person) => (
          <li key={person.user_id} className="space-y-3 py-4">
            <p className="font-semibold break-words">{person.full_name}</p>
            <p className="text-neutral-600">{person.phone}</p>
            <ConfirmButton
              label="Remove"
              question={`Remove ${person.full_name}? They can no longer open your gym.`}
              confirmLabel="Yes, remove"
              action={removeStaff.bind(null, person.user_id)}
            />
          </li>
        ))}
        {invites.data.map((person) => (
          <li key={person.phone} className="space-y-3 py-4">
            <p className="font-semibold break-words">{person.full_name}</p>
            <p className="text-neutral-600">{person.phone} - not joined yet</p>
            <ConfirmButton
              label="Remove"
              question={`Remove ${person.full_name}? They will not be able to join.`}
              confirmLabel="Yes, remove"
              action={removeInvite.bind(null, person.phone)}
            />
          </li>
        ))}
      </ul>
      <AddStaff />
    </section>
  );
}
