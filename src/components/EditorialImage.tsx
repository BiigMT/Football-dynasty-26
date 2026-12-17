import { useState } from 'react';

interface EditorialImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function EditorialImage({ src, alt, className = '' }: EditorialImageProps) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        aria-label={alt}
        className={`bg-[#141B26] ${className}`}
        style={{
          backgroundImage:
            'radial-gradient(circle at 78% 40%, rgba(16,185,129,0.22), transparent 55%), linear-gradient(125deg, #0B0E13 0%, #152030 100%)',
        }}
      />
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
