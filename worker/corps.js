/**
 * Lecture du corps d'une requête en flux avec limite stricte.
 * Arrête la lecture et annule le flux dès que la taille dépasse `max` octets.
 * Renvoie la chaîne décodée (UTF-8) ou `null` si le corps dépasse, est absent ou illisible.
 */
export async function lireCorps(requete, max) {
  const flux = requete.body?.getReader();
  if (!flux || Number(requete.headers.get("content-length")) > max) return null;
  const octets = new Uint8Array(max);
  let n = 0;
  for (;;) {
    const { value, done } = await flux.read();
    if (done) return new TextDecoder().decode(octets.subarray(0, n));
    if (value.length > max - n) { void flux.cancel().catch(() => {}); return null; }
    octets.set(value, n);
    n += value.length;
  }
}
