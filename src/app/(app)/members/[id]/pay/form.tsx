"use client";

import { ErrorText, Field, useSave } from "@/app/form-parts";
import { takePayment } from "../../actions";
import { PaidBy } from "../../plan-fields";

export function PayForm({ id, due, today }: { id: string; due: number; today: string }) {
  const { error, saving, submit } = useSave();
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => submit(event, (form) => takePayment(id, form))}
    >
      <Field label="Amount (₹)">
        <input name="amount" inputMode="numeric" className="field" required maxLength={7} autoComplete="off" defaultValue={due} />
      </Field>
      <PaidBy />
      <Field label="Paid date">
        <input name="paid_on" type="date" className="field" required max={today} defaultValue={today} />
      </Field>
      <ErrorText>{error}</ErrorText>
      <button className="button" disabled={saving}>
        {saving ? "Saving..." : "Save payment"}
      </button>
    </form>
  );
}
