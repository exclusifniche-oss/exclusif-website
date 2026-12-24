import { describe, expect, it } from "vitest";
import { fileSizeText, fitWithin, prepareProof, PROOF_MAX_BYTES, proofFileName, ProofFileProblem, proofKind } from "./proof-file";

describe("proofKind", () => {
  it("knows a PDF and a photo, by type or (with none) by name", () => {
    expect(proofKind({ type: "application/pdf", name: "statement.pdf" })).toBe("pdf");
    expect(proofKind({ type: "", name: "STATEMENT.PDF" })).toBe("pdf");
    expect(proofKind({ type: "image/heic", name: "IMG_1.HEIC" })).toBe("image");
    expect(proofKind({ type: "", name: "photo.jpeg" })).toBe("image");
    expect(proofKind({ type: "text/plain", name: "note.txt" })).toBe("unsupported");
  });
});

describe("fitWithin", () => {
  it("keeps a photo that already fits", () => {
    expect(fitWithin(1200, 1600)).toEqual({ width: 1200, height: 1600 });
  });

  it("shrinks the longer side to 2560 px, keeping the shape", () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 2560, height: 1920 });
    expect(fitWithin(3024, 4032)).toEqual({ width: 1920, height: 2560 });
  });
});

describe("proofFileName", () => {
  it("names the file after the photo, with its new type", () => {
    expect(proofFileName("IMG_2041.HEIC", "image/webp")).toBe("IMG_2041.webp");
    expect(proofFileName("receipt.png", "image/jpeg")).toBe("receipt.jpg");
    expect(proofFileName(".png", "image/jpeg")).toBe("receipt.jpg");
  });
});

describe("fileSizeText", () => {
  it("reads sizes the way people say them", () => {
    expect(fileSizeText(412 * 1024)).toBe("412 KB");
    expect(fileSizeText(1.8 * 1024 * 1024)).toBe("1.8 MB");
    expect(fileSizeText(10)).toBe("1 KB");
  });
});

describe("prepareProof", () => {
  it("sends a small PDF as it is", async () => {
    const pdf = new File([new Uint8Array(2048)], "statement.pdf", { type: "application/pdf" });
    const prepared = await prepareProof(pdf);
    expect(prepared.file).toBe(pdf);
  });

  it("refuses a PDF over 3.5 MB in plain words", async () => {
    const pdf = new File([new Uint8Array(PROOF_MAX_BYTES + 1)], "statement.pdf", { type: "application/pdf" });
    await expect(prepareProof(pdf)).rejects.toBeInstanceOf(ProofFileProblem);
    await expect(prepareProof(pdf)).rejects.toThrow(/under 3.5 MB/);
  });

  it("refuses a file that is neither a photo nor a PDF", async () => {
    const text = new File(["hello"], "note.txt", { type: "text/plain" });
    await expect(prepareProof(text)).rejects.toThrow(/photo \(JPG, PNG or WebP\) or a PDF/);
  });
});
