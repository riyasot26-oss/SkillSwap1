import type {
  Booking,
  LedgerEntry,
  Member,
  Offer,
  OfferDuration,
  Rating,
  SkillSwapState,
  Slot,
} from './types.ts';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

function makeFutureSlotTime(
  baseNow: number,
  dayOffset: number,
  hour: number,
  minute: number,
  duration: OfferDuration
): { start: number; end: number } {
  const date = new Date(baseNow + dayOffset * DAY_MS);
  date.setHours(hour, minute, 0, 0);
  const start = date.getTime();
  return {
    start,
    end: start + duration * MINUTE_MS,
  };
}

function makePastSlotTime(
  baseNow: number,
  daysAgo: number,
  hour: number,
  minute: number,
  duration: OfferDuration
): { start: number; end: number } {
  const date = new Date(baseNow - daysAgo * DAY_MS);
  date.setHours(hour, minute, 0, 0);
  const start = date.getTime();
  return {
    start,
    end: start + duration * MINUTE_MS,
  };
}

export function createSeedState(now: number = Date.now()): SkillSwapState {
  const members: Member[] = [
    { id: 'm1', name: 'Aarav Sharma' },
    { id: 'm2', name: 'Diya Patel' },
    { id: 'm3', name: 'Kabir Singh' },
    { id: 'm4', name: 'Meera Iyer' },
    { id: 'm5', name: 'Rohan Das' },
  ];

  const offers: Offer[] = [
    // Aarav Sharma (m1) - 3 offers
    {
      id: 'off-1',
      title: 'TypeScript Type Gymnastics',
      mentorId: 'm1',
      category: 'Programming',
      level: 'Intermediate',
      duration: 60,
      cost: 3,
    },
    {
      id: 'off-2',
      title: 'React Performance & Profiling',
      mentorId: 'm1',
      category: 'Programming',
      level: 'Advanced',
      duration: 60,
      cost: 4,
    },
    {
      id: 'off-3',
      title: 'Git Workflows for Teams',
      mentorId: 'm1',
      category: 'Productivity',
      level: 'Beginner',
      duration: 30,
      cost: 2,
    },

    // Diya Patel (m2) - 3 offers
    {
      id: 'off-4',
      title: 'Figma Design Systems 101',
      mentorId: 'm2',
      category: 'Design',
      level: 'Beginner',
      duration: 60,
      cost: 3,
    },
    {
      id: 'off-5',
      title: 'Accessible UI & Color Contrast',
      mentorId: 'm2',
      category: 'Design',
      level: 'Intermediate',
      duration: 60,
      cost: 2,
    },
    {
      id: 'off-6',
      title: 'Visual Storytelling for Decks',
      mentorId: 'm2',
      category: 'Productivity',
      level: 'Intermediate',
      duration: 60,
      cost: 3,
    },

    // Kabir Singh (m3) - 3 offers
    {
      id: 'off-7',
      title: 'Acoustic Guitar Fingerpicking',
      mentorId: 'm3',
      category: 'Music',
      level: 'Beginner',
      duration: 60,
      cost: 3,
    },
    {
      id: 'off-8',
      title: 'Music Theory & Chord Progressions',
      mentorId: 'm3',
      category: 'Music',
      level: 'Intermediate',
      duration: 30,
      cost: 2,
    },
    {
      id: 'off-9',
      title: 'Ableton Live Beat Making',
      mentorId: 'm3',
      category: 'Music',
      level: 'Advanced',
      duration: 60,
      cost: 5,
    },

    // Meera Iyer (m4) - 3 offers
    {
      id: 'off-10',
      title: 'Conversational Spanish Basics',
      mentorId: 'm4',
      category: 'Languages',
      level: 'Beginner',
      duration: 30,
      cost: 2,
    },
    {
      id: 'off-11',
      title: 'Japanese Hiragana & Travel Phrases',
      mentorId: 'm4',
      category: 'Languages',
      level: 'Beginner',
      duration: 60,
      cost: 3,
    },
    {
      id: 'off-12',
      title: 'Academic Writing & Paper Structure',
      mentorId: 'm4',
      category: 'Academics',
      level: 'Advanced',
      duration: 60,
      cost: 4,
    },

    // Rohan Das (m5) - 3 offers
    {
      id: 'off-13',
      title: 'Calculus & Linear Algebra Prep',
      mentorId: 'm5',
      category: 'Academics',
      level: 'Intermediate',
      duration: 60,
      cost: 3,
    },
    {
      id: 'off-14',
      title: 'Python Data Analysis with Pandas',
      mentorId: 'm5',
      category: 'Programming',
      level: 'Intermediate',
      duration: 60,
      cost: 4,
    },
    {
      id: 'off-15',
      title: 'Notion Second Brain Setup',
      mentorId: 'm5',
      category: 'Productivity',
      level: 'Beginner',
      duration: 30,
      cost: 1,
    },
  ];

  const slots: Slot[] = [];
  const bookings: Booking[] = [];
  const ledger: LedgerEntry[] = [];
  const ratings: Rating[] = [];

  let slotSeq = 1;
  let ledgerSeq = 1;

  const pushSlot = (
    offerId: string,
    start: number,
    end: number,
    bookedBy: string | null = null,
    bookingId: string | null = null
  ): Slot => {
    const slot: Slot = {
      id: `slot-${slotSeq++}`,
      offerId,
      start,
      end,
      bookedBy,
      bookingId,
    };
    slots.push(slot);
    return slot;
  };

  const offerMap = new Map(offers.map((o) => [o.id, o]));

  const addSeedBooking = (params: {
    bookingId: string;
    offerId: string;
    start: number;
    end: number;
    learnerId: string;
    status: 'Booked' | 'Completed';
    createdAt: number;
    stars?: number;
  }) => {
    const offer = offerMap.get(params.offerId)!;
    const slot = pushSlot(
      params.offerId,
      params.start,
      params.end,
      params.learnerId,
      params.bookingId
    );
    bookings.push({
      id: params.bookingId,
      offerId: offer.id,
      slotId: slot.id,
      learnerId: params.learnerId,
      mentorId: offer.mentorId,
      cost: offer.cost,
      status: params.status,
      createdAt: params.createdAt,
    });
    ledger.push({
      id: `led-${ledgerSeq++}`,
      memberId: params.learnerId,
      type: 'Booking',
      amount: -offer.cost,
      bookingId: params.bookingId,
      offerTitle: offer.title,
      createdAt: params.createdAt,
    });
    if (params.status === 'Completed') {
      ledger.push({
        id: `led-${ledgerSeq++}`,
        memberId: offer.mentorId,
        type: 'Earning',
        amount: offer.cost,
        bookingId: params.bookingId,
        offerTitle: offer.title,
        createdAt: params.end,
      });
    }
    if (params.stars !== undefined) {
      ratings.push({
        bookingId: params.bookingId,
        offerId: offer.id,
        learnerId: params.learnerId,
        stars: params.stars,
      });
    }
  };

  // off-1: TypeScript Type Gymnastics (60m, cost 3) - 4 available slots
  for (const [d, h, m] of [
    [1, 10, 0],
    [2, 11, 0],
    [4, 15, 0],
    [5, 16, 0],
  ] as const) {
    const t = makeFutureSlotTime(now, d, h, m, 60);
    pushSlot('off-1', t.start, t.end);
  }

  // off-2: React Performance & Profiling (60m, cost 4)
  // Includes 1st slot ~1h30m from now (for 50% refund testing) + 3 future slots
  pushSlot('off-2', now + 90 * MINUTE_MS, now + 150 * MINUTE_MS);
  for (const [d, h, m] of [
    [1, 14, 0], // overlaps with off-4 (14:00), off-5 (14:30), off-14 (14:00)
    [3, 11, 0],
    [5, 17, 0],
  ] as const) {
    const t = makeFutureSlotTime(now, d, h, m, 60);
    pushSlot('off-2', t.start, t.end);
  }

  // off-3: Git Workflows for Teams (30m, cost 2) - FULLY BOOKED OFFER (3/3 slots taken)
  {
    const s1 = makeFutureSlotTime(now, 1, 10, 0, 30);
    addSeedBooking({
      bookingId: 'BK-SEED-0001',
      offerId: 'off-3',
      start: s1.start,
      end: s1.end,
      learnerId: 'm2',
      status: 'Booked',
      createdAt: now - 3 * HOUR_MS,
    });
    const s2 = makeFutureSlotTime(now, 2, 15, 0, 30);
    addSeedBooking({
      bookingId: 'BK-SEED-0002',
      offerId: 'off-3',
      start: s2.start,
      end: s2.end,
      learnerId: 'm3',
      status: 'Booked',
      createdAt: now - 2 * HOUR_MS,
    });
    const s3 = makeFutureSlotTime(now, 4, 11, 0, 30);
    addSeedBooking({
      bookingId: 'BK-SEED-0003',
      offerId: 'off-3',
      start: s3.start,
      end: s3.end,
      learnerId: 'm4',
      status: 'Booked',
      createdAt: now - 1 * HOUR_MS,
    });
  }

  // off-4: Figma Design Systems 101 (60m, cost 3)
  // Includes 2nd slot ~1h30m from now (for 50% refund testing) + 3 future slots
  pushSlot('off-4', now + 90 * MINUTE_MS, now + 150 * MINUTE_MS);
  for (const [d, h, m] of [
    [1, 14, 0], // overlaps with off-2 and off-14
    [2, 16, 0],
    [6, 10, 0],
  ] as const) {
    const t = makeFutureSlotTime(now, d, h, m, 60);
    pushSlot('off-4', t.start, t.end);
  }

  // off-5: Accessible UI & Color Contrast (60m, cost 2)
  // Includes 1 Booked session that started 30 minutes ago (mentor m2 can Mark Completed)
  addSeedBooking({
    bookingId: 'BK-SEED-0004',
    offerId: 'off-5',
    start: now - 30 * MINUTE_MS,
    end: now + 30 * MINUTE_MS,
    learnerId: 'm5',
    status: 'Booked',
    createdAt: now - 5 * HOUR_MS,
  });
  for (const [d, h, m] of [
    [1, 14, 30], // overlaps with off-2 / off-4 / off-14 (14:00-15:00)
    [3, 12, 0],
    [5, 15, 0],
  ] as const) {
    const t = makeFutureSlotTime(now, d, h, m, 60);
    pushSlot('off-5', t.start, t.end);
  }

  // off-6: Visual Storytelling for Decks (60m, cost 3)
  // Includes 1 Completed UNRATED session (learner m1 can rate it)
  {
    const past = makePastSlotTime(now, 1, 11, 0, 60);
    addSeedBooking({
      bookingId: 'BK-SEED-0005',
      offerId: 'off-6',
      start: past.start,
      end: past.end,
      learnerId: 'm1',
      status: 'Completed',
      createdAt: past.start - DAY_MS,
    });
  }
  for (const [d, h, m] of [
    [2, 11, 0],
    [4, 16, 0],
    [6, 14, 0],
  ] as const) {
    const t = makeFutureSlotTime(now, d, h, m, 60);
    pushSlot('off-6', t.start, t.end);
  }

  // off-7: Acoustic Guitar Fingerpicking (60m, cost 3) - includes 1 Completed & Rated (5 stars)
  {
    const past = makePastSlotTime(now, 2, 16, 0, 60);
    addSeedBooking({
      bookingId: 'BK-SEED-0006',
      offerId: 'off-7',
      start: past.start,
      end: past.end,
      learnerId: 'm4',
      status: 'Completed',
      createdAt: past.start - DAY_MS,
      stars: 5,
    });
  }
  for (const [d, h, m] of [
    [1, 18, 0],
    [3, 18, 0],
    [5, 18, 0],
  ] as const) {
    const t = makeFutureSlotTime(now, d, h, m, 60);
    pushSlot('off-7', t.start, t.end);
  }

  // off-8: Music Theory & Chord Progressions (30m, cost 2)
  for (const [d, h, m] of [
    [1, 18, 30], // overlaps with off-7 day +1 18:00-19:00
    [2, 17, 0],
    [4, 18, 0],
  ] as const) {
    const t = makeFutureSlotTime(now, d, h, m, 30);
    pushSlot('off-8', t.start, t.end);
  }

  // off-9: Ableton Live Beat Making (60m, cost 5)
  for (const [d, h, m] of [
    [2, 19, 0],
    [4, 19, 0],
    [6, 19, 0],
  ] as const) {
    const t = makeFutureSlotTime(now, d, h, m, 60);
    pushSlot('off-9', t.start, t.end);
  }

  // off-10: Conversational Spanish Basics (30m, cost 2) - includes 1 Completed & Rated (4 stars)
  {
    const past = makePastSlotTime(now, 2, 10, 0, 30);
    addSeedBooking({
      bookingId: 'BK-SEED-0007',
      offerId: 'off-10',
      start: past.start,
      end: past.end,
      learnerId: 'm2',
      status: 'Completed',
      createdAt: past.start - DAY_MS,
      stars: 4,
    });
  }
  for (const [d, h, m] of [
    [1, 9, 0],
    [3, 9, 0],
    [5, 9, 0],
  ] as const) {
    const t = makeFutureSlotTime(now, d, h, m, 30);
    pushSlot('off-10', t.start, t.end);
  }

  // off-11: Japanese Hiragana & Travel Phrases (60m, cost 3)
  for (const [d, h, m] of [
    [2, 10, 0],
    [4, 10, 0],
    [6, 11, 0],
  ] as const) {
    const t = makeFutureSlotTime(now, d, h, m, 60);
    pushSlot('off-11', t.start, t.end);
  }

  // off-12: Academic Writing & Paper Structure (60m, cost 4) - includes 1 Completed & Rated (5 stars)
  {
    const past = makePastSlotTime(now, 3, 15, 0, 60);
    addSeedBooking({
      bookingId: 'BK-SEED-0008',
      offerId: 'off-12',
      start: past.start,
      end: past.end,
      learnerId: 'm3',
      status: 'Completed',
      createdAt: past.start - DAY_MS,
      stars: 5,
    });
  }
  for (const [d, h, m] of [
    [1, 15, 0],
    [3, 15, 0],
    [5, 14, 0],
  ] as const) {
    const t = makeFutureSlotTime(now, d, h, m, 60);
    pushSlot('off-12', t.start, t.end);
  }

  // off-13: Calculus & Linear Algebra Prep (60m, cost 3) - includes 1 Completed & Rated (4 stars)
  {
    const past = makePastSlotTime(now, 3, 13, 0, 60);
    addSeedBooking({
      bookingId: 'BK-SEED-0009',
      offerId: 'off-13',
      start: past.start,
      end: past.end,
      learnerId: 'm1',
      status: 'Completed',
      createdAt: past.start - DAY_MS,
      stars: 4,
    });
  }
  for (const [d, h, m] of [
    [1, 11, 0],
    [3, 13, 0],
    [6, 16, 0],
  ] as const) {
    const t = makeFutureSlotTime(now, d, h, m, 60);
    pushSlot('off-13', t.start, t.end);
  }

  // off-14: Python Data Analysis with Pandas (60m, cost 4)
  for (const [d, h, m] of [
    [1, 14, 0], // overlaps with off-2 and off-4
    [2, 14, 0],
    [4, 14, 0],
  ] as const) {
    const t = makeFutureSlotTime(now, d, h, m, 60);
    pushSlot('off-14', t.start, t.end);
  }

  // off-15: Notion Second Brain Setup (30m, cost 1)
  for (const [d, h, m] of [
    [1, 16, 0],
    [2, 12, 0],
    [4, 12, 0],
    [5, 12, 0],
  ] as const) {
    const t = makeFutureSlotTime(now, d, h, m, 30);
    pushSlot('off-15', t.start, t.end);
  }

  return {
    members,
    offers,
    slots,
    bookings,
    ledger,
    ratings,
  };
}
