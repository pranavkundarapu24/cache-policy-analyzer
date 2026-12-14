import React, { useState } from 'react';

/**
 * Renders a video thumbnail image with an automatic styled fallback card if loading fails.
 */
export default function ThumbnailImage({ video, className = '' }) {
  const [failed, setFailed] = useState(false);

  if (!video || failed || !video.image) {
    const bg = video?.secondaryColor || '#0f172a';
    const accent = video?.accentColor || '#2563eb';
    return (
      <div
        className={`thumb-fallback ${className}`}
        style={{
          background: `linear-gradient(135deg, ${bg} 0%, #111827 65%, ${accent} 100%)`,
        }}
      >
        <span className="thumb-fallback-cat">{video?.category || 'Video'}</span>
        <strong className="thumb-fallback-title">{video?.title || video?.id || 'Thumbnail'}</strong>
        <span className="thumb-fallback-id">{video?.id}</span>
      </div>
    );
  }

  return (
    <img
      src={video.image}
      alt={video.title}
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
