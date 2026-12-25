import Link from "next/link";
import { todayInIndia } from "@/lib/members";
import { AddMemberForm } from "./form";

export const dynamic = "force-dynamic"; // "today" must be fresh, not fixed at build time

export default function NewMember() {
  return (
    <div className="space-y-5">
      <Link
        href="/members"
        className="inline-flex min-h-12 items-center font-semibold text-accent"
      >
        Back to members
      </Link>
      <h1 className="text-3xl font-bold">Add member</h1>
      <AddMemberForm today={todayInIndia()} />
    </div>
  );
}
