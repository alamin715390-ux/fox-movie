import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { AdSlotConfig } from '../lib/adService';
import { isSafeHttpUrl } from '../utils/video';

interface AdSlotViewProps {
  slot?: AdSlotConfig;
  className?: string;
  sticky?: boolean;
}

function getHeightClass(height: number): string {
  if (height <= 65) return 'h-[60px]';
  if (height <= 95) return 'h-[90px]';
  if (height <= 140) return 'h-[120px]';
  if (height <= 260) return 'h-[250px]';
  if (height <= 295) return 'h-[280px]';
  if (height <= 350) return 'h-[320px]';
  return 'h-[400px]';
}

function buildSandboxedAdDocument(rawCode: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<base target="_blank" />
<style>
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    background: transparent;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #a3a3a3;
    font-family: system-ui, -apple-system, sans-serif;
  }
  img, iframe, ins {
    max-width: 100%;
  }
</style>
</head>
<body>${rawCode}</body>
</html>`;
}

export function AdSlotView({ slot, className = '', sticky = false }: AdSlotViewProps) {
  const [dismissed, setDismissed] = useState(false);

  const hasValidBanner =
    slot?.mode === 'banner' && isSafeHttpUrl(slot.imageUrl);
  const hasValidCode =
    slot?.mode === 'code' && Boolean(slot.code.trim());

  const srcDoc = useMemo(() => {
    if (!hasValidCode || !slot) return '';
    return buildSandboxedAdDocument(slot.code.trim());
  }, [hasValidCode, slot]);

  if (!slot || !slot.enabled || (!hasValidBanner && !hasValidCode)) {
    return null;
  }

  if (sticky && dismissed) {
    return null;
  }

  const heightClass = getHeightClass(slot.height);
  const safeClickUrl = hasValidBanner && isSafeHttpUrl(slot.linkUrl) ? slot.linkUrl.trim() : '';

  const adContent = hasValidBanner ? (
    safeClickUrl ? (
      <a
        href={safeClickUrl}
        target="_blank"
        rel="noopener noreferrer sponsored"
        className={`flex w-full items-center justify-center overflow-hidden ${heightClass}`}
      >
        <img
          src={slot.imageUrl.trim()}
          alt="Sponsored advertisement"
          loading="lazy"
          className="max-h-full w-auto max-w-full rounded object-contain"
        />
      </a>
    ) : (
      <div className={`flex w-full items-center justify-center overflow-hidden ${heightClass}`}>
        <img
          src={slot.imageUrl.trim()}
          alt="Sponsored advertisement"
          loading="lazy"
          className="max-h-full w-auto max-w-full rounded object-contain"
        />
      </div>
    )
  ) : (
    <iframe
      title={`Advertisement ${slot.slotId}`}
      srcDoc={srcDoc}
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      scrolling="no"
      className={`w-full border-0 bg-transparent ${heightClass}`}
    />
  );

  if (sticky) {
    return (
      <aside
        aria-label="Sticky Advertisement"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-white/15 bg-[#0a0b0e]/95 px-3 py-2 backdrop-blur-md"
      >
        <div className="relative mx-auto flex max-w-[780px] items-center justify-center pr-8">
          <div className="w-full overflow-hidden rounded">{adContent}</div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Close advertisement"
            className="absolute top-1/2 right-0 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-[#15181e] text-neutral-300 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Advertisement"
      className={`mx-auto w-full max-w-[970px] ${className}`}
    >
      <div className="overflow-hidden rounded-lg border border-white/8 bg-[#0c0e12]/90 px-2.5 pt-1.5 pb-2">
        <p className="mb-1 text-center text-[10px] font-semibold tracking-widest text-neutral-500 uppercase">
          Advertisement
        </p>
        <div className="flex w-full items-center justify-center overflow-hidden">
          {adContent}
        </div>
      </div>
    </aside>
  );
}
