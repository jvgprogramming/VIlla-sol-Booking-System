import "server-only";
import sharp from "sharp";
import { receiptStorage } from "@/lib/supabase";
import { BookingError } from "@/validations/booking.schema";

const limit = 2 * 1024 * 1024;
const invalid = () => new BookingError("Choose a JPEG, PNG or WebP receipt up to 2 MiB.");

export async function receiptBytes(file: File) {
  if (!(file instanceof File) || !file.size || file.size > limit) throw invalid();
  try {
    const input = Buffer.from(await file.arrayBuffer());
    const jpeg = input.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
    const png = input.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
    const webp = input.toString("ascii", 0, 4) === "RIFF" && input.toString("ascii", 8, 12) === "WEBP";
    if (!jpeg && !png && !webp) throw invalid();
    const image = sharp(input, { limitInputPixels: 16000000, failOn: "warning" });
    const { format, pages } = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(format) || file.type !== "image/" + format || (pages ?? 1) > 1)
      throw invalid();
    const bytes = await image.autoOrient().resize(1200, 1200, { fit: "contain", background: "white" })
      .webp().toBuffer();
    if (bytes.length > limit) throw invalid();
    return bytes;
  } catch {
    throw invalid();
  }
}

export async function uploadReceipt(key: string, bytes: Buffer) {
  const { error } = await receiptStorage().upload(key, bytes, { contentType: "image/webp", cacheControl: "0" });
  if (error) throw new BookingError("Receipt upload failed. Please retry.");
}

export async function removeReceipts(keys: string[]) {
  if (!keys.length) return;
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = await receiptStorage().remove(keys).catch(() => null);
    if (result && !result.error) return;
  }
  throw new BookingError("Receipt cleanup failed. Please retry.");
}

export async function signedPreview(key: string) {
  const { data, error } = await receiptStorage().createSignedUrl(key, 60);
  if (error) throw new BookingError("Receipt temporarily unavailable.");
  return data.signedUrl;
}
