"use server";

import { isId } from "@/lib/members";
import { photoLinks } from "@/lib/storage";
import { createSupabase } from "@/lib/supabase";

export type ScanResult = {
  result: "ok" | "already" | "expired" | "paused" | "unknown" | "failed";
  name?: string;
  photo?: string;
  plan_end?: string;
  due?: number;
  shared?: boolean;
  at?: string;
};

export async function markEntry(
  token: string,
  device: string,
  reason: string,
): Promise<ScanResult> {
  if (!isId(token)) return { result: "unknown" };
  const supabase = await createSupabase();
  const { data, error } = await supabase.rpc("mark_entry", {
    p_token: token,
    p_device: device,
    p_reason: String(reason).slice(0, 200),
  });
  if (error) {
    console.error("mark_entry failed:", error.code, error.message);
    return { result: "failed" };
  }
  const { photo_path, ...answer } = data;
  const photo = photo_path
    ? (await photoLinks(supabase, [photo_path])).get(photo_path)
    : undefined;
  return { ...answer, photo };
}
