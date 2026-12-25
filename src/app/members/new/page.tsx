import Link from "next/link";
import { todayInIndia } from "@/lib/members";
import { MemberForm } from "../member-form";

export const dynamic = "force-dynamic"; // "today" must be fresh, not fixed at build time

export default function NewMember() {
  return (
    <div className="space-y-5">
      <Link href="/members" className="back">
        Back to members
      </Link>
      <h1 className="text-3xl font-bold">Add member</h1>
      <MemberForm today={todayInIndia()} />
    </div>
  );
}
