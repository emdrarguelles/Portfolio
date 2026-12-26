import sizes from "./photo-sizes.json";

// The site is plain files, so nothing can resize a photo when somebody asks for it. The sizes are made ahead of
// time (npm run photos), and this gives next/image the smallest one that is wide enough.
export default function imageLoader({ src, width }: { src: string; width: number }): string {
  const made = (sizes as Record<string, number[]>)[src];
  if (!made) throw new Error(`Add ${src} to lib/photo-sizes.json, then run "npm run photos"`);

  const best = made.find((size) => size >= width) ?? made[made.length - 1];
  const name = src.replace(/^\//, "").replace(/\.\w+$/, "");
  return `/photos/${name}-${best}.webp`;
}
