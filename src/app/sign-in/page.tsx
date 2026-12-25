import { redirect } from "next/navigation";
import { createSupabase } from "@/lib/supabase";
import { Logo } from "@/app/parts";
import { SignInForm } from "./form";

export default async function SignIn() {
  const supabase = await createSupabase();
  const { data } = await supabase.auth.getClaims();
  if (data) redirect("/");

  return (
    <div className="mx-auto max-w-sm space-y-8 pt-10 md:pt-24">
      <header className="flex items-center gap-4">
        <Logo className="size-14" />
        <div>
          <h1 className="text-3xl font-bold">Muscles</h1>
          <p className="text-base text-neutral-600">Gym members, entry and fees</p>
        </div>
      </header>
      <SignInForm />
    </div>
  );
}
