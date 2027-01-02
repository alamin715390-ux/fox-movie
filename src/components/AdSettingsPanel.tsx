import { useEffect, useState } from 'react';
import { Check, Clock, Code2, Eye, Image as ImageIcon, Link2, Save } from 'lucide-react';
import {
  AD_HEIGHT_OPTIONS,
  AD_SLOT_DEFINITIONS,
  createDefaultAdSlotMap,
  createDefaultDirectLinkPopup,
  saveAdSlotInFirestore,
  saveDirectLinkPopupInFirestore,
  type AdSlotConfig,
  type AdSlotId,
  type AdSlotMode,
  type DirectLinkPopupConfig,
} from '../lib/adService';
import { AdSlotView } from './AdSlotView';
import { DirectLinkPopupOverlay } from './DirectLinkPopupOverlay';

interface AdSettingsPanelProps {
  adSlots: Record<AdSlotId, AdSlotConfig>;
  popupConfig: DirectLinkPopupConfig;
  adminUid: string;
}

export function AdSettingsPanel({ adSlots, popupConfig, adminUid }: AdSettingsPanelProps) {
  const [drafts, setDrafts] = useState<Record<AdSlotId, AdSlotConfig>>(
    () => adSlots || createDefaultAdSlotMap(),
  );
  const [savingSlotId, setSavingSlotId] = useState<AdSlotId | null>(null);
  const [previewSlotId, setPreviewSlotId] = useState<AdSlotId | null>(null);
  const [slotFeedback, setSlotFeedback] = useState<
    Partial<Record<AdSlotId, { type: 'ok' | 'err'; text: string }>>
  >({});

  // Fullscreen direct-link popup editor state
  const [popupDraft, setPopupDraft] = useState<DirectLinkPopupConfig>(
    () => popupConfig || createDefaultDirectLinkPopup(),
  );
  const [savingPopup, setSavingPopup] = useState(false);
  const [showPopupPreview, setShowPopupPreview] = useState(false);
  const [popupFeedback, setPopupFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  useEffect(() => {
    if (!savingPopup) {
      setPopupDraft(popupConfig);
    }
  }, [popupConfig, savingPopup]);

  const handleSavePopup = async () => {
    setSavingPopup(true);
    setPopupFeedback(null);
    try {
      await saveDirectLinkPopupInFirestore(popupDraft, adminUid);
      setPopupFeedback({
        type: 'ok',
        text: popupDraft.enabled
          ? `Fullscreen popup is LIVE (${popupDraft.delayMinutes} min delay, repeats every ${popupDraft.cooldownHours} hours).`
          : 'Fullscreen popup settings saved (currently turned off).',
      });
    } catch (err) {
      setPopupFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save popup settings.',
      });
    } finally {
      setSavingPopup(false);
    }
  };

  // Sync incoming Firestore changes without wiping out an actively edited slot
  useEffect(() => {
    setDrafts((prev) => {
      const next = { ...prev };
      AD_SLOT_DEFINITIONS.forEach(({ slotId }) => {
        if (savingSlotId !== slotId) {
          next[slotId] = adSlots[slotId];
        }
      });
      return next;
    });
  }, [adSlots, savingSlotId]);

  const updateDraft = <K extends keyof AdSlotConfig>(
    slotId: AdSlotId,
    field: K,
    value: AdSlotConfig[K],
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [slotId]: {
        ...prev[slotId],
        [field]: value,
      },
    }));
    setSlotFeedback((prev) => ({ ...prev, [slotId]: undefined }));
  };

  const handleSaveSlot = async (slotId: AdSlotId) => {
    setSavingSlotId(slotId);
    setSlotFeedback((prev) => ({ ...prev, [slotId]: undefined }));

    try {
      await saveAdSlotInFirestore(drafts[slotId], adminUid);
      setSlotFeedback((prev) => ({
        ...prev,
        [slotId]: {
          type: 'ok',
          text: drafts[slotId].enabled
            ? 'Saved & live on your site.'
            : 'Saved (currently turned off).',
        },
      }));
    } catch (err) {
      setSlotFeedback((prev) => ({
        ...prev,
        [slotId]: {
          type: 'err',
          text: err instanceof Error ? err.message : 'Failed to save ad slot.',
        },
      }));
    } finally {
      setSavingSlotId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Fullscreen Timed Direct-Link Popup Card */}
      <div className="rounded-xl border border-[#e50914]/35 bg-[#141216] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[#e50914]" />
              <h2 className="font-display text-lg font-extrabold text-white">
                Fullscreen Direct-Link Popup Ad
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-neutral-300">
              ভিজিটর সাইটে আসার নির্দিষ্ট মিনিট পর পুরো স্ক্রিনজুড়ে পপআপ আসবে (কোনো × ক্লোজ বাটন থাকবে না)—শুধু নিচের বাটনে ক্লিক করলে আপনার Direct Link ওপেন হবে এবং নির্দিষ্ট ঘণ্টা পর আবার দেখাবে।
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={popupDraft.enabled}
            onClick={() => {
              setPopupDraft((prev) => ({ ...prev, enabled: !prev.enabled }));
              setPopupFeedback(null);
            }}
            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-md border px-3.5 text-xs font-bold transition-colors ${
              popupDraft.enabled
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-white/15 bg-white/5 text-neutral-400 hover:text-white'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                popupDraft.enabled ? 'bg-emerald-400' : 'bg-neutral-500'
              }`}
            />
            <span>{popupDraft.enabled ? 'Active (On)' : 'Off'}</span>
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
              Direct Link URL (বাটনে ক্লিক করলে যে লিংক ওপেন হবে) *
            </span>
            <input
              type="url"
              maxLength={1000}
              value={popupDraft.directLinkUrl}
              onChange={(e) => {
                setPopupDraft((prev) => ({ ...prev, directLinkUrl: e.target.value }));
                setPopupFeedback(null);
              }}
              placeholder="https://your-adsterra-or-monetag-direct-link.com/..."
              className="h-11 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3.5 text-sm text-white placeholder:text-neutral-600 focus:border-[#e50914] focus:outline-none"
            />
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
              Popup Title (পপআপের শিরোনাম) *
            </span>
            <input
              type="text"
              maxLength={160}
              value={popupDraft.title}
              onChange={(e) => {
                setPopupDraft((prev) => ({ ...prev, title: e.target.value }));
                setPopupFeedback(null);
              }}
              placeholder="ফ্রি মুভি দেখা চালিয়ে যেতে নিচের বাটনে ক্লিক করুন"
              className="h-11 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3.5 text-sm text-white placeholder:text-neutral-600 focus:border-[#e50914] focus:outline-none"
            />
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
              Popup Message (পপআপের ভেতরে যা লিখতে চান)
            </span>
            <textarea
              rows={3}
              maxLength={1200}
              value={popupDraft.message}
              onChange={(e) => {
                setPopupDraft((prev) => ({ ...prev, message: e.target.value }));
                setPopupFeedback(null);
              }}
              placeholder="আপনার কাস্টম লেখা এখানে লিখুন..."
              className="w-full rounded-md border border-white/15 bg-[#0b0d11] p-3 text-sm text-white placeholder:text-neutral-600 focus:border-[#e50914] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
              Bottom Button Text (নিচের বাটনের লেখা) *
            </span>
            <input
              type="text"
              maxLength={80}
              value={popupDraft.buttonText}
              onChange={(e) => {
                setPopupDraft((prev) => ({ ...prev, buttonText: e.target.value }));
                setPopupFeedback(null);
              }}
              placeholder="Continue to Watch"
              className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white placeholder:text-neutral-600 focus:border-[#e50914] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
              Optional Popup Image URL (ইচ্ছা হলে ছবি দিন)
            </span>
            <input
              type="url"
              maxLength={1000}
              value={popupDraft.imageUrl}
              onChange={(e) => {
                setPopupDraft((prev) => ({ ...prev, imageUrl: e.target.value }));
                setPopupFeedback(null);
              }}
              placeholder="https://example.com/promo-banner.jpg"
              className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white placeholder:text-neutral-600 focus:border-[#e50914] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-neutral-300">
              <Clock className="h-3.5 w-3.5 text-neutral-400" />
              <span>First Show Delay (Minutes) — প্রথমবার কত মিনিট পর আসবে</span>
            </span>
            <input
              type="number"
              min={0}
              max={120}
              value={popupDraft.delayMinutes}
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10);
                setPopupDraft((prev) => ({
                  ...prev,
                  delayMinutes: Number.isFinite(parsed) ? parsed : 0,
                }));
                setPopupFeedback(null);
              }}
              className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-neutral-300">
              <Clock className="h-3.5 w-3.5 text-neutral-400" />
              <span>Repeat Cooldown (Hours) — আবার কত ঘণ্টা পর আসবে</span>
            </span>
            <input
              type="number"
              min={1}
              max={168}
              value={popupDraft.cooldownHours}
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10);
                setPopupDraft((prev) => ({
                  ...prev,
                  cooldownHours: Number.isFinite(parsed) ? parsed : 5,
                }));
                setPopupFeedback(null);
              }}
              className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
            />
          </label>
        </div>

        {popupFeedback && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-md border px-3 py-2.5 text-xs font-medium ${
              popupFeedback.type === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-red-500/30 bg-red-500/10 text-red-300'
            }`}
          >
            {popupFeedback.type === 'ok' && <Check className="h-3.5 w-3.5 shrink-0" />}
            <span>{popupFeedback.text}</span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => setShowPopupPreview(true)}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-4 text-xs font-semibold text-neutral-200 hover:bg-white/10 hover:text-white"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Preview Fullscreen Popup</span>
          </button>

          <button
            type="button"
            disabled={savingPopup}
            onClick={() => void handleSavePopup()}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-md bg-[#e50914] px-5 text-xs font-bold text-white transition-colors hover:bg-[#ff1744] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savingPopup ? 'Saving...' : 'Save Popup Settings'}</span>
          </button>
        </div>
      </div>

      {showPopupPreview && (
        <DirectLinkPopupOverlay
          config={popupDraft}
          previewMode
          onClosePreview={() => setShowPopupPreview(false)}
        />
      )}

      {/* Banner & Native Ad Slots Intro */}
      <div className="rounded-xl border border-white/12 bg-[#121417] p-5 sm:p-6">
        <h2 className="font-display text-lg font-extrabold text-white">
          Banner &amp; Native Ad Placements
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-neutral-400">
          Adsterra, Monetag, HilltopAds বা অন্য যেকোনো নেটওয়ার্কের Banner / Native Ad কোড নিচে বসিয়ে অন করে দিন—সাথে সাথেই সাইটের নির্ধারিত জায়গায় অ্যাড দেখানো শুরু হবে। চাইলে নিজস্ব ব্যানার ইমেজ ও লিংকও বসাতে পারবেন। সব থার্ড-পার্টি অ্যাড কোড নিরাপদ স্যান্ডবক্সের ভেতরে চলে এবং Admin পেজে কোনো অ্যাড দেখানো হয় না।
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {AD_SLOT_DEFINITIONS.map((def) => {
          const slot = drafts[def.slotId];
          const isSaving = savingSlotId === def.slotId;
          const isPreviewOpen = previewSlotId === def.slotId;
          const feedback = slotFeedback[def.slotId];

          return (
            <div
              key={def.slotId}
              className="flex flex-col justify-between rounded-xl border border-white/12 bg-[#121417] p-5 sm:p-6"
            >
              <div className="space-y-4">
                {/* Slot Header & On/Off Switch */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <h3 className="font-display text-base font-extrabold text-white">
                      {def.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-neutral-300">{def.locationLabel}</p>
                    <p className="mt-0.5 text-[11px] font-medium text-neutral-500">
                      Recommended: {def.recommendedSize}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={slot.enabled}
                    onClick={() => updateDraft(def.slotId, 'enabled', !slot.enabled)}
                    className={`inline-flex min-h-[34px] cursor-pointer items-center gap-2 rounded-md border px-3 text-xs font-bold transition-colors ${
                      slot.enabled
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/15 bg-white/5 text-neutral-400 hover:text-white'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        slot.enabled ? 'bg-emerald-400' : 'bg-neutral-500'
                      }`}
                    />
                    <span>{slot.enabled ? 'Active (On)' : 'Off'}</span>
                  </button>
                </div>

                {/* Mode Switch + Height Selector */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                      Ad Type
                    </span>
                    <div className="grid grid-cols-2 gap-1 rounded-md bg-[#0b0d11] p-1">
                      {(
                        [
                          { id: 'code', label: 'Ad Code', icon: Code2 },
                          { id: 'banner', label: 'Image Link', icon: ImageIcon },
                        ] as Array<{ id: AdSlotMode; label: string; icon: typeof Code2 }>
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const active = slot.mode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft(def.slotId, 'mode', opt.id)}
                            className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-[#e50914] text-white'
                                : 'text-neutral-400 hover:text-white'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                      Banner Height
                    </span>
                    <select
                      value={slot.height}
                      onChange={(e) =>
                        updateDraft(
                          def.slotId,
                          'height',
                          Number.parseInt(e.target.value, 10) || def.defaultHeight,
                        )
                      }
                      className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-2.5 text-xs text-white focus:border-[#e50914] focus:outline-none"
                    >
                      {AD_HEIGHT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Mode-Specific Inputs */}
                {slot.mode === 'code' ? (
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                      Ad Network Script / HTML Code (Adsterra, Monetag, HilltopAds)
                    </span>
                    <textarea
                      rows={4}
                      maxLength={6000}
                      value={slot.code}
                      onChange={(e) => updateDraft(def.slotId, 'code', e.target.value)}
                      placeholder='<script type="text/javascript">...</script>'
                      className="w-full rounded-md border border-white/15 bg-[#0b0d11] p-3 font-mono text-xs text-neutral-200 placeholder:text-neutral-600 focus:border-[#e50914] focus:outline-none"
                    />
                  </label>
                ) : (
                  <div className="space-y-3">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                        Banner Image URL (https://...)
                      </span>
                      <input
                        type="url"
                        maxLength={1000}
                        value={slot.imageUrl}
                        onChange={(e) => updateDraft(def.slotId, 'imageUrl', e.target.value)}
                        placeholder="https://example.com/banner-728x90.jpg"
                        className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-xs text-white placeholder:text-neutral-600 focus:border-[#e50914] focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                        Click Destination URL (https://...)
                      </span>
                      <input
                        type="url"
                        maxLength={1000}
                        value={slot.linkUrl}
                        onChange={(e) => updateDraft(def.slotId, 'linkUrl', e.target.value)}
                        placeholder="https://your-sponsor-link.com"
                        className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-xs text-white placeholder:text-neutral-600 focus:border-[#e50914] focus:outline-none"
                      />
                    </label>
                  </div>
                )}

                {/* Optional Sandboxed Live Preview */}
                {isPreviewOpen && (
                  <div className="rounded-lg border border-white/10 bg-[#07080a] p-3">
                    <p className="mb-2 text-[11px] font-semibold text-neutral-400">
                      Sandboxed Preview
                    </p>
                    <AdSlotView slot={{ ...slot, enabled: true }} />
                  </div>
                )}

                {feedback && (
                  <div
                    className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium ${
                      feedback.type === 'ok'
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-red-500/30 bg-red-500/10 text-red-300'
                    }`}
                  >
                    {feedback.type === 'ok' && <Check className="h-3.5 w-3.5 shrink-0" />}
                    <span>{feedback.text}</span>
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewSlotId((prev) => (prev === def.slotId ? null : def.slotId))
                  }
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 text-xs font-semibold text-neutral-300 hover:bg-white/10 hover:text-white"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>{isPreviewOpen ? 'Hide Preview' : 'Preview'}</span>
                </button>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleSaveSlot(def.slotId)}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md bg-[#e50914] px-4 text-xs font-bold text-white transition-colors hover:bg-[#ff1744] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{isSaving ? 'Saving...' : 'Save Ad Slot'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
