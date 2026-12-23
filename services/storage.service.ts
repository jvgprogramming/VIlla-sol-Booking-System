import "server-only";
import sharp from "sharp";
import { receiptStorage } from "@/lib/supabase";
import { BookingError } from "@/validations/booking.schema";

const limit = 2 * 1024 * 1024;
const invalid = () => new BookingError("Choose a fictional JPEG, PNG or WebP receipt up to 2 MiB.");

export function sampleReceipt() {
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="480">
    <rect width="720" height="480" fill="#f8f6f1"/>
    <g fill="#285c4d" font-family="sans-serif" text-anchor="middle">
      <text x="360" y="100" font-size="36">Sample deposit receipt</text>
      <text x="360" y="285" font-size="150" font-weight="bold">DEMO</text>
      <text x="360" y="390" font-size="28">Fictional only · No payment made</text>
    </g></svg>`)).webp().toBuffer();
}

export async function receiptBytes(file: File | "sample") {
  if (file === "sample") return sampleReceipt();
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
    const watermark = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="140" height="48">
      <rect width="140" height="48" fill="#285c4d"/>
      <text x="18" y="35" font-size="32" font-family="sans-serif" fill="white">DEMO</text></svg>`);
    const bytes = await image.autoOrient().resize(1200, 1200, { fit: "contain", background: "white" })
      .composite([{ input: watermark, gravity: "southeast" }]).webp().toBuffer();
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
