import { randomUUID } from "node:crypto";
import type { createSupabase } from "./supabase";

type Supabase = Awaited<ReturnType<typeof createSupabase>>;
type Bucket = "member-photos" | "gym-logos";

// Saves the picture from a form. Returns where it was stored,
// null if no picture was chosen, or "failed".
export async function savePicture(
  supabase: Supabase,
  bucket: Bucket,
  gymId: string,
  file: FormDataEntryValue | null,
): Promise<{ path: string | null; failed: boolean }> {
  if (!(file instanceof File) || file.size === 0) {
    return { path: null, failed: false };
  }
  const path = `${gymId}/${randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { contentType: "image/jpeg" });
  return error ? { path: null, failed: true } : { path, failed: false };
}

export async function removePicture(
  supabase: Supabase,
  bucket: Bucket,
  path: string | null,
) {
  if (path) await supabase.storage.from(bucket).remove([path]);
}

// Member photos are private, so each needs a temporary link (1 hour).
export async function photoLinks(
  supabase: Supabase,
  photoPaths: (string | null)[],
) {
  const links = new Map<string, string>();
  const paths = photoPaths.filter((path) => path !== null);
  if (paths.length > 0) {
    const { data } = await supabase.storage
      .from("member-photos")
      .createSignedUrls(paths, 60 * 60);
    data?.forEach((p) => p.path && p.signedUrl && links.set(p.path, p.signedUrl));
  }
  return links;
}
