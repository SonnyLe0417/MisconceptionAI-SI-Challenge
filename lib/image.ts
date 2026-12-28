import { libraryCoverBytes, libraryCoverDimension } from "./library";

const allowedImageMime = /^image\/(png|webp|jpe?g|gif|avif|bmp|heic|heif)$/i;
const allowedImageExt = /\.(png|webp|jpe?g|gif|avif|bmp|heic|heif)$/i;

function isAllowedImageFile(file: File): boolean {
  if (file.size <= 0 || file.size > 10_485_760) return false;
  if (/^image\/svg/i.test(file.type)) return false;
  if (allowedImageMime.test(file.type)) return true;
  if (!file.type && allowedImageExt.test(file.name)) return true;
  return false;
}

export function dataUrlToBlob(url: string): Blob {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i.exec(url);
  if (!match || /^image\/svg/i.test(match[1])) {
    throw new Error("Invalid image source.");
  }
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: match[1].toLowerCase() });
}

type DecodedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
};

export async function decodeImage(blob: Blob): Promise<DecodedImage> {
  try {
    const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      close: () => bitmap.close(),
    };
  } catch {
    try {
      const bitmap = await createImageBitmap(blob);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch {
      const objectUrl = URL.createObjectURL(blob);
      return await new Promise<DecodedImage>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
            reject(new Error("Could not decode image. Try a JPG, PNG, or WebP photo."));
            return;
          }
          resolve({
            source: img,
            width: img.naturalWidth,
            height: img.naturalHeight,
            close: () => {},
          });
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Could not decode image. Try a JPG, PNG, or WebP photo."));
        };
        img.src = objectUrl;
      });
    }
  }
}

export async function prepareLibraryCover(source: string | File) {
  if (typeof source === "string" && !source.startsWith("data:image/"))
    throw new Error("Invalid image source.");
  if (typeof source !== "string" && !isAllowedImageFile(source))
    throw new Error("Choose a JPG, PNG, or WebP image up to 10 MB.");
  const decoded = await decodeImage(typeof source === "string" ? dataUrlToBlob(source) : source);
  try {
    const scale = Math.min(1, libraryCoverDimension / Math.max(decoded.width, decoded.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(decoded.width * scale));
    canvas.height = Math.max(1, Math.round(decoded.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not prepare the cover.");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
    const encode = (quality: number) => canvas.toDataURL("image/jpeg", quality).split(",", 2)[1];
    const cover = encode(0.78);
    return cover.length <= 4 * Math.ceil(libraryCoverBytes / 3) ? cover : encode(0.6);
  } finally {
    decoded.close();
  }
}

export async function prepare(file: File, rotate = false, maxDimension = 1500) {
  if (!isAllowedImageFile(file))
    throw Error("Choose a JPG, PNG, or WebP image up to 10 MB.");
  const decoded = await decodeImage(file);
  try {
    const c = document.createElement("canvas"),
      s = Math.min(1, maxDimension / Math.max(decoded.width, decoded.height));
    c.width = Math.max(1, Math.round((rotate ? decoded.height : decoded.width) * s));
    c.height = Math.max(1, Math.round((rotate ? decoded.width : decoded.height) * s));
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("Could not prepare image.");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    if (rotate) {
      ctx.translate(c.width, 0);
      ctx.rotate(Math.PI / 2);
    }
    if ("filter" in ctx) {
      try {
        ctx.filter = "contrast(115%)";
      } catch {
        // Older browsers may ignore canvas filters.
      }
    }
    ctx.drawImage(decoded.source, 0, 0, Math.max(1, Math.round(decoded.width * s)), Math.max(1, Math.round(decoded.height * s)));
    const url = c.toDataURL("image/jpeg", 0.86);
    return url.length <= 3_500_000 ? url : c.toDataURL("image/jpeg", 0.7);
  } finally {
    decoded.close();
  }
}
