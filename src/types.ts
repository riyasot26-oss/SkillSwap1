export type OfferLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type OfferDuration = 30 | 60;
export type BookingStatus = 'Booked' | 'Completed' | 'Cancelled';
export type LedgerEntryType = 'Booking' | 'Refund' | 'Earning';

export interface Member {
  id: string;
  name: string;
}

export interface Offer {
  id: string;
  title: string;
  mentorId: string;
  category: string;
  level: OfferLevel;
  duration: OfferDuration;
  cost: number; // integer 1-5
}

export interface Slot {
  id: string;
  offerId: string;
  start: number; // ms timestamp
  end: number; // ms timestamp
  bookedBy: string | null;
  bookingId: string | null;
}

export interface Booking {
  id: string;
  offerId: string;
  slotId: string;
  learnerId: string;
  mentorId: string;
  cost: number;
  status: BookingStatus;
  createdAt: number;
}

export interface LedgerEntry {
  id: string;
  memberId: string;
  type: LedgerEntryType;
  amount: number; // signed integer
  bookingId: string;
  offerTitle: string;
  createdAt: number;
}

export interface Rating {
  bookingId: string;
  offerId: string;
  learnerId: string;
  stars: number; // 1-5
}

export interface SkillSwapState {
  members: Member[];
  offers: Offer[];
  slots: Slot[];
  bookings: Booking[];
  ledger: LedgerEntry[];
  ratings: Rating[];
}

export interface CreateOfferSlotInput {
  start: number;
  end?: number;
}

export interface CreateOfferInput {
  title: string;
  category: string;
  level: OfferLevel;
  duration: OfferDuration;
  cost: number;
  slots: CreateOfferSlotInput[];
}

export type EngineResult<T = Record<string, never>> =
  | ({ ok: true } & T)
  | { ok: false; error: string };
