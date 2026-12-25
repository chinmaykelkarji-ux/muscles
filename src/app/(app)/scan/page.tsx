import Link from "next/link";
import { needGym } from "@/lib/gym";
import { createSupabase } from "@/lib/supabase";
import { Scanner } from "./scanner";

export default async function Scan() {
  await needGym(await createSupabase());
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold">Entry</h1>
      <Scanner />
      <Link href="/entries" className="button-plain">
        Today&apos;s entries
      </Link>
    </div>
  );
}
