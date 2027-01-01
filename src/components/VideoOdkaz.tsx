import Link from '@/components/Odkaz';
import { cestaVidea, type Video } from '@/lib/videa';

/** Odkaz z tematické stránky na stránku videa (kapitoly, přepis). Server – žádný JavaScript navíc. */
export default function VideoOdkaz({ video }: { video: Video }) {
  return (
    <p className="mt-2 text-sm">
      <Link href={cestaVidea(video)} className="font-medium text-teal-700 hover:underline">Kapitoly a celý přepis videa →</Link>
    </p>
  );
}
