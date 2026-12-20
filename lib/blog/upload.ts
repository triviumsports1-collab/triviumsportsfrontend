import { completeUploadAction, createUploadAction } from "@/lib/blog/actions";
import { offline, type Result } from "@/lib/blog/result";
import type { MediaItem } from "@/lib/blog/types";

export const PICTURE_TYPES = ["image/jpeg", "image/png"];
export const MAX_PICTURE_BYTES = 10 * 1024 * 1024;

/** What is wrong with a file, before anything is sent. The API checks the contents again. */
export function pictureProblem(file: { name: string; type: string; size: number }): string | null {
  if (!PICTURE_TYPES.includes(file.type)) {
    return `${file.name} is not a JPEG or PNG picture.`;
  }
  if (file.size > MAX_PICTURE_BYTES) {
    return `${file.name} is larger than 10 MB.`;
  }
  return file.size === 0 ? `${file.name} is empty.` : null;
}

/** The file goes straight from the browser to storage; the API then checks it and adds it to the library. */
export async function uploadPicture(file: File): Promise<Result<MediaItem>> {
  const problem = pictureProblem(file);
  if (problem) {
    return { ok: false, detail: problem };
  }
  try {
    const ticket = await createUploadAction({ contentType: file.type, byteSize: file.size, fileName: file.name.slice(-255) });
    if (!ticket.ok) {
      return ticket;
    }
    const sent = await fetch(ticket.data.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": ticket.data.contentType },
      body: file,
      credentials: "omit",
    });
    if (!sent.ok) {
      return { ok: false, detail: `${file.name} could not be uploaded. Try again.` };
    }
    return await completeUploadAction(ticket.data.mediaId, null);
  } catch {
    return offline();
  }
}
