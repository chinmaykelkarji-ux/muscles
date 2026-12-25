"use client";

import { ErrorText, Field, useSave } from "@/app/form-parts";
import type { Plan } from "@/lib/members";
import { saveMember } from "./actions";
import { PlanFields } from "./plan-fields";

export type EditableMember = {
  id: string;
  full_name: string;
  phone: string;
  photo_path: string | null;
  join_date: string;
  plan: Plan;
  plan_start: string;
  plan_end: string;
  fee_amount: number;
  carried_due: number;
  amount_paid: number;
  notes: string | null;
};

// Used for both adding (no member given) and editing.
// "request" fills in what a visitor typed in the Join now form.
export function MemberForm({
  today,
  member,
  request,
}: {
  today: string;
  member?: EditableMember;
  request?: { full_name: string; phone: string; plan: Plan };
}) {
  const { error, saving, submit } = useSave();
  const known = member ?? request;

  return (
    <form
      onSubmit={(event) =>
        submit(event, (form) => saveMember(member?.id ?? null, form))
      }
      className="space-y-5"
    >
      <Field label="Full name">
        <input name="full_name" className="field" required maxLength={100} autoComplete="off" defaultValue={known?.full_name} />
      </Field>
      <Field label="Phone">
        <input name="phone" type="tel" className="field" required maxLength={20} autoComplete="off" defaultValue={known?.phone} />
      </Field>
      <Field label={member?.photo_path ? "Change photo (optional)" : "Photo (optional)"}>
        <input name="photo" type="file" accept="image/*" className="field py-3 text-base" />
      </Field>
      <Field label="Join date">
        <input name="join_date" type="date" className="field" required defaultValue={member?.join_date ?? today} />
      </Field>
      {member ? (
        <PlanFields
          first={{
            plan: member.plan,
            start: member.plan_start,
            end: member.plan_end,
            fee: member.fee_amount,
          }}
          oldDues={member.carried_due}
          alreadyPaid={member.amount_paid}
        />
      ) : (
        <PlanFields first={{ plan: request?.plan ?? "monthly", start: today }} />
      )}
      <Field label="Notes (optional)">
        <textarea name="notes" rows={3} maxLength={1000} className="field py-3" defaultValue={member?.notes ?? ""} />
      </Field>
      <ErrorText>{error}</ErrorText>
      <button className="button" disabled={saving}>
        {saving ? "Saving..." : member ? "Save changes" : "Save member"}
      </button>
    </form>
  );
}
