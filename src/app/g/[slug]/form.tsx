"use client";

import { useState } from "react";
import { ErrorText, Field, useSave } from "@/app/form-parts";
import { PLANS, type Plan } from "@/lib/members";
import { requestJoin } from "./actions";

export function JoinForm({ slug, plans }: { slug: string; plans: Plan[] }) {
  const { error, saving, submit } = useSave();
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <p role="status" className="text-xl font-semibold">
        Thank you. The gym will contact you.
      </p>
    );
  }
  return (
    <form
      className="space-y-5"
      onSubmit={(event) =>
        submit(event, (form) => requestJoin(slug, form), () => setSent(true))
      }
    >
      <Field label="Full name">
        <input name="full_name" className="field" required maxLength={100} autoComplete="name" />
      </Field>
      <Field label="Phone">
        <input name="phone" type="tel" className="field" required maxLength={20} autoComplete="tel" />
      </Field>
      <Field label="Plan">
        <select name="plan" className="field">
          {plans.map((plan) => (
            <option key={plan} value={plan}>
              {PLANS[plan].label}
            </option>
          ))}
        </select>
      </Field>
      <ErrorText>{error}</ErrorText>
      <button className="button" disabled={saving}>
        {saving ? "Sending..." : "Join now"}
      </button>
    </form>
  );
}
