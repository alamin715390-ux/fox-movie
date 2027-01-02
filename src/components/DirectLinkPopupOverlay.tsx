import { useEffect, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import type { DirectLinkPopupConfig } from '../lib/adService';
import { isSafeHttpUrl } from '../utils/video';

const VISIT_START_STORAGE_KEY = 'fox_direct_popup_visit_start_v1';
const LAST_DONE_STORAGE_KEY = 'fox_direct_popup_last_done_v1';

function getOrSetVisitStartMs(): number {
  try {
    const raw = sessionStorage.getItem(VISIT_START_STORAGE_KEY);
    if (raw) {
      const parsed = Number.parseInt(raw, 10);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
    const now = Date.now();
    sessionStorage.setItem(VISIT_START_STORAGE_KEY, String(now));
    return now;
  } catch {
    return Date.now();
  }
}

function getLastCompletedMs(): number | null {
  try {
    const raw = localStorage.getItem(LAST_DONE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function saveLastCompletedMs(timestampMs: number): void {
  try {
    localStorage.setItem(LAST_DONE_STORAGE_KEY, String(timestampMs));
  } catch {
    // Ignore storage restrictions
  }
}

interface DirectLinkPopupOverlayProps {
  config: DirectLinkPopupConfig | null;
  /** Preview mode inside Admin Panel shows immediately and includes an admin exit preview control */
  previewMode?: boolean;
  onClosePreview?: () => void;
}

export function DirectLinkPopupOverlay({
  config,
  previewMode = false,
  onClosePreview,
}: DirectLinkPopupOverlayProps) {
  const [isOpen, setIsOpen] = useState(previewMode);

  const hasValidLink = Boolean(config && isSafeHttpUrl(config.directLinkUrl));
  const isActive = previewMode
    ? Boolean(config)
    : Boolean(config && config.enabled && hasValidLink);

  useEffect(() => {
    if (previewMode) {
      setIsOpen(true);
      return;
    }

    if (!isActive || !config) {
      setIsOpen(false);
      return;
    }

    const delayMs = Math.max(0, config.delayMinutes) * 60_000;
    const cooldownMs = Math.max(1, config.cooldownHours) * 3_600_000;
    const visitStartedAt = getOrSetVisitStartMs();

    const checkSchedule = () => {
      const now = Date.now();
      const lastCompletedAt = getLastCompletedMs();

      // First visit: show after delayMinutes (default 5 min).
      // After clicking once: do not show again until cooldownHours (default 5 hours) have passed.
      const triggerAt =
        lastCompletedAt !== null
          ? lastCompletedAt + cooldownMs
          : visitStartedAt + delayMs;

      if (now >= triggerAt) {
        setIsOpen(true);
      }
    };

    checkSchedule();
    const intervalId = window.setInterval(checkSchedule, 5_000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isActive, config, previewMode]);

  // Lock background page scroll while fullscreen popup is visible
  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  if (!isOpen || !config) return null;

  const safeDirectLink = isSafeHttpUrl(config.directLinkUrl)
    ? config.directLinkUrl.trim()
    : '';
  const safeImageUrl = isSafeHttpUrl(config.imageUrl) ? config.imageUrl.trim() : '';

  const handleDirectLinkClick = () => {
    if (previewMode) {
      onClosePreview?.();
      return;
    }
    saveLastCompletedMs(Date.now());
    setIsOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="direct-link-popup-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4 backdrop-blur-md sm:p-6"
    >
      {/* Preview-only exit control for admin testing (never rendered to public visitors) */}
      {previewMode && onClosePreview && (
        <button
          type="button"
          onClick={onClosePreview}
          className="fixed top-4 right-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
        >
          <X className="h-3.5 w-3.5" />
          <span>Exit Preview</span>
        </button>
      )}

      <div className="flex max-h-[90vh] w-full max-w-[540px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#121418] shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        {/* Optional Admin Banner Image */}
        {safeImageUrl && (
          <div className="w-full overflow-hidden border-b border-white/10 bg-black">
            <img
              src={safeImageUrl}
              alt=""
              className="max-h-[240px] w-full object-cover"
            />
          </div>
        )}

        {/* Popup Text Content */}
        <div className="flex-1 overflow-y-auto px-6 pt-7 pb-6 text-center sm:px-8 sm:pt-8">
          <h2
            id="direct-link-popup-title"
            className="font-display text-xl leading-snug font-extrabold text-balance text-white sm:text-2xl"
          >
            {config.title}
          </h2>

          {config.message.trim() && (
            <p className="mt-3.5 text-sm leading-relaxed whitespace-pre-line text-neutral-300 sm:text-[15px]">
              {config.message}
            </p>
          )}
        </div>

        {/* Bottom-only Direct Link CTA Button (no X close button for visitors) */}
        <div className="border-t border-white/10 bg-[#0d0f13] px-6 py-5 sm:px-8">
          {safeDirectLink ? (
            <a
              href={safeDirectLink}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={handleDirectLinkClick}
              className="inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#e50914] px-6 text-[15px] font-extrabold text-white shadow-[0_10px_30px_rgba(229,9,20,0.4)] transition-transform duration-150 hover:scale-[1.01] hover:bg-[#ff1744] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span>{config.buttonText || 'Continue'}</span>
              <ExternalLink className="h-4 w-4 shrink-0" />
            </a>
          ) : (
            <button
              type="button"
              onClick={handleDirectLinkClick}
              className="inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#e50914] px-6 text-[15px] font-extrabold text-white hover:bg-[#ff1744]"
            >
              <span>{config.buttonText || 'Continue'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
