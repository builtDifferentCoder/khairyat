/**
 * Loads Fraunces 600 for the generated images (Open Graph, favicon), the same way
 * next/font fetches Google Fonts at build time. Falls back to the default font
 * if the network is unavailable, so the build never fails because of it.
 */
export async function loadFraunces(text: string): Promise<ArrayBuffer | null> {
  "use cache";
  try {
    const url = `https://fonts.googleapis.com/css2?family=Fraunces:wght@600&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(url)).text();
    const src = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!src) return null;
    const res = await fetch(src);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}
