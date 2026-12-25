import { findGym } from "@/lib/gym";
import { createSupabase } from "@/lib/supabase";
import { Nav } from "./nav";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const gym = await findGym(await createSupabase());
  return (
    <div className="pb-24 md:pt-16 md:pb-4 print:p-0">
      {children}
      {gym && <Nav owner={gym.role === "owner"} />}
    </div>
  );
}
