"use client";

import { ErrorText, useSave } from "@/app/form-parts";
import { joinGym } from "@/app/(app)/gym/actions";

export function JoinButton({ gymId, name }: { gymId: string; name: string }) {
  const { error, saving, save } = useSave();
  return (
    <div className="space-y-3">
      <button
        type="button"
        className="button"
        disabled={saving}
        onClick={() => save(() => joinGym(gymId))}
      >
        {saving ? "Please wait..." : `Join ${name}`}
      </button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
