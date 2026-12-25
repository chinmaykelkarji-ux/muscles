"use client";

import { useState } from "react";
import type { Gym } from "@/lib/gym";
import { PLANS, type Plan } from "@/lib/members";
import { ErrorText, Field, useSave } from "@/app/form-parts";
import { saveGym } from "./actions";

export function GymForm({ gym }: { gym?: Gym }) {
  const { error, saving, submit } = useSave();
  const [saved, setSaved] = useState(false);

  return (
    <form
      className="space-y-5"
      onChange={() => setSaved(false)}
      onSubmit={(event) => submit(event, saveGym, () => setSaved(true))}
    >
      <Field label="Gym name">
        <input name="name" className="field" required maxLength={100} defaultValue={gym?.name} />
      </Field>
      <Field label="Address">
        <textarea name="address" rows={2} className="field py-3" required maxLength={300} defaultValue={gym?.address ?? ""} />
      </Field>
      <Field label="Gym phone">
        <input name="phone" type="tel" className="field" required maxLength={20} defaultValue={gym?.phone ?? ""} />
      </Field>
      <Field label="Opening hours">
        <textarea
          name="opening_hours"
          rows={2}
          className="field py-3"
          required
          maxLength={300}
          placeholder="Mon to Sat, 6 am to 10 pm"
          defaultValue={gym?.opening_hours ?? ""}
        />
      </Field>
      <Field label={gym?.logo_path ? "Change logo (optional)" : "Logo (optional)"}>
        <input name="photo" type="file" accept="image/*" className="field" />
      </Field>
      <fieldset className="space-y-3">
        <legend className="mb-1.5 text-base font-semibold">
          Plan prices in ₹ (shown on your public page)
        </legend>
        <div className="grid grid-cols-2 gap-3">
          {Object.entries(PLANS).map(([key, { label }]) => (
            <Field key={key} label={label}>
              <input
                name={`price_${key}`}
                inputMode="numeric"
                className="field"
                maxLength={7}
                autoComplete="off"
                defaultValue={gym?.[`price_${key as Plan}`] ?? ""}
              />
            </Field>
          ))}
        </div>
        <p className="text-base text-neutral-600">
          Leave a price empty if you do not offer that plan.
        </p>
      </fieldset>
      <ErrorText>{error}</ErrorText>
      {saved && <p role="status" className="rounded-xl bg-blue-50 px-4 py-3 font-semibold text-accent">Saved</p>}
      <button className="button" disabled={saving}>
        {saving ? "Saving..." : gym ? "Save" : "Create gym"}
      </button>
    </form>
  );
}
