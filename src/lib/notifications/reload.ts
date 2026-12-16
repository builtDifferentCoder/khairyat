const key = "khairyat:chunk-reload";

export function recoverChunk(reason: unknown) {
  const message = reason instanceof Error ? reason.name + " " + reason.message : String(reason);
  if (!/ChunkLoadError|Loading (?:CSS )?chunk .+ failed|failed to (?:load|fetch) dynamically imported module|importing a module script failed|error loading dynamically imported module|failed to load chunk/i.test(message)) return;
  try {
    const last = Number(sessionStorage.getItem(key));
    if (Date.now() - last < 300_000) return;
    sessionStorage.setItem(key, String(Date.now()));
  } catch {
    // Without a durable guard a broken chunk could cause a reload loop.
    return;
  }
  location.reload();
}
