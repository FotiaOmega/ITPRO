import { describe, it, expect } from "vitest";
import { lireCorps } from "../../worker/corps.js";

function requete(texte, { contentLength, body } = {}) {
  const encoded = new TextEncoder().encode(texte);
  const headers = new Headers();
  if (contentLength !== undefined) headers.set("content-length", String(contentLength));
  const readable = body === null
    ? null
    : new ReadableStream({
        start(c) {
          if (encoded.length > 0) c.enqueue(encoded);
          c.close();
        }
      });
  return new Request("https://example.com", {
    method: "POST",
    body: readable,
    headers,
    duplex: "half"
  });
}

function requeteChunked(morceaux) {
  const headers = new Headers();
  const readable = new ReadableStream({
    start(c) {
      for (const m of morceaux) c.enqueue(new TextEncoder().encode(m));
      c.close();
    }
  });
  return new Request("https://example.com", {
    method: "POST",
    body: readable,
    headers,
    duplex: "half"
  });
}

function requeteInfinie(tailleMorceau) {
  let annule = false;
  const readable = new ReadableStream({
    pull(c) {
      if (annule) return;
      c.enqueue(new Uint8Array(tailleMorceau).fill(65));
    },
    cancel() { annule = true; }
  });
  return { request: new Request("https://example.com", {
    method: "POST",
    body: readable,
    headers: new Headers(),
    duplex: "half"
  }), cancelled: () => annule };
}

describe("lireCorps", () => {
  it("lit un corps de taille exacte à la limite", async () => {
    const texte = "a".repeat(20_000);
    const resultat = await lireCorps(requete(texte), 20_000);
    expect(resultat).toBe(texte);
  });

  it("refuse un corps dépassant la limite (Content-Length)", async () => {
    const resultat = await lireCorps(requete("x", { contentLength: 20_001 }), 20_000);
    expect(resultat).toBeNull();
  });

  it("refuse un flux dépassant la limite sans Content-Length", async () => {
    const texte = "a".repeat(20_001);
    const resultat = await lireCorps(requeteChunked([texte]), 20_000);
    expect(resultat).toBeNull();
  });

  it("refuse un flux infini et annule le lecteur", async () => {
    const { request, cancelled } = requeteInfinie(4096);
    const resultat = await lireCorps(request, 20_000);
    expect(resultat).toBeNull();
    expect(cancelled()).toBe(true);
  });

  it("retourne une chaîne vide pour un corps vide", async () => {
    const resultat = await lireCorps(requete(""), 100);
    expect(resultat).toBe("");
  });

  it("retourne null sans corps (body null)", async () => {
    const r = new Request("https://example.com", { method: "GET" });
    const resultat = await lireCorps(r, 100);
    expect(resultat).toBeNull();
  });

  it("lit correctement un corps en plusieurs morceaux", async () => {
    const r = requeteChunked(["abc", "def", "ghi"]);
    const resultat = await lireCorps(r, 100);
    expect(resultat).toBe("abcdefghi");
  });
});
