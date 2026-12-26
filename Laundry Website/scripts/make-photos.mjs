// `npm run photos`: makes the smaller copies of each photo listed in lib/photo-sizes.json, into public/photos.
// Run it after adding or replacing a photo in public/. sharp comes with Next.js.
import { mkdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const site = path.join(import.meta.dirname, "..");
const sizes = JSON.parse(await readFile(path.join(site, "lib/photo-sizes.json"), "utf8"));
await mkdir(path.join(site, "public/photos"), { recursive: true });

for (const [photo, widths] of Object.entries(sizes)) {
  const { name } = path.parse(photo);
  for (const width of widths) {
    const file = path.join(site, "public/photos", `${name}-${width}.webp`);
    await sharp(path.join(site, "public", photo))
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile(file);
    console.log(path.basename(file), `${Math.round((await stat(file)).size / 1024)} KB`);
  }
}
