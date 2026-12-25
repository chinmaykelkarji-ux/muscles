"use client";

import { ErrorText, useSave } from "../form-parts";
import { setPaused } from "./actions";

export function PauseButton({ id, paused }: { id: string; paused: boolean }) {
  const { error, saving, save } = useSave();
  return (
    <>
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
