import { Disc3, Music2, Radio } from 'lucide-react';
import { useState } from 'react';

interface ArtworkImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackKind?: 'track' | 'album' | 'radio';
  isPlaying?: boolean;
}

export function ArtworkImage({
  src,
  alt,
  className = '',
  fallbackKind = 'track',
  isPlaying = false,
}: ArtworkImageProps) {
  const [failed, setFailed] = useState(false);

  const Icon = fallbackKind === 'radio' ? Radio : fallbackKind === 'album' ? Disc3 : Music2;

  return (
    <div
      className={`relative overflow-hidden bg-zinc-900 flex items-center justify-center shrink-0 ${className}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-zinc-800 via-zinc-900 to-black text-zinc-500">
          <Icon className="w-1/3 h-1/3 min-w-[18px] min-h-[18px]" strokeWidth={1.6} />
        </div>
      )}

      {isPlaying && (
        <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
          <div className="flex items-end gap-[3px] h-4">
            <span className="w-[3px] rounded-full bg-white zyro-eq-bar-1" />
            <span className="w-[3px] rounded-full bg-white zyro-eq-bar-2" />
            <span className="w-[3px] rounded-full bg-white zyro-eq-bar-3" />
          </div>
        </div>
      )}
    </div>
  );
}
