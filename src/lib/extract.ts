// Gets plain text out of an uploaded report, entirely inside the browser.
// PDFs: read the text layer with pdf.js and rebuild the lines from the text positions.
// Photos and scanned PDFs: read the text with OCR (tesseract.js).

import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

type Progress = (msg: string) => void;

interface Item { str: string; x: number; y: number }

export async function pdfToText(file: File, onProgress: Progress): Promise<string> {
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    onProgress(`Reading page ${p} of ${doc.numPages}…`);
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const items: Item[] = (content.items as { str?: string; transform?: number[] }[])
      .filter((i) => i.str && i.str.trim() && i.transform)
      .map((i) => ({ str: i.str!, x: i.transform![4], y: i.transform![5] }));
    // group items that sit on the same printed line (y within 3 points), then sort left to right
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines: Item[][] = [];
    for (const it of items) {
      const line = lines.find((l) => Math.abs(l[0].y - it.y) < 3);
      if (line) line.push(it);
      else lines.push([it]);
    }
    pages.push(lines.map((l) => l.sort((a, b) => a.x - b.x).map((i) => i.str).join("  ")).join("\n"));
  }
  const text = pages.join("\n");
  // a scanned PDF has no text layer: fall back to OCR on each page image
  if (text.replace(/\s/g, "").length < 40) return scannedPdfToText(doc, onProgress);
  return text;
}

async function scannedPdfToText(doc: pdfjs.PDFDocumentProxy, onProgress: Progress): Promise<string> {
  const out: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
    const blob: Blob = await new Promise((res) => canvas.toBlob((b) => res(b!), "image/png"));
    out.push(await imageToText(blob, onProgress, `page ${p} of ${doc.numPages}`));
  }
  return out.join("\n");
}

export async function imageToText(img: Blob, onProgress: Progress, label = "the image"): Promise<string> {
  onProgress(`Reading ${label} (this takes a few seconds)…`);
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress(`Reading ${label}: ${Math.round(m.progress * 100)}%`);
    },
  });
  try {
    const { data } = await worker.recognize(img);
    return data.text;
  } finally {
    await worker.terminate();
  }
}

export async function fileToText(file: File, onProgress: Progress): Promise<string> {
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) return pdfToText(file, onProgress);
  if (file.type.startsWith("image/")) return imageToText(file, onProgress);
  if (file.type.startsWith("text/") || /\.(txt|csv)$/i.test(file.name)) return file.text();
  throw new Error("Please upload a PDF, a photo (JPG/PNG) or a text file.");
}
