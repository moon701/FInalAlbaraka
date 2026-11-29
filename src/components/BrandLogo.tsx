import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';

export const BrandLogo: React.FC<{
  label: string;
  inverted?: boolean;
  onClick?: () => void;
}> = ({ label, inverted = false, onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2 sm:gap-2.5 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E07B39] rounded-lg min-w-0 cursor-pointer"
    >
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="36"
          height="36"
          rx="9"
          fill={inverted ? '#FFFFFF' : '#1A4F7A'}
        />
        <path
          d="M18 8C14.2 12.2 11 16.5 11 20.4C11 24.4 14.1 27.5 18 27.5C21.9 27.5 25 24.4 25 20.4C25 16.5 21.8 12.2 18 8Z"
          fill={inverted ? '#1A4F7A' : '#EAF2F8'}
          fillOpacity="0.22"
        />
        <path
          d="M18 11.5L11.5 17.5V26H15.8V20.8H20.2V26H24.5V17.5L18 11.5Z"
          fill={inverted ? '#1A4F7A' : '#FFFFFF'}
        />
        <circle cx="18" cy="9.2" r="2.2" fill="#E07B39" />
      </svg>
      <span
        className={`text-sm sm:text-base font-bold tracking-tight truncate ${
          inverted ? 'text-white' : 'text-[#1A2332]'
        }`}
      >
        {label}
      </span>
    </button>
  );
};

export const SafeImage: React.FC<{
  src?: string | null;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}> = ({ src, alt, className = '', fallbackTitle }) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EAF2F8] to-[#F5F7FA] text-[#1A4F7A] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="w-7 h-7 opacity-60 mb-1.5" />
        <span className="text-xs font-medium text-[#263445]/75 line-clamp-2">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
