import "server-only";
import type { UploadedFile } from "@/lib/data";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

// Firmas reales de archivo: no nos fiamos solo del mime que declara el navegador.
function matchesSignature(mime: string, b: Uint8Array) {
  const at = (s: string, o = 0) => [...s].every((c, i) => b[o + i] === c.charCodeAt(0));
  switch (mime) {
    case "application/pdf": return at("%PDF");
    case "image/png": return b[0] === 0x89 && at("PNG", 1);
    case "image/jpeg": return b[0] === 0xff && b[1] === 0xd8;
    case "image/webp": return at("RIFF") && at("WEBP", 8);
    case "image/heic": return at("ftyp", 4);
    default: return false;
  }
}

/** Valida tipo, tamaño y firma del archivo subido por la paciente. */
export async function readUpload(file: File): Promise<{ ok: true; file: UploadedFile } | { ok: false; error: string }> {
  const ext = ALLOWED[file.type];
  if (!ext) return { ok: false, error: `“${file.name}”: solo se permiten PDF, JPG, PNG, WEBP o HEIC.` };
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: `“${file.name}” supera los 10 MB.` };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesSignature(file.type, bytes)) return { ok: false, error: `“${file.name}” no parece un archivo válido.` };
  return { ok: true, file: { name: file.name.slice(0, 255), mime: file.type, size: file.size, ext, bytes } };
}

export const realFiles = (fd: FormData, key: string) => fd.getAll(key).filter((f): f is File => f instanceof File && f.size > 0);
