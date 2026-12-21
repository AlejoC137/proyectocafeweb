import React, { useState, useEffect } from 'react';
import { Music } from 'lucide-react';

/**
 * Cover image with graceful 404/error fallback to a clean placeholder.
 * Resets error state automatically when `src` changes.
 */
export default function CoverArt({
  src,
  alt = '',
  className = 'w-full h-full object-cover',
  iconClassName = 'w-4 h-4 text-[#5c5a53]',
  fallback = null,
  loading = 'lazy',
}) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return fallback || <Music className={iconClassName} />;
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
