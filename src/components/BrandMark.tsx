import React from 'react';
import { BRAND_BANNER_SRC } from '../constants/branding';

interface BrandMarkProps {
  companyName: string;
  logoDataUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'dark' | 'light';
}

export function BrandMark({
  companyName,
  logoDataUrl,
  size = 'md',
  tone = 'dark',
}: BrandMarkProps) {
  const iconBox =
    size === 'sm' ? 'h-8 w-11' : size === 'lg' ? 'h-11 w-16' : 'h-9 w-12';
  const textClass =
    size === 'sm'
      ? 'text-[13px] font-bold tracking-tight leading-tight'
      : size === 'lg'
      ? 'text-xl font-extrabold tracking-tight leading-tight'
      : 'text-sm font-bold tracking-tight leading-tight';

  const imgSrc = logoDataUrl || BRAND_BANNER_SRC;

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className={`${iconBox} shrink-0 rounded-lg overflow-hidden flex items-center justify-center bg-white border ${
          tone === 'light' ? 'border-white/20' : 'border-slate-200'
        }`}
      >
        <img
          src={imgSrc}
          alt={`${companyName} logo`}
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain p-0.5"
        />
      </div>
      <span
        className={`font-display truncate ${textClass} ${
          tone === 'light' ? 'text-white' : 'text-[#0A2259]'
        }`}
        title={companyName}
      >
        {companyName}
      </span>
    </div>
  );
}
