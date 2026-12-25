"use client";

import { useRef } from "react";
import { ErrorText, Field, useSave } from "@/app/form-parts";
import { addStaff } from "./actions";

export function AddStaff() {
  const { error, saving, submit } = useSave();
  const form = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={form}
      className="space-y-5"
      onSubmit={(event) => submit(event, addStaff, () => form.current?.reset())}
    >
      <Field label="Staff name">
        <input name="full_name" className="field" required maxLength={100} autoComplete="off" />
      </Field>
      <Field label="Staff phone">
        <input name="phone" type="tel" className="field" required maxLength={20} autoComplete="off" />
      </Field>
      <ErrorText>{error}</ErrorText>
      <button className="button" disabled={saving}>
        {saving ? "Saving..." : "Add staff"}
      </button>
    </form>
  );
}
