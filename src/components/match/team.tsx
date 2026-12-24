'use client';

import { useState } from 'react';
import { Shield } from 'lucide-react';

export function TeamCrest({
  src,
  name,
  size = 'md',
}: {
  src?: string;
  name: string;
  size?: 'sm' | 'md';
}) {
  const [imgError, setImgError] = useState(false);
  const sizeCls = size === 'sm' ? 'w-7 h-7' : 'w-10 h-10';
  const iconCls = size === 'sm' ? 'w-3.5 h-3.5' : 'w-5 h-5';

  if (src && !imgError) {
    return (
      // Provider crests come from multiple domains and may be missing.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        onError={() => setImgError(true)}
        className={`${sizeCls} object-contain drop-shadow-md flex-shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeCls} rounded-full bg-[#1C1E26] border border-[#2B2E38] flex items-center justify-center flex-shrink-0`}
    >
      <Shield className={`${iconCls} text-zinc-400`} />
    </div>
  );
}
