"use client";

import { useState } from "react";
import { PLANS, planEndDate, showRupees, type Plan } from "@/lib/members";
import { ErrorText, Field, useSave } from "../form-parts";
import { saveMember } from "./actions";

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
  amount_paid: number;
  notes: string | null;
};

// Used for both adding (no member given) and editing.
export function MemberForm({
  today,
  member,
}: {
  today: string;
  member?: EditableMember;
}) {
  const [plan, setPlan] = useState<Plan>(member?.plan ?? "monthly");
  const [start, setStart] = useState(member?.plan_start ?? today);
  const [end, setEnd] = useState(member?.plan_end ?? planEndDate(today, "monthly"));
  const [fee, setFee] = useState(member ? String(member.fee_amount) : "");
  const [paid, setPaid] = useState("");
  const { error, saving, submit } = useSave();

  const due = Number(fee) - (member ? member.amount_paid : Number(paid));

  return (
    <form
      onSubmit={(event) =>
        submit(event, (form) => saveMember(member?.id ?? null, form))
      }
      className="space-y-5"
    >
      <Field label="Full name">
        <input name="full_name" className="field" required maxLength={100} autoComplete="off" defaultValue={member?.full_name} />
      </Field>
      <Field label="Phone">
        <input name="phone" type="tel" className="field" required maxLength={20} autoComplete="off" defaultValue={member?.phone} />
      </Field>
      <Field label={member?.photo_path ? "Change photo (optional)" : "Photo (optional)"}>
        <input name="photo" type="file" accept="image/*" className="field py-3 text-base" />
      </Field>
      <Field label="Join date">
        <input name="join_date" type="date" className="field" required defaultValue={member?.join_date ?? today} />
      </Field>
      <Field label="Plan">
        <select
          name="plan"
          className="field"
          value={plan}
          onChange={(event) => {
            const next = event.target.value as Plan;
            setPlan(next);
            setEnd(planEndDate(start, next));
          }}
        >
          {Object.entries(PLANS).map(([key, { label }]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Plan start date">
        <input
          name="plan_start"
          type="date"
          className="field"
          required
          value={start}
          onChange={(event) => {
            setStart(event.target.value);
            setEnd(planEndDate(event.target.value, plan));
          }}
        />
      </Field>
      <Field label="Plan end date">
        <input
          name="plan_end"
          type="date"
          className="field"
          required
          min={start}
          value={end}
          onChange={(event) => setEnd(event.target.value)}
        />
      </Field>
      <Field label="Fees (₹)">
        <input
          name="fee_amount"
          inputMode="numeric"
          className="field"
          required
          maxLength={7}
          autoComplete="off"
          value={fee}
          onChange={(event) => setFee(event.target.value.replace(/\D/g, ""))}
        />
      </Field>
      {!member && (
      <Field label="Amount paid now (₹)">
        <input
          name="paid"
          inputMode="numeric"
          className="field"
          maxLength={7}
          autoComplete="off"
          placeholder="0"
          value={paid}
          onChange={(event) => setPaid(event.target.value.replace(/\D/g, ""))}
        />
      </Field>
      )}
      {Number(paid) > 0 && (
        <fieldset>
          <legend className="mb-1 font-medium">Paid by</legend>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["cash", "Cash"],
              ["upi", "UPI"],
            ].map(([value, label]) => (
              <label key={value} className="field flex items-center gap-3">
                <input
                  type="radio"
                  name="method"
                  value={value}
                  required
                  className="size-6 accent-accent"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {fee !== "" && due >= 0 && (
        <p className="text-xl font-semibold">Dues: {showRupees(due)}</p>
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
