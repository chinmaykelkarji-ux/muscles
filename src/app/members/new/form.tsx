"use client";

import { useState, useTransition } from "react";
import { PLANS, planEndDate, showRupees, type Plan } from "@/lib/members";
import { addMember } from "./actions";

// Phone photos are several MB. Shrink to about 50 KB before sending.
async function shrinkPhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // see-through pictures get a white background
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("no photo"))),
      "image/jpeg",
      0.8,
    ),
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block font-medium">{label}</span>
      {children}
    </label>
  );
}

export function AddMemberForm({ today }: { today: string }) {
  const [plan, setPlan] = useState<Plan>("monthly");
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(planEndDate(today, "monthly"));
  const [fee, setFee] = useState("");
  const [paid, setPaid] = useState("");
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();

  const due = Number(fee) - Number(paid);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    startSaving(async () => {
      const photo = form.get("photo");
      form.delete("photo");
      if (photo instanceof File && photo.size > 0) {
        try {
          form.set("photo", await shrinkPhoto(photo), "photo.jpg");
        } catch {
          setError("This photo cannot be used. Choose another one.");
          return;
        }
      }
      try {
        const message = await addMember(form);
        if (message) setError(message);
      } catch (problem) {
        // Next.js uses a special error to move to the next page
        if (String((problem as { digest?: string })?.digest).startsWith("NEXT_"))
          throw problem;
        setError("Could not save. Check your internet and try again.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Field label="Full name">
        <input name="full_name" className="field" required maxLength={100} autoComplete="off" />
      </Field>
      <Field label="Phone">
        <input name="phone" type="tel" className="field" required maxLength={20} autoComplete="off" />
      </Field>
      <Field label="Photo (optional)">
        <input name="photo" type="file" accept="image/*" className="field py-3 text-base" />
      </Field>
      <Field label="Join date">
        <input name="join_date" type="date" className="field" required defaultValue={today} />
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
        <textarea name="notes" rows={3} maxLength={1000} className="field py-3" />
      </Field>
      {error && (
        <p role="alert" className="font-semibold text-red-700">
          {error}
        </p>
      )}
      <button className="button" disabled={saving}>
        {saving ? "Saving..." : "Save member"}
      </button>
    </form>
  );
}
