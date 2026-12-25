"use client";

import { useRef } from "react";
import { ErrorText, Field, useSave } from "@/app/form-parts";
import { addGymPhoto } from "./actions";

export function AddPhoto() {
  const { error, saving, submit } = useSave();
  const form = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={form}
      className="space-y-3"
      onSubmit={(event) => submit(event, addGymPhoto, () => form.current?.reset())}
    >
      <Field label="Add a photo (up to 6)">
        <input name="photo" type="file" accept="image/*" required className="field py-3 text-base" />
      </Field>
      <ErrorText>{error}</ErrorText>
      <button className="button-plain" disabled={saving}>
        {saving ? "Saving..." : "Add photo"}
      </button>
    </form>
  );
}
