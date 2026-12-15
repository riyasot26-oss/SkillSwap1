import { createSeedState } from './seed.ts';
import type {
  Booking,
  CreateOfferInput,
  EngineResult,
  LedgerEntry,
  Offer,
  Rating,
  SkillSwapState,
  Slot,
} from './types.ts';

export * from './types.ts';

export const INITIAL_CREDITS = 10;
export const MAX_ACTIVE_BOOKINGS = 3;
export const FULL_REFUND_WINDOW_MS = 2 * 60 * 60 * 1000;
export const STORAGE_KEY = 'skillswap_state_v1';

const VALID_LEVELS = new Set(['Beginner', 'Intermediate', 'Advanced']);
const VALID_DURATIONS = new Set([30, 60]);

// Fallback in-memory storage when running outside a browser (e.g. Node CLI test runner)
const memoryStorage = new Map<string, string>();

function readStorage(key: string): string | null {
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
    try {
      return globalThis.localStorage.getItem(key);
    } catch {
      return memoryStorage.get(key) ?? null;
    }
  }
  return memoryStorage.get(key) ?? null;
}

function writeStorage(key: string, value: string): void {
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
    try {
      globalThis.localStorage.setItem(key, value);
      return;
    } catch {
      memoryStorage.set(key, value);
      return;
    }
  }
  memoryStorage.set(key, value);
}

function isValidState(parsed: unknown): parsed is SkillSwapState {
  if (!parsed || typeof parsed !== 'object') return false;
  const candidate = parsed as Record<string, unknown>;
  return (
    Array.isArray(candidate.members) &&
    Array.isArray(candidate.offers) &&
    Array.isArray(candidate.slots) &&
    Array.isArray(candidate.bookings) &&
    Array.isArray(candidate.ledger) &&
    Array.isArray(candidate.ratings)
  );
}

export function saveState(state: SkillSwapState): void {
  writeStorage(STORAGE_KEY, JSON.stringify(state));
}

export function loadState(): SkillSwapState {
  const raw = readStorage(STORAGE_KEY);
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isValidState(parsed)) {
        return parsed;
      }
    } catch {
      // Corrupted storage falls through to re-seeding
    }
  }
  const seeded = createSeedState(Date.now());
  saveState(seeded);
  return seeded;
}

export function getState(): SkillSwapState {
  return loadState();
}

function formatDateYMD(timestamp: number): string {
  const d = new Date(timestamp);
  const year = String(d.getFullYear());
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

function randomSuffix(length = 4): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function generateUniqueBookingId(existingBookings: Booking[], now: number): string {
  const existingIds = new Set(existingBookings.map((b) => b.id));
  const datePart = formatDateYMD(now);
  let id = `BK-${datePart}-${randomSuffix(4)}`;
  while (existingIds.has(id)) {
    id = `BK-${datePart}-${randomSuffix(4)}`;
  }
  return id;
}

function generateUniqueId(prefix: string, existingIds: Set<string>): string {
  let id = `${prefix}-${randomSuffix(6)}`;
  while (existingIds.has(id)) {
    id = `${prefix}-${randomSuffix(6)}`;
  }
  return id;
}

function computeBalanceFromLedger(ledger: LedgerEntry[], memberId: string): number {
  let sum = 0;
  for (const entry of ledger) {
    if (entry.memberId === memberId) {
      sum += entry.amount;
    }
  }
  return INITIAL_CREDITS + sum;
}

export function getBalance(memberId: string): number {
  const state = loadState();
  return computeBalanceFromLedger(state.ledger, memberId);
}

export function getOfferAverageRating(offerId: string): { average: number; count: number } {
  const state = loadState();
  const offerRatings = state.ratings.filter((r) => r.offerId === offerId);
  if (offerRatings.length === 0) {
    return { average: 0, count: 0 };
  }
  const sum = offerRatings.reduce((acc, r) => acc + r.stars, 0);
  return {
    average: Number((sum / offerRatings.length).toFixed(2)),
    count: offerRatings.length,
  };
}

export function getMemberLedger(memberId: string): LedgerEntry[] {
  const state = loadState();
  return state.ledger.filter((entry) => entry.memberId === memberId);
}

export function getMemberBookings(memberId: string): Booking[] {
  const state = loadState();
  return state.bookings.filter(
    (b) => b.learnerId === memberId || b.mentorId === memberId
  );
}

export function bookSlot(
  learnerId: string,
  slotId: string
): EngineResult<{
  booking: Booking;
  slot: Slot;
  ledgerEntry: LedgerEntry;
  balance: number;
}> {
  const state = loadState();
  const now = Date.now();

  const learner = state.members.find((m) => m.id === learnerId);
  if (!learner) {
    return { ok: false, error: 'Member not found.' };
  }

  const slot = state.slots.find((s) => s.id === slotId);
  if (!slot) {
    return { ok: false, error: 'Time slot not found.' };
  }

  const offer = state.offers.find((o) => o.id === slot.offerId);
  if (!offer) {
    return { ok: false, error: 'Offer not found.' };
  }

  // 1. Own offer
  if (offer.mentorId === learnerId) {
    return { ok: false, error: 'You cannot book your own offer.' };
  }

  // 2. Slot already taken
  if (slot.bookedBy !== null || slot.bookingId !== null) {
    return {
      ok: false,
      error: 'This slot is already taken. Please choose another slot.',
    };
  }

  // 3. Slot start <= now
  if (slot.start <= now) {
    return {
      ok: false,
      error: 'This slot is in the past and cannot be booked.',
    };
  }

  // 4. Learner already has 3 Booked bookings
  const activeLearnerBookings = state.bookings.filter(
    (b) => b.learnerId === learnerId && b.status === 'Booked'
  );
  if (activeLearnerBookings.length >= MAX_ACTIVE_BOOKINGS) {
    return {
      ok: false,
      error: 'Booking limit reached: you can have at most 3 active bookings.',
    };
  }

  // 5. Overlap with any of the learner's Booked sessions (back-to-back allowed)
  const slotMap = new Map(state.slots.map((s) => [s.id, s]));
  for (const activeBooking of activeLearnerBookings) {
    const existingSlot = slotMap.get(activeBooking.slotId);
    if (
      existingSlot &&
      slot.start < existingSlot.end &&
      slot.end > existingSlot.start
    ) {
      return {
        ok: false,
        error: 'Time conflict: you already have a session that overlaps this time.',
      };
    }
  }

  // 6. Balance < cost
  const balance = computeBalanceFromLedger(state.ledger, learnerId);
  if (balance < offer.cost) {
    return {
      ok: false,
      error: `Not enough credits: this session costs ${offer.cost} but your balance is ${balance}.`,
    };
  }

  // Execute booking atomically
  const bookingId = generateUniqueBookingId(state.bookings, now);
  const booking: Booking = {
    id: bookingId,
    offerId: offer.id,
    slotId: slot.id,
    learnerId,
    mentorId: offer.mentorId,
    cost: offer.cost,
    status: 'Booked',
    createdAt: now,
  };

  slot.bookedBy = learnerId;
  slot.bookingId = bookingId;

  const existingLedgerIds = new Set(state.ledger.map((e) => e.id));
  const ledgerEntry: LedgerEntry = {
    id: generateUniqueId('led', existingLedgerIds),
    memberId: learnerId,
    type: 'Booking',
    amount: -offer.cost,
    bookingId,
    offerTitle: offer.title,
    createdAt: now,
  };

  state.bookings.push(booking);
  state.ledger.push(ledgerEntry);
  saveState(state);

  return {
    ok: true,
    booking,
    slot,
    ledgerEntry,
    balance: balance - offer.cost,
  };
}

export function cancelBooking(
  learnerId: string,
  bookingId: string
): EngineResult<{
  booking: Booking;
  slot: Slot;
  ledgerEntry: LedgerEntry;
  refundAmount: number;
  balance: number;
}> {
  const state = loadState();
  const now = Date.now();

  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, error: 'Booking not found.' };
  }

  if (booking.learnerId !== learnerId) {
    return {
      ok: false,
      error: 'Only the learner who booked this session can cancel it.',
    };
  }

  if (booking.status !== 'Booked') {
    return {
      ok: false,
      error: 'Only sessions with status Booked can be cancelled.',
    };
  }

  const slot = state.slots.find((s) => s.id === booking.slotId);
  if (!slot) {
    return { ok: false, error: 'Time slot not found.' };
  }

  const offer = state.offers.find((o) => o.id === booking.offerId);
  const refundAmount =
    slot.start - now >= FULL_REFUND_WINDOW_MS
      ? booking.cost
      : Math.floor(booking.cost / 2);

  booking.status = 'Cancelled';
  slot.bookedBy = null;
  slot.bookingId = null;

  const existingLedgerIds = new Set(state.ledger.map((e) => e.id));
  const ledgerEntry: LedgerEntry = {
    id: generateUniqueId('led', existingLedgerIds),
    memberId: learnerId,
    type: 'Refund',
    amount: refundAmount,
    bookingId: booking.id,
    offerTitle: offer?.title ?? 'Skill Session',
    createdAt: now,
  };

  state.ledger.push(ledgerEntry);
  saveState(state);

  return {
    ok: true,
    booking,
    slot,
    ledgerEntry,
    refundAmount,
    balance: computeBalanceFromLedger(state.ledger, learnerId),
  };
}

export function completeBooking(
  mentorId: string,
  bookingId: string
): EngineResult<{
  booking: Booking;
  ledgerEntry: LedgerEntry;
  mentorBalance: number;
}> {
  const state = loadState();
  const now = Date.now();

  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, error: 'Booking not found.' };
  }

  if (booking.mentorId !== mentorId) {
    return {
      ok: false,
      error: 'Only the mentor of this offer can mark it as completed.',
    };
  }

  if (booking.status === 'Cancelled') {
    return {
      ok: false,
      error: 'A cancelled session cannot be marked as completed.',
    };
  }

  if (booking.status === 'Completed') {
    return {
      ok: false,
      error: 'Already completed.',
    };
  }

  const slot = state.slots.find((s) => s.id === booking.slotId);
  if (!slot) {
    return { ok: false, error: 'Time slot not found.' };
  }

  if (now < slot.start) {
    return {
      ok: false,
      error: 'You can mark a session completed only after its start time.',
    };
  }

  const offer = state.offers.find((o) => o.id === booking.offerId);

  booking.status = 'Completed';

  const existingLedgerIds = new Set(state.ledger.map((e) => e.id));
  const ledgerEntry: LedgerEntry = {
    id: generateUniqueId('led', existingLedgerIds),
    memberId: mentorId,
    type: 'Earning',
    amount: booking.cost,
    bookingId: booking.id,
    offerTitle: offer?.title ?? 'Skill Session',
    createdAt: now,
  };

  state.ledger.push(ledgerEntry);
  saveState(state);

  return {
    ok: true,
    booking,
    ledgerEntry,
    mentorBalance: computeBalanceFromLedger(state.ledger, mentorId),
  };
}

export function rateBooking(
  learnerId: string,
  bookingId: string,
  stars: number
): EngineResult<{
  rating: Rating;
  offerAverage: number;
  offerRatingCount: number;
}> {
  const state = loadState();

  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, error: 'Booking not found.' };
  }

  if (booking.learnerId !== learnerId) {
    return {
      ok: false,
      error: 'Only the learner of this session can rate it.',
    };
  }

  if (booking.status !== 'Completed') {
    return {
      ok: false,
      error: 'Only completed sessions can be rated.',
    };
  }

  if (state.ratings.some((r) => r.bookingId === bookingId)) {
    return {
      ok: false,
      error: 'You have already rated this session.',
    };
  }

  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    return {
      ok: false,
      error: 'Rating must be a whole number from 1 to 5.',
    };
  }

  const rating: Rating = {
    bookingId,
    offerId: booking.offerId,
    learnerId,
    stars,
  };

  state.ratings.push(rating);
  saveState(state);

  const offerRatings = state.ratings.filter((r) => r.offerId === booking.offerId);
  const sum = offerRatings.reduce((acc, r) => acc + r.stars, 0);

  return {
    ok: true,
    rating,
    offerAverage: Number((sum / offerRatings.length).toFixed(2)),
    offerRatingCount: offerRatings.length,
  };
}

export function createOffer(
  mentorId: string,
  data: CreateOfferInput
): EngineResult<{
  offer: Offer;
  slots: Slot[];
}> {
  const state = loadState();
  const now = Date.now();

  const mentor = state.members.find((m) => m.id === mentorId);
  if (!mentor) {
    return { ok: false, error: 'Mentor not found.' };
  }

  const title = typeof data.title === 'string' ? data.title.trim() : '';
  if (title.length < 3) {
    return {
      ok: false,
      error: 'Offer title must be at least 3 characters long.',
    };
  }

  const category = typeof data.category === 'string' ? data.category.trim() : '';
  if (!category) {
    return {
      ok: false,
      error: 'Please specify a valid category.',
    };
  }

  if (!VALID_LEVELS.has(data.level)) {
    return {
      ok: false,
      error: 'Level must be Beginner, Intermediate, or Advanced.',
    };
  }

  if (!VALID_DURATIONS.has(data.duration)) {
    return {
      ok: false,
      error: 'Duration must be 30 or 60 minutes.',
    };
  }

  if (!Number.isInteger(data.cost) || data.cost < 1 || data.cost > 5) {
    return {
      ok: false,
      error: 'Cost must be a whole number between 1 and 5.',
    };
  }

  if (!Array.isArray(data.slots) || data.slots.length === 0) {
    return {
      ok: false,
      error: 'Add at least one time slot.',
    };
  }

  const durationMs = data.duration * 60 * 1000;
  const normalizedSlots: Array<{ start: number; end: number }> = [];

  for (const inputSlot of data.slots) {
    if (!inputSlot || !Number.isFinite(inputSlot.start)) {
      return {
        ok: false,
        error: 'Each time slot must have a valid start timestamp.',
      };
    }

    const start = inputSlot.start;
    const end =
      inputSlot.end !== undefined ? inputSlot.end : start + durationMs;

    if (!Number.isFinite(end) || end <= start) {
      return {
        ok: false,
        error: 'Slot end time must be after start time.',
      };
    }

    if (end - start !== durationMs) {
      return {
        ok: false,
        error: `Each slot must match the offer duration of ${data.duration} minutes.`,
      };
    }

    if (start <= now) {
      return {
        ok: false,
        error: 'Time slots cannot be in the past.',
      };
    }

    normalizedSlots.push({ start, end });
  }

  // Sort to check duplicates and overlaps cleanly (back-to-back allowed)
  const sortedSlots = [...normalizedSlots].sort((a, b) => a.start - b.start);
  for (let i = 1; i < sortedSlots.length; i++) {
    const prev = sortedSlots[i - 1];
    const curr = sortedSlots[i];
    if (curr.start === prev.start && curr.end === prev.end) {
      return {
        ok: false,
        error: 'Duplicate time slots are not allowed.',
      };
    }
    if (curr.start < prev.end) {
      return {
        ok: false,
        error: 'Time slots within the same offer cannot overlap.',
      };
    }
  }

  const existingOfferIds = new Set(state.offers.map((o) => o.id));
  const offerId = generateUniqueId('off', existingOfferIds);

  const offer: Offer = {
    id: offerId,
    title,
    mentorId,
    category,
    level: data.level,
    duration: data.duration,
    cost: data.cost,
  };

  const existingSlotIds = new Set(state.slots.map((s) => s.id));
  const createdSlots: Slot[] = normalizedSlots.map((s) => {
    const slotId = generateUniqueId('slot', existingSlotIds);
    existingSlotIds.add(slotId);
    return {
      id: slotId,
      offerId,
      start: s.start,
      end: s.end,
      bookedBy: null,
      bookingId: null,
    };
  });

  state.offers.push(offer);
  state.slots.push(...createdSlots);
  saveState(state);

  return {
    ok: true,
    offer,
    slots: createdSlots,
  };
}

export function resetDemo(): EngineResult<{ state: SkillSwapState }> {
  const freshState = createSeedState(Date.now());
  saveState(freshState);
  return {
    ok: true,
    state: freshState,
  };
}
