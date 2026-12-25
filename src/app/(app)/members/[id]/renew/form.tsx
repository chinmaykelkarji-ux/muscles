"use client";

import { ErrorText, useSave } from "@/app/form-parts";
import type { Plan } from "@/lib/members";
import { renewMember } from "../../actions";
import { PlanFields } from "../../plan-fields";

export function RenewForm({
  id,
  cycle,
  oldDues,
  first,
}: {
  id: string;
  cycle: number;
  oldDues: number;
  first: { plan: Plan; start: string; fee: number };
}) {
  const { error, saving, submit } = useSave();
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => submit(event, (form) => renewMember(id, cycle, form))}
    >
      <PlanFields first={first} oldDues={oldDues} />
      <ErrorText>{error}</ErrorText>
      <button className="button" disabled={saving}>
        {saving ? "Saving..." : "Renew"}
      </button>
    </form>
  );
}
