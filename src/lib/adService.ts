import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import { isSafeHttpUrl } from '../utils/video';
import { OperationType, db, handleFirestoreError } from './firebase';

const AD_SLOTS_COLLECTION = 'adSlots';

export type AdSlotId =
  | 'home-top'
  | 'home-mid'
  | 'watch-card'
  | 'watch-related'
  | 'sticky-footer';

export type AdSlotMode = 'code' | 'banner';

export interface AdSlotConfig {
  slotId: AdSlotId;
  enabled: boolean;
  mode: AdSlotMode;
  code: string;
  imageUrl: string;
  linkUrl: string;
  height: number;
}

export interface AdSlotDefinition {
  slotId: AdSlotId;
  title: string;
  locationLabel: string;
  recommendedSize: string;
  defaultHeight: number;
}

export const AD_HEIGHT_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 60, label: '60px (Mobile 320×50 / Sticky)' },
  { value: 90, label: '90px (Leaderboard 728×90)' },
  { value: 120, label: '120px (Large Mobile 320×100)' },
  { value: 250, label: '250px (Rectangle 300×250)' },
  { value: 280, label: '280px (Large Rectangle 336×280)' },
  { value: 320, label: '320px (Native Grid Banner)' },
  { value: 400, label: '400px (Tall Native / Multi-Row)' },
];

export const AD_SLOT_DEFINITIONS: AdSlotDefinition[] = [
  {
    slotId: 'home-top',
    title: 'Home Top Banner',
    locationLabel: 'হোম পেজে Hero সেকশনের ঠিক নিচে',
    recommendedSize: '728×90 (Desktop) / 320×50 (Mobile)',
    defaultHeight: 90,
  },
  {
    slotId: 'home-mid',
    title: 'Home In-Feed Banner',
    locationLabel: 'হোম পেজে Movie এবং Drama / নাটক সারির মাঝখানে',
    recommendedSize: 'Responsive Display বা Native Banner',
    defaultHeight: 250,
  },
  {
    slotId: 'watch-card',
    title: 'Watch Page Banner',
    locationLabel: 'Watch পেজে Watch Latest Movie ও Back to Home বাটনের মাঝে',
    recommendedSize: '300×250 বা 728×90 Banner',
    defaultHeight: 250,
  },
  {
    slotId: 'watch-related',
    title: 'Watch Page Native Grid',
    locationLabel: 'Watch পেজে Related Movies সারির ঠিক উপরে',
    recommendedSize: 'Native Banner (Adsterra / Monetag)',
    defaultHeight: 280,
  },
  {
    slotId: 'sticky-footer',
    title: 'Sticky Footer Banner',
    locationLabel: 'স্ক্রিনের একদম নিচে Close (×) বাটনসহ ফিক্সড ব্যানার',
    recommendedSize: '320×50 বা 728×90 Sticky Banner',
    defaultHeight: 60,
  },
];

const VALID_SLOT_IDS = new Set<AdSlotId>(AD_SLOT_DEFINITIONS.map((d) => d.slotId));

export function createDefaultAdSlot(slotId: AdSlotId): AdSlotConfig {
  const def = AD_SLOT_DEFINITIONS.find((d) => d.slotId === slotId);
  return {
    slotId,
    enabled: false,
    mode: 'code',
    code: '',
    imageUrl: '',
    linkUrl: '',
    height: def?.defaultHeight ?? 90,
  };
}

export function createDefaultAdSlotMap(): Record<AdSlotId, AdSlotConfig> {
  return {
    'home-top': createDefaultAdSlot('home-top'),
    'home-mid': createDefaultAdSlot('home-mid'),
    'watch-card': createDefaultAdSlot('watch-card'),
    'watch-related': createDefaultAdSlot('watch-related'),
    'sticky-footer': createDefaultAdSlot('sticky-footer'),
  };
}

function clampHeight(raw: number | undefined, fallback: number): number {
  const num = typeof raw === 'number' && Number.isFinite(raw) ? Math.trunc(raw) : fallback;
  return Math.min(600, Math.max(50, num));
}

function mapDocToAdSlot(docId: string, data: DocumentData): AdSlotConfig | null {
  if (!VALID_SLOT_IDS.has(docId as AdSlotId)) return null;
  const slotId = docId as AdSlotId;
  const def = createDefaultAdSlot(slotId);

  return {
    slotId,
    enabled: Boolean(data.enabled),
    mode: data.mode === 'banner' ? 'banner' : 'code',
    code: typeof data.code === 'string' ? data.code : '',
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : '',
    linkUrl: typeof data.linkUrl === 'string' ? data.linkUrl : '',
    height: clampHeight(typeof data.height === 'number' ? data.height : undefined, def.height),
  };
}

function isNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  if (code === 'not-found') return true;
  const message = (error as { message?: unknown }).message;
  return typeof message === 'string' && message.toLowerCase().includes('no document to update');
}

export function subscribeEnabledAdSlots(
  onData: (slots: Partial<Record<AdSlotId, AdSlotConfig>>) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, AD_SLOTS_COLLECTION),
    where('enabled', '==', true),
    limit(10),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const next: Partial<Record<AdSlotId, AdSlotConfig>> = {};
      snapshot.docs.forEach((docSnap) => {
        const parsed = mapDocToAdSlot(docSnap.id, docSnap.data());
        if (parsed) {
          next[parsed.slotId] = parsed;
        }
      });
      onData(next);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, AD_SLOTS_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeAllAdSlotsAdmin(
  onData: (slots: Record<AdSlotId, AdSlotConfig>) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(collection(db, AD_SLOTS_COLLECTION), limit(10));

  return onSnapshot(
    q,
    (snapshot) => {
      const merged = createDefaultAdSlotMap();
      snapshot.docs.forEach((docSnap) => {
        const parsed = mapDocToAdSlot(docSnap.id, docSnap.data());
        if (parsed) {
          merged[parsed.slotId] = parsed;
        }
      });
      onData(merged);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, AD_SLOTS_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveAdSlotInFirestore(
  slot: AdSlotConfig,
  adminUid: string,
): Promise<void> {
  if (!VALID_SLOT_IDS.has(slot.slotId)) {
    throw new Error('Invalid ad slot identifier.');
  }

  const cleanCode = (slot.code || '').trim().slice(0, 6000);
  const cleanImageUrl = (slot.imageUrl || '').trim().slice(0, 1000);
  const cleanLinkUrl = (slot.linkUrl || '').trim().slice(0, 1000);

  if (cleanImageUrl && !isSafeHttpUrl(cleanImageUrl)) {
    throw new Error('Banner Image URL must start with https:// or http://.');
  }
  if (cleanLinkUrl && !isSafeHttpUrl(cleanLinkUrl)) {
    throw new Error('Destination Link URL must start with https:// or http://.');
  }

  const safeHeight = clampHeight(slot.height, 90);
  const ref = doc(db, AD_SLOTS_COLLECTION, slot.slotId);
  const path = `${AD_SLOTS_COLLECTION}/${slot.slotId}`;

  const updateFields = {
    enabled: Boolean(slot.enabled),
    mode: slot.mode === 'banner' ? ('banner' as const) : ('code' as const),
    code: cleanCode,
    imageUrl: cleanImageUrl,
    linkUrl: cleanLinkUrl,
    height: safeHeight,
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(ref, updateFields);
  } catch (updateErr) {
    if (isNotFoundError(updateErr)) {
      try {
        await setDoc(ref, {
          slotId: slot.slotId,
          ...updateFields,
          createdAt: serverTimestamp(),
        });
        return;
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(updateErr, OperationType.UPDATE, path);
  }
}

// --- Fullscreen Timed Direct-Link Popup ---

const POPUP_ADS_COLLECTION = 'popupAds';
const MAIN_POPUP_ID = 'main';

export interface DirectLinkPopupConfig {
  popupId: 'main';
  enabled: boolean;
  title: string;
  message: string;
  buttonText: string;
  directLinkUrl: string;
  imageUrl: string;
  delayMinutes: number;
  cooldownHours: number;
}

export function createDefaultDirectLinkPopup(): DirectLinkPopupConfig {
  return {
    popupId: MAIN_POPUP_ID,
    enabled: false,
    title: 'ফ্রি মুভি দেখা চালিয়ে যেতে নিচের বাটনে ক্লিক করুন',
    message:
      'আমাদের সাইটটি ফ্রি রাখতে ছোট একটি স্পন্সর লিংক ভিজিট করুন। নিচের বাটনে ক্লিক করলেই আপনি আবার মুভি দেখা চালিয়ে যেতে পারবেন।',
    buttonText: 'Continue to Watch',
    directLinkUrl: '',
    imageUrl: '',
    delayMinutes: 5,
    cooldownHours: 5,
  };
}

function clampInt(raw: number | undefined, min: number, max: number, fallback: number): number {
  const num = typeof raw === 'number' && Number.isFinite(raw) ? Math.trunc(raw) : fallback;
  return Math.min(max, Math.max(min, num));
}

function mapDocToDirectLinkPopup(data: DocumentData): DirectLinkPopupConfig {
  const def = createDefaultDirectLinkPopup();
  return {
    popupId: MAIN_POPUP_ID,
    enabled: Boolean(data.enabled),
    title: typeof data.title === 'string' && data.title.trim() ? data.title : def.title,
    message: typeof data.message === 'string' ? data.message : def.message,
    buttonText:
      typeof data.buttonText === 'string' && data.buttonText.trim()
        ? data.buttonText
        : def.buttonText,
    directLinkUrl: typeof data.directLinkUrl === 'string' ? data.directLinkUrl : '',
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : '',
    delayMinutes: clampInt(
      typeof data.delayMinutes === 'number' ? data.delayMinutes : undefined,
      0,
      120,
      5,
    ),
    cooldownHours: clampInt(
      typeof data.cooldownHours === 'number' ? data.cooldownHours : undefined,
      1,
      168,
      5,
    ),
  };
}

/**
 * Public subscription: queries only enabled popup docs so disabled configs return empty cleanly.
 */
export function subscribeEnabledDirectLinkPopup(
  onData: (config: DirectLinkPopupConfig | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, POPUP_ADS_COLLECTION),
    where('enabled', '==', true),
    limit(1),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onData(null);
        return;
      }
      onData(mapDocToDirectLinkPopup(snapshot.docs[0].data()));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, POPUP_ADS_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

/**
 * Admin-only subscription to the fullscreen direct-link popup configuration.
 */
export function subscribeDirectLinkPopupAdmin(
  onData: (config: DirectLinkPopupConfig) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const ref = doc(db, POPUP_ADS_COLLECTION, MAIN_POPUP_ID);

  return onSnapshot(
    ref,
    (docSnap) => {
      if (!docSnap.exists()) {
        onData(createDefaultDirectLinkPopup());
        return;
      }
      onData(mapDocToDirectLinkPopup(docSnap.data()));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `${POPUP_ADS_COLLECTION}/${MAIN_POPUP_ID}`);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveDirectLinkPopupInFirestore(
  config: DirectLinkPopupConfig,
  adminUid: string,
): Promise<void> {
  const cleanTitle = (config.title || '').trim().slice(0, 160);
  const cleanMessage = (config.message || '').trim().slice(0, 1200);
  const cleanButtonText = (config.buttonText || '').trim().slice(0, 80);
  const cleanDirectLink = (config.directLinkUrl || '').trim().slice(0, 1000);
  const cleanImageUrl = (config.imageUrl || '').trim().slice(0, 1000);

  if (!cleanTitle) {
    throw new Error('Popup Title is required.');
  }
  if (!cleanButtonText) {
    throw new Error('Bottom Button Text is required.');
  }
  if (config.enabled && !isSafeHttpUrl(cleanDirectLink)) {
    throw new Error('Please enter a valid Direct Link URL starting with https:// or http://.');
  }
  if (cleanDirectLink && !isSafeHttpUrl(cleanDirectLink)) {
    throw new Error('Direct Link URL must start with https:// or http://.');
  }
  if (cleanImageUrl && !isSafeHttpUrl(cleanImageUrl)) {
    throw new Error('Optional Image URL must start with https:// or http://.');
  }

  const safeDelay = clampInt(config.delayMinutes, 0, 120, 5);
  const safeCooldown = clampInt(config.cooldownHours, 1, 168, 5);
  const ref = doc(db, POPUP_ADS_COLLECTION, MAIN_POPUP_ID);
  const path = `${POPUP_ADS_COLLECTION}/${MAIN_POPUP_ID}`;

  const updateFields = {
    enabled: Boolean(config.enabled),
    title: cleanTitle,
    message: cleanMessage,
    buttonText: cleanButtonText,
    directLinkUrl: cleanDirectLink,
    imageUrl: cleanImageUrl,
    delayMinutes: safeDelay,
    cooldownHours: safeCooldown,
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(ref, updateFields);
  } catch (updateErr) {
    if (isNotFoundError(updateErr)) {
      try {
        await setDoc(ref, {
          popupId: MAIN_POPUP_ID,
          ...updateFields,
          createdAt: serverTimestamp(),
        });
        return;
      } catch (createErr) {
        handleFirestoreError(createErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(updateErr, OperationType.UPDATE, path);
  }
}
