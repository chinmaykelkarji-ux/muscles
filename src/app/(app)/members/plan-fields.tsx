"use client";

import { useState } from "react";
import { Field } from "@/app/form-parts";
import { PLANS, planEndDate, showRupees, type Plan } from "@/lib/members";

export function PaidBy() {
  return (
    <fieldset>
      <legend className="mb-1.5 text-base font-semibold">Paid by</legend>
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
  );
}

// Plan, dates, fees and dues. Used when adding, editing and renewing.
export function PlanFields({
  first,
  oldDues = 0,
  alreadyPaid,
}: {
  first: { plan: Plan; start: string; end?: string; fee?: number };
  oldDues?: number;
  // given when editing: the money already received, so it is not asked again
  alreadyPaid?: number;
}) {
  const [plan, setPlan] = useState(first.plan);
  const [start, setStart] = useState(first.start);
  const [end, setEnd] = useState(first.end ?? planEndDate(first.start, first.plan));
  const [fee, setFee] = useState(first.fee === undefined ? "" : String(first.fee));
  const [paid, setPaid] = useState("");

  const due = Number(fee) + oldDues - (alreadyPaid ?? Number(paid));

  return (
    <>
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
      {oldDues > 0 && <p>Old dues: {showRupees(oldDues)}</p>}
      {alreadyPaid === undefined && (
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
      {Number(paid) > 0 && <PaidBy />}
      {fee !== "" && due >= 0 && (
        <p className="flex justify-between rounded-xl bg-neutral-100 px-4 py-3 text-xl font-bold">
          <span>Dues</span> <span className="tabular-nums">{showRupees(due)}</span>
        </p>
      )}
    </>
  );
}
