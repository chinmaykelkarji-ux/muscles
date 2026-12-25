"use client";

import { ErrorText, useSave } from "@/app/form-parts";
import { setPaused } from "./actions";

export function PauseButton({ id, paused }: { id: string; paused: boolean }) {
  const { error, saving, save } = useSave();
  return (
    <>
      {paused && (
        <p>The paused days are added to the end date when you start again.</p>
      )}
      <button
        type="button"
        className="button-plain"
        disabled={saving}
        onClick={() => save(() => setPaused(id, !paused))}
      >
        {paused ? "Start again" : "Pause"}
      </button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}
