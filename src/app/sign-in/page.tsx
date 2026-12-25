import { redirect } from "next/navigation";
import { createSupabase } from "@/lib/supabase";
import { SignInForm } from "./form";

export default async function SignIn() {
  const supabase = await createSupabase();
  const { data } = await supabase.auth.getClaims();
  if (data) redirect("/members");

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold">Muscles</h1>
      <SignInForm />
    </div>
  );
}
