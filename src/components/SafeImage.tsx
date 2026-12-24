'use client';

import { useState } from 'react';
import Image from 'next/image';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
  fallback?: React.ReactNode;
}

export function SafeImage({ src, alt, className, priority = false, sizes = '100vw', fallback }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return fallback ?? <div className={`absolute inset-0 bg-surface-dark ${className ?? ''}`} aria-hidden="true" />;
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      unoptimized
      sizes={sizes}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
