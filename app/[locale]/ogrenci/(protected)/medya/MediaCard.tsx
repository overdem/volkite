'use client';

import { useState } from 'react';

export type MediaItem = {
  id: string;
  type: string | null;
  preview_key: string | null;
  thumb_key: string | null;
  downloadable: boolean;
  created_at: string;
};

export default function MediaCard({ media }: { media: MediaItem }) {
  // Önizleme imzalı URL ile API üzerinden gelir (sahiplik kontrolü server tarafında).
  const previewUrl = media.preview_key ? `/api/student/preview/${media.id}` : null;
  const [imgError, setImgError] = useState(false);
  const showImg = previewUrl && !imgError;

  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden group">
      {/* Preview */}
      <div className="aspect-square bg-[#eef1f4] relative flex items-center justify-center select-none">
        {showImg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt="Medya önizleme"
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover pointer-events-none"
          />
        ) : (
          <span className="text-4xl">{media.type === 'video' ? '🎬' : '📷'}</span>
        )}

        {/* Kilit rozeti — non-downloadable */}
        {!media.downloadable && (
          <div className="absolute top-2 right-2 bg-[#062131]/85 text-white text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1">
            <span>🔒</span>
            <span>Kilitli</span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3">
        <p className="text-xs text-[#8497a1] mb-2">
          {new Date(media.created_at).toLocaleDateString('tr-TR')}
          {' · '}
          {media.type === 'video' ? 'Video' : 'Fotoğraf'}
        </p>

        {media.downloadable ? (
          <a
            href={`/api/student/download/${media.id}`}
            className="block w-full text-center text-xs font-semibold bg-[#14b8cf] text-[#062131] py-1.5 rounded-lg hover:bg-[#0fa3b8] transition-colors"
          >
            İndir ↓
          </a>
        ) : (
          <div className="w-full text-center text-xs text-[#8497a1] py-1.5 rounded-lg bg-[#eef1f4]">
            Kilitli — ödeme sonrası açılır
          </div>
        )}
      </div>
    </div>
  );
}
