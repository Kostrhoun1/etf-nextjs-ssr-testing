/* Malá část údajů videa pro klientskou fasádu (src/components/VideoFasada.tsx) – bez obsahu stránek videí
   (kapitoly, zdroje), ať se nedostane do JavaScriptu prohlížeče. Celé údaje: src/lib/videa.ts. */

export type VideoZaklad = {
  /** YouTube ID videa. */
  id: string;
  /** Název videa (jako na YouTube). */
  nazev: string;
  /** Lokální náhled 1280×720 v /public (žádný požadavek na ytimg.com). */
  nahled: string;
  /** Délka pro čtenáře, např. „7:00“. */
  delkaText: string;
};

export const embedUrl = (id: string) => `https://www.youtube-nocookie.com/embed/${id}`;
