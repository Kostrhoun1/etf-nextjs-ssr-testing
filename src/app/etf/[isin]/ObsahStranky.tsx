/* Obsah detailu fondu na telefonu (26. 12. 2026): stránka má přes 7 obrazovek a ke složení se dostala třetina lidí,
   k burzám čtvrtina. Lišta drží pod hlavičkou, na počítači není (md:hidden) – tam je stránka poloviční a sekce vidět.
   Bez JavaScriptu: obyčejné odkazy na #sekce, takže nic nepřidává k vykreslení. Klik měří Mereni.tsx (sekce „obsah“). */
export default function ObsahStranky({ polozky }: { polozky: { id: string; text: string }[] }) {
  if (polozky.length < 3) return null;
  return (
    <nav aria-label="Obsah stránky" data-sekce="obsah" className="sticky top-14 z-20 -mx-4 mb-6 border-b border-slate-200 bg-white md:hidden">
      <ul className="flex overflow-x-auto px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {polozky.map((p) => (
          <li key={p.id} className="grow">
            <a href={`#${p.id}`} className="flex h-11 items-center justify-center whitespace-nowrap px-2 text-[13px] font-medium text-slate-700 active:text-teal-700">{p.text}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
