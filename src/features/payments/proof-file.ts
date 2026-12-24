/**
 * A payment proof, ready to send: a photo is re-drawn in the browser — at
 * most 2560 px on its longer side, WebP (JPEG where the browser cannot write
 * WebP), its location and camera data left behind — and kept under 3.5 MB,
 * because the site's front door refuses bodies from about 4.5 MB. A PDF goes
 * as it is, if it is small enough. The server takes JPG, PNG, WebP or PDF up
 * to 5 MB.
 */

export const PROOF_MAX_BYTES = 3.5 * 1024 * 1024;
export const PROOF_MAX_SIDE = 2560;
/** The file picker: any photo (a phone may offer its camera) or a PDF. */
export const PROOF_ACCEPT = "image/*,application/pdf";

/** What the server accepts as it is, should the browser fail to re-draw a photo. */
const SENDABLE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export class ProofFileProblem extends Error {}

export type ProofKind = "pdf" | "image" | "unsupported";

export const proofKind = (file: { type: string; name: string }): ProofKind => {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  if (type === "application/pdf" || (!type && name.endsWith(".pdf"))) return "pdf";
  if (type.startsWith("image/") || (!type && /\.(jpe?g|png|webp|heic|heif)$/.test(name))) return "image";
  return "unsupported";
};

/** The size a photo is drawn at: its own, or shrunk to fit `max` on the longer side. */
export const fitWithin = (width: number, height: number, max = PROOF_MAX_SIDE): { width: number; height: number } => {
  const scale = Math.min(1, max / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
};

/** "IMG_2041.HEIC" re-drawn as WebP → "IMG_2041.webp". */
export const proofFileName = (name: string, type: string): string => {
  const base = name.replace(/\.[^./\\]+$/, "").trim() || "receipt";
  return `${base}.${type === "image/webp" ? "webp" : type === "image/png" ? "png" : "jpg"}`;
};

/** "412 KB", "1.8 MB". */
export const fileSizeText = (bytes: number): string =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const UNSUPPORTED = "Send a photo (JPG, PNG or WebP) or a PDF of the receipt.";

export type PreparedProof = { file: File; originalBytes: number };

type Drawable = { source: CanvasImageSource; width: number; height: number; release: () => void };

const loadImage = async (file: File): Promise<Drawable> => {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      // Some browsers decode a format only through <img>; try that next.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
};

const canvasBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

const QUALITIES = [0.86, 0.76, 0.66];

const redraw = async (file: File): Promise<File> => {
  const image = await loadImage(file);
  try {
    let { width, height } = fitWithin(image.width, image.height);
    const canvas = document.createElement("canvas");
    // A browser that cannot write WebP hands back a PNG instead: use JPEG there.
    let type = "image/webp";
    for (let round = 0; round < 4; round += 1) {
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No canvas");
      // A transparent screenshot would turn black as a JPEG.
      context.fillStyle = "white";
      context.fillRect(0, 0, width, height);
      context.drawImage(image.source, 0, 0, width, height);
      for (const quality of QUALITIES) {
        let blob = await canvasBlob(canvas, type, quality);
        if (blob && blob.type !== type) {
          type = "image/jpeg";
          blob = await canvasBlob(canvas, type, quality);
        }
        if (blob && blob.size > 0 && blob.size <= PROOF_MAX_BYTES) {
          return new File([blob], proofFileName(file.name, blob.type || type), { type: blob.type || type });
        }
      }
      width = Math.max(1, Math.round(width * 0.75));
      height = Math.max(1, Math.round(height * 0.75));
    }
    throw new Error("Still too large");
  } finally {
    image.release();
  }
};

/** The file to send, or a ProofFileProblem saying in plain words why not. */
export const prepareProof = async (file: File): Promise<PreparedProof> => {
  const kind = proofKind(file);
  if (kind === "unsupported") throw new ProofFileProblem(UNSUPPORTED);
  if (kind === "pdf") {
    if (file.size > PROOF_MAX_BYTES) {
      throw new ProofFileProblem("That PDF is too large to send — choose one under 3.5 MB, or a photo of the receipt.");
    }
    return { file, originalBytes: file.size };
  }
  try {
    return { file: await redraw(file), originalBytes: file.size };
  } catch {
    // This browser could not re-draw it: send it as it is, if the server takes it.
    if (SENDABLE_IMAGE_TYPES.includes(file.type.toLowerCase()) && file.size <= PROOF_MAX_BYTES) {
      return { file, originalBytes: file.size };
    }
    throw new ProofFileProblem("We could not read that photo. Send a JPG, PNG or WebP, or a PDF of the receipt.");
  }
};
