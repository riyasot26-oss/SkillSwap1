import {
  bookSlot,
  cancelBooking,
  completeBooking,
  createOffer,
  getBalance,
  getOfferAverageRating,
  getState,
  INITIAL_CREDITS,
  rateBooking,
  resetDemo,
} from './engine.ts';

export interface SelfCheckResult {
  name: string;
  passed: boolean;
  detail: string;
}

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

export function runSelfCheck(): {
  allPassed: boolean;
  results: SelfCheckResult[];
} {
  const results: SelfCheckResult[] = [];

  const runScenario = (name: string, fn: () => string) => {
    try {
      const detail = fn();
      results.push({ name, passed: true, detail });
    } catch (err) {
      results.push({
        name,
        passed: false,
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  // Sanity check on seed data reconciliation
  runScenario('0. Seed state & wallet reconciliation', () => {
    const reset = resetDemo();
    assert(reset.ok, 'resetDemo should succeed');
    const state = getState();
    assert(state.members.length === 5, `Expected 5 members, got ${state.members.length}`);
    assert(state.offers.length >= 14, `Expected 14+ offers, got ${state.offers.length}`);
    for (const member of state.members) {
      const ledgerSum = state.ledger
        .filter((e) => e.memberId === member.id)
        .reduce((acc, e) => acc + e.amount, 0);
      assert(
        getBalance(member.id) === INITIAL_CREDITS + ledgerSum,
        `Balance mismatch for ${member.id}`
      );
    }
    const off3Slots = state.slots.filter((s) => s.offerId === 'off-3');
    assert(
      off3Slots.length > 0 && off3Slots.every((s) => s.bookedBy !== null),
      'off-3 should be fully booked'
    );
    return `${state.members.length} members, ${state.offers.length} offers, ${state.slots.length} slots reconciled.`;
  });

  // 1. book ok
  runScenario('1. book ok', () => {
    resetDemo();
    const state = getState();
    const targetSlot = state.slots.find(
      (s) => s.offerId === 'off-4' && s.bookedBy === null && s.start - Date.now() > 3 * 3600_000
    );
    assert(Boolean(targetSlot), 'Expected future available slot on off-4');
    const beforeBal = getBalance('m1');
    const res = bookSlot('m1', targetSlot!.id);
    assert(res.ok, res.ok ? '' : res.error);
    if (res.ok) {
      assert(/^BK-\d{8}-[A-Z0-9]{4}$/.test(res.booking.id), `Invalid booking ID: ${res.booking.id}`);
      assert(res.slot.bookedBy === 'm1', 'Slot should be marked bookedBy m1');
      assert(getBalance('m1') === beforeBal - 3, 'Balance should decrease by cost (3)');
      return `Booked ${res.booking.id}, balance ${beforeBal} -> ${getBalance('m1')}`;
    }
    return '';
  });

  // 2. not enough credits
  runScenario('2. not enough credits', () => {
    resetDemo();
    const state = getState();
    // m1 has balance 4; off-9 costs 5
    const expensiveSlot = state.slots.find((s) => s.offerId === 'off-9' && s.bookedBy === null);
    assert(Boolean(expensiveSlot), 'Expected available slot on off-9');
    const res = bookSlot('m1', expensiveSlot!.id);
    assert(!res.ok, 'Expected booking to fail due to insufficient credits');
    if (!res.ok) {
      assert(
        res.error === 'Not enough credits: this session costs 5 but your balance is 4.',
        `Unexpected error: ${res.error}`
      );
      return res.error;
    }
    return '';
  });

  // 3. own offer
  runScenario('3. own offer', () => {
    resetDemo();
    const state = getState();
    const ownSlot = state.slots.find((s) => s.offerId === 'off-1' && s.bookedBy === null);
    assert(Boolean(ownSlot), 'Expected slot on off-1');
    const res = bookSlot('m1', ownSlot!.id);
    assert(!res.ok, 'Expected own offer booking to fail');
    if (!res.ok) {
      assert(res.error === 'You cannot book your own offer.', `Unexpected error: ${res.error}`);
      return res.error;
    }
    return '';
  });

  // 4. taken slot
  runScenario('4. taken slot', () => {
    resetDemo();
    const state = getState();
    const takenSlot = state.slots.find((s) => s.offerId === 'off-3' && s.bookedBy !== null);
    assert(Boolean(takenSlot), 'Expected taken slot on off-3');
    const res = bookSlot('m5', takenSlot!.id);
    assert(!res.ok, 'Expected taken slot booking to fail');
    if (!res.ok) {
      assert(
        res.error === 'This slot is already taken. Please choose another slot.',
        `Unexpected error: ${res.error}`
      );
      return res.error;
    }
    return '';
  });

  // 5. 4th booking
  runScenario('5. 4th booking', () => {
    resetDemo();
    const state = getState();
    // m4 already has 1 active booking (BK-SEED-0003) and balance 11
    const cheapSlots = state.slots.filter((s) => s.offerId === 'off-15' && s.bookedBy === null);
    assert(cheapSlots.length >= 3, 'Expected at least 3 free slots on off-15');
    const b2 = bookSlot('m4', cheapSlots[0].id);
    assert(b2.ok, b2.ok ? '' : b2.error);
    const b3 = bookSlot('m4', cheapSlots[1].id);
    assert(b3.ok, b3.ok ? '' : b3.error);
    const b4 = bookSlot('m4', cheapSlots[2].id);
    assert(!b4.ok, 'Expected 4th active booking to be rejected');
    if (!b4.ok) {
      assert(
        b4.error === 'Booking limit reached: you can have at most 3 active bookings.',
        `Unexpected error: ${b4.error}`
      );
      return b4.error;
    }
    return '';
  });

  // 6. overlap (and back-to-back allowed)
  runScenario('6. overlap', () => {
    resetDemo();
    const state = getState();
    const slotA = state.slots.find(
      (s) => s.offerId === 'off-2' && s.bookedBy === null && s.start - Date.now() > 3 * 3600_000
    );
    assert(Boolean(slotA), 'Expected future slot on off-2');
    const first = bookSlot('m4', slotA!.id);
    assert(first.ok, first.ok ? '' : first.error);

    // Find overlapping slot on off-5 (14:30 same day)
    const overlappingSlot = state.slots.find(
      (s) =>
        s.offerId === 'off-5' &&
        s.bookedBy === null &&
        s.start < slotA!.end &&
        s.end > slotA!.start
    );
    assert(Boolean(overlappingSlot), 'Expected overlapping slot on off-5');
    const conflict = bookSlot('m4', overlappingSlot!.id);
    assert(!conflict.ok, 'Expected overlap booking to fail');
    if (!conflict.ok) {
      assert(
        conflict.error === 'Time conflict: you already have a session that overlaps this time.',
        `Unexpected error: ${conflict.error}`
      );
    }

    // Verify back-to-back is allowed via a freshly created offer starting right at slotA.end
    const backToBackOffer = createOffer('m2', {
      title: 'Back-to-Back Check',
      category: 'Design',
      level: 'Beginner',
      duration: 30,
      cost: 1,
      slots: [{ start: slotA!.end }],
    });
    assert(backToBackOffer.ok, backToBackOffer.ok ? '' : backToBackOffer.error);
    if (backToBackOffer.ok) {
      const b2bRes = bookSlot('m4', backToBackOffer.slots[0].id);
      assert(b2bRes.ok, b2bRes.ok ? '' : b2bRes.error);
    }

    return 'Overlap blocked; back-to-back allowed.';
  });

  // 7. full refund
  runScenario('7. full refund', () => {
    resetDemo();
    const state = getState();
    const futureSlot = state.slots.find(
      (s) => s.offerId === 'off-4' && s.bookedBy === null && s.start - Date.now() > 3 * 3600_000
    );
    assert(Boolean(futureSlot), 'Expected future slot >2h away on off-4');
    const booked = bookSlot('m1', futureSlot!.id);
    assert(booked.ok, booked.ok ? '' : booked.error);
    if (booked.ok) {
      const cancelled = cancelBooking('m1', booked.booking.id);
      assert(cancelled.ok, cancelled.ok ? '' : cancelled.error);
      if (cancelled.ok) {
        assert(cancelled.refundAmount === 3, `Expected full refund 3, got ${cancelled.refundAmount}`);
        assert(getBalance('m1') === 4, 'Balance should return to 4');
        assert(cancelled.slot.bookedBy === null, 'Slot should be freed');
        return `Full refund ${cancelled.refundAmount} credited; slot freed.`;
      }
    }
    return '';
  });

  // 8. 50% refund
  runScenario('8. 50% refund', () => {
    resetDemo();
    const state = getState();
    const nearSlot = state.slots.find(
      (s) =>
        s.offerId === 'off-4' &&
        s.bookedBy === null &&
        s.start > Date.now() &&
        s.start - Date.now() < 2 * 3600_000
    );
    assert(Boolean(nearSlot), 'Expected ~1h30m slot on off-4');
    const booked = bookSlot('m1', nearSlot!.id);
    assert(booked.ok, booked.ok ? '' : booked.error);
    if (booked.ok) {
      const cancelled = cancelBooking('m1', booked.booking.id);
      assert(cancelled.ok, cancelled.ok ? '' : cancelled.error);
      if (cancelled.ok) {
        // off-4 costs 3 -> Math.floor(3 / 2) = 1
        assert(cancelled.refundAmount === 1, `Expected 50% refund 1, got ${cancelled.refundAmount}`);
        assert(getBalance('m1') === 2, `Expected balance 2, got ${getBalance('m1')}`);
        return `50% refund (${cancelled.refundAmount} of 3) recorded.`;
      }
    }
    return '';
  });

  // 9. cancel completed blocked
  runScenario('9. cancel completed blocked', () => {
    resetDemo();
    const res = cancelBooking('m1', 'BK-SEED-0005');
    assert(!res.ok, 'Expected cancelling a completed session to fail');
    if (!res.ok) {
      assert(
        res.error === 'Only sessions with status Booked can be cancelled.',
        `Unexpected error: ${res.error}`
      );
      return res.error;
    }
    return '';
  });

  // 10. complete before start blocked
  runScenario('10. complete before start blocked', () => {
    resetDemo();
    const res = completeBooking('m1', 'BK-SEED-0001');
    assert(!res.ok, 'Expected completing a future session to fail');
    if (!res.ok) {
      assert(
        res.error === 'You can mark a session completed only after its start time.',
        `Unexpected error: ${res.error}`
      );
      return res.error;
    }
    return '';
  });

  // 11. complete after start works
  runScenario('11. complete after start works', () => {
    resetDemo();
    const beforeBal = getBalance('m2');
    const res = completeBooking('m2', 'BK-SEED-0004');
    assert(res.ok, res.ok ? '' : res.error);
    if (res.ok) {
      assert(res.booking.status === 'Completed', 'Booking should be Completed');
      assert(getBalance('m2') === beforeBal + 2, 'Mentor m2 should earn +2 credits');
      return `Completed BK-SEED-0004; mentor balance ${beforeBal} -> ${getBalance('m2')}`;
    }
    return '';
  });

  // 12. rate twice blocked
  runScenario('12. rate twice blocked', () => {
    resetDemo();
    const first = rateBooking('m1', 'BK-SEED-0005', 5);
    assert(first.ok, first.ok ? '' : first.error);
    const avg = getOfferAverageRating('off-6');
    assert(avg.average === 5 && avg.count === 1, 'Offer average should update to 5 (1 rating)');
    const second = rateBooking('m1', 'BK-SEED-0005', 4);
    assert(!second.ok, 'Expected second rating to be blocked');
    if (!second.ok) {
      assert(
        second.error === 'You have already rated this session.',
        `Unexpected error: ${second.error}`
      );
      return second.error;
    }
    return '';
  });

  // 13. offer with no slot rejected
  runScenario('13. offer with no slot rejected', () => {
    resetDemo();
    const res = createOffer('m1', {
      title: 'Clean Architecture Workshop',
      category: 'Programming',
      level: 'Intermediate',
      duration: 60,
      cost: 3,
      slots: [],
    });
    assert(!res.ok, 'Expected offer with no slots to be rejected');
    if (!res.ok) {
      assert(res.error === 'Add at least one time slot.', `Unexpected error: ${res.error}`);
      return res.error;
    }
    return '';
  });

  return {
    allPassed: results.every((r) => r.passed),
    results,
  };
}

// Allow direct execution in Node via `npx tsx src/selfCheck.ts`
if (typeof window === 'undefined') {
  const { allPassed, results } = runSelfCheck();
  for (const r of results) {
    const icon = r.passed ? 'PASS' : 'FAIL';
    console.log(`[${icon}] ${r.name}: ${r.detail}`);
  }
  resetDemo();
  if (!allPassed) {
    process.exitCode = 1;
  }
}
