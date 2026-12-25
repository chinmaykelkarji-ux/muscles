"use client";

import { useState, useTransition } from "react";

export const NO_INTERNET = "Could not save. Check your internet and try again.";

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-base font-semibold">{label}</span>
      {children}
    </label>
  );
}

export function ErrorText({ children }: { children: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-700">
      {children}
    </p>
  );
}

// Phone photos are several MB. Shrink to about 50 KB before sending.
async function shrinkPhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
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

// Runs a server action that returns an error message, or "" when all is well.
export function useSave() {
  const [error, setError] = useState("");
  const [saving, start] = useTransition();

  function save(action: () => Promise<string>, onDone?: () => void) {
    setError("");
    start(async () => {
      try {
        const message = await action();
        if (message) setError(message);
        else onDone?.();
      } catch (problem) {
        // Next.js uses a special error to move to the next page
        if (String((problem as { digest?: string })?.digest).startsWith("NEXT_"))
          throw problem;
        setError(NO_INTERNET);
      }
    });
  }

  // Sends a form. Typed text stays in place if something is wrong.
  function submit(
    event: React.FormEvent<HTMLFormElement>,
    action: (form: FormData) => Promise<string>,
    onDone?: () => void,
  ) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(async () => {
      const photo = form.get("photo");
      form.delete("photo");
      if (photo instanceof File && photo.size > 0) {
        try {
          form.set("photo", await shrinkPhoto(photo), "photo.jpg");
        } catch {
          return "This photo cannot be used. Choose another one.";
        }
      }
      return action(form);
    }, onDone);
  }

  return { error, saving, save, submit };
}

// A button for things that cannot be undone: asks once before doing it.
export function ConfirmButton({
  label,
  question,
  confirmLabel,
  action,
}: {
  label: string;
  question: string;
  confirmLabel: string;
  action: () => Promise<string>;
}) {
  const [asking, setAsking] = useState(false);
  const { error, saving, save } = useSave();

  if (!asking) {
    return (
      <button type="button" className="button-danger" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className="col-span-full w-full space-y-3 rounded-xl border border-red-300 p-4">
      <p>{question}</p>
      <ErrorText>{error}</ErrorText>
      <button
        type="button"
        className="button-danger"
        disabled={saving}
        onClick={() => save(action, () => setAsking(false))}
      >
        {saving ? "Please wait..." : confirmLabel}
      </button>
      <button
        type="button"
        className="button-plain"
        disabled={saving}
        onClick={() => setAsking(false)}
      >
        Cancel
      </button>
    </div>
  );
}
