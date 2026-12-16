/* Photo Resizing (from Quivogue js/admin.js) */

/**
 * Resized in the browser before upload, to the same ladder the storefront's
 * photos use, as WebP (JPEG in Safari). Without this, a 6 MB phone photo would be served to every
 * shopper and undo the page-weight work. qvfits-api stores the results in
 * DigitalOcean Spaces.
 */
export const PHOTO_LADDER = [1200, 800, 400];

// Safari can't encode WebP from a canvas: it quietly hands back a PNG, which
// at 2000px is often over 5 MB. Anything but WebP is encoded again as JPEG.
const encode = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

// iPhone photos are HEIC/HEIF. Safari opens them; Chrome and Firefox don't, so there the
// file is turned into a JPEG in the browser first. Chrome often gives these files no type,
// hence the name check too.
const isHeif = (file) => /^image\/hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(file.name ?? "");

/** An image element for a blob, once it has loaded. */
function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file is not an image this browser can open"));
    };
    img.src = url;
  });
}

// One conversion per file, however many widths are made from it (resizeLadder).
const converted = new WeakMap();

/**
 * The photo as this browser can draw it. A HEIC/HEIF the browser can't open is
 * converted to JPEG; the converter (about 2.5 MB) is only fetched when one turns up.
 */
async function readable(file) {
  try {
    return await loadImage(file);
  } catch (err) {
    if (!isHeif(file)) throw err;
    if (!converted.has(file)) {
      converted.set(
        file,
        import("heic-to")
          .then(({ heicTo }) => heicTo({ blob: file, type: "image/jpeg", quality: 0.92 }))
          .catch(() => {
            converted.delete(file);
            throw new Error("That iPhone photo (HEIC) couldn't be converted. Try saving it as a JPEG and uploading that.");
          }),
      );
    }
    return loadImage(await converted.get(file));
  }
}

/**
 * Shrunk to `maxWidth`, as WebP where the browser can make it and JPEG where it can't (Safari). HEIC/HEIF is accepted too.
 * `quality` (0 to 1) is for WebP; a full-screen hero passes more than the default.
 */
export async function resizePhoto(file, maxWidth, quality = 0.82) {
  const img = await readable(file);
  const scale = Math.min(1, maxWidth / img.naturalWidth);
  const width = Math.round(img.naturalWidth * scale);
  const height = Math.round(img.naturalHeight * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").drawImage(img, 0, 0, width, height);
  const webp = await encode(canvas, "image/webp", quality);
  const { blob, ext } = webp?.type === "image/webp" ? { blob: webp, ext: "webp" } : { blob: await encode(canvas, "image/jpeg", Math.min(0.95, quality + 0.03)), ext: "jpg" };
  if (!blob) throw new Error("Could not read that image");
  return { blob, width, height, ext };
}

/** Every rung of the ladder for one photo. */
export function resizeLadder(file) {
  return Promise.all(PHOTO_LADDER.map((w) => resizePhoto(file, w).then((out) => ({ ...out, ladder: w }))));
}
