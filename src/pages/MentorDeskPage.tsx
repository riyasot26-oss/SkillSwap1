import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { useSkillSwap } from '../context/SkillSwapContext.tsx';
import type {
  Booking,
  BookingStatus,
  OfferDuration,
  OfferLevel,
  Slot,
} from '../engine.ts';
import { formatSlotRange } from '../utils/formatters.ts';

const CATEGORIES = [
  'Programming',
  'Design',
  'Music',
  'Languages',
  'Academics',
  'Productivity',
] as const;

const LEVELS: OfferLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

const STATUS_BADGE_STYLES: Record<BookingStatus, string> = {
  Booked:
    'border-teal-200 bg-teal-50 text-teal-900 dark:border-teal-800 dark:bg-teal-950/70 dark:text-teal-200',
  Completed:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  Cancelled:
    'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

function toDateTimeLocalValue(timestamp: number): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function getDefaultSlotValue(offsetHours = 24): string {
  const d = new Date(Date.now() + offsetHours * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  return toDateTimeLocalValue(d.getTime());
}

interface MentorBookingRow {
  booking: Booking;
  learnerName: string;
  offerTitle: string;
  slot: Slot | null;
}

export function MentorDeskPage() {
  const {
    state,
    activeMember,
    activeMemberId,
    createOffer,
    completeBooking,
    getOfferRating,
  } = useSkillSwap();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [level, setLevel] = useState<OfferLevel>('Beginner');
  const [duration, setDuration] = useState<OfferDuration>(60);
  const [costInput, setCostInput] = useState<string>('2');
  const [slotInputs, setSlotInputs] = useState<string[]>(() => [getDefaultSlotValue(24)]);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [bookingActionError, setBookingActionError] = useState<string | null>(null);

  const now = Date.now();

  const myOffers = useMemo(() => {
    return state.offers
      .filter((o) => o.mentorId === activeMemberId)
      .map((offer) => {
        const offerSlots = state.slots.filter((s) => s.offerId === offer.id);
        const openSlotsCount = offerSlots.filter(
          (s) => s.start > now && s.bookedBy === null && s.bookingId === null
        ).length;
        const bookedSlotsCount = offerSlots.filter(
          (s) => s.bookedBy !== null || s.bookingId !== null
        ).length;
        const rating = getOfferRating(offer.id);
        return {
          offer,
          openSlotsCount,
          bookedSlotsCount,
          rating,
        };
      });
  }, [state.offers, state.slots, activeMemberId, getOfferRating, now]);

  const bookingsOnMyOffers = useMemo<MentorBookingRow[]>(() => {
    const memberMap = new Map(state.members.map((m) => [m.id, m]));
    const offerMap = new Map(state.offers.map((o) => [o.id, o]));
    const slotMap = new Map(state.slots.map((s) => [s.id, s]));

    return state.bookings
      .filter((b) => b.mentorId === activeMemberId)
      .map((booking) => ({
        booking,
        learnerName: memberMap.get(booking.learnerId)?.name ?? 'Learner',
        offerTitle: offerMap.get(booking.offerId)?.title ?? 'Skill Session',
        slot: slotMap.get(booking.slotId) ?? null,
      }))
      .sort((a, b) => {
        const startA = a.slot?.start ?? a.booking.createdAt;
        const startB = b.slot?.start ?? b.booking.createdAt;
        return startA - startB;
      });
  }, [state.bookings, state.members, state.offers, state.slots, activeMemberId]);

  const handleAddSlot = () => {
    setFormError(null);
    setFormSuccess(null);
    setSlotInputs((prev) => {
      if (prev.length === 0) {
        return [getDefaultSlotValue(24)];
      }
      const last = prev[prev.length - 1];
      const lastMs = last ? new Date(last).getTime() : NaN;
      const nextMs = Number.isFinite(lastMs)
        ? lastMs + 24 * 60 * 60 * 1000
        : Date.now() + 24 * 60 * 60 * 1000;
      return [...prev, toDateTimeLocalValue(nextMs)];
    });
  };

  const handleRemoveSlot = (index: number) => {
    setFormError(null);
    setSlotInputs((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSlotChange = (index: number, value: string) => {
    setFormError(null);
    setFormSuccess(null);
    setSlotInputs((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const handleCreateOfferSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const parsedCost = costInput.trim() === '' ? NaN : Number(costInput);
    const parsedSlots = slotInputs.map((val) => ({
      start: val ? new Date(val).getTime() : NaN,
    }));

    const res = createOffer({
      title,
      category,
      level,
      duration,
      cost: parsedCost,
      slots: parsedSlots,
    });

    if (!res.ok) {
      setFormError(res.error);
      return;
    }

    setFormSuccess(`Published "${res.offer.title}" with ${res.slots.length} slot(s).`);
    setTitle('');
    setCategory(CATEGORIES[0]);
    setLevel('Beginner');
    setDuration(60);
    setCostInput('2');
    setSlotInputs([getDefaultSlotValue(24)]);
  };

  const handleMarkCompleted = (bookingId: string) => {
    setBookingActionError(null);
    const res = completeBooking(bookingId);
    if (!res.ok) {
      setBookingActionError(res.error);
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
          Mentor Desk
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Publish skill offers and manage mentoring sessions for {activeMember.name}.
        </p>
      </div>

      {/* Top Two-Column Workspace: Create Offer Form + My Offers List */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 1. Create Offer Form */}
        <section
          aria-labelledby="create-offer-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6"
        >
          <h2
            id="create-offer-heading"
            className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Create offer
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Add a new peer session and schedule available time slots.
          </p>

          <form noValidate onSubmit={handleCreateOfferSubmit} className="mt-5 space-y-4">
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400"
                  aria-hidden="true"
                />
                <p className="leading-snug">{formError}</p>
              </div>
            )}

            {formSuccess && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <p className="leading-snug">{formSuccess}</p>
              </div>
            )}

            <div>
              <label
                htmlFor="offer-title"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Title
              </label>
              <input
                id="offer-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setFormError(null);
                  setFormSuccess(null);
                }}
                placeholder="e.g., Intro to React Hooks"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="offer-category"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Category
                </label>
                <select
                  id="offer-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="offer-level"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Level
                </label>
                <select
                  id="offer-level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value as OfferLevel)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
                >
                  {LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="offer-duration"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Duration
                </label>
                <select
                  id="offer-duration"
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value) as OfferDuration)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
                >
                  <option value={30}>30 minutes</option>
                  <option value={60}>60 minutes</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="offer-cost"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Credit cost (1–5)
                </label>
                <input
                  id="offer-cost"
                  type="number"
                  value={costInput}
                  onChange={(e) => {
                    setCostInput(e.target.value);
                    setFormError(null);
                    setFormSuccess(null);
                  }}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400"
                />
              </div>
            </div>

            {/* Dynamic Slots List */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Time slots ({slotInputs.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddSlot}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add slot</span>
                </button>
              </div>

              {slotInputs.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400">
                  No time slots added yet. Click &ldquo;Add slot&rdquo; to schedule at least one
                  session.
                </p>
              ) : (
                <div className="space-y-2">
                  {slotInputs.map((slotVal, index) => (
                    <div key={index} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <label htmlFor={`offer-slot-${index}`} className="sr-only">
                        Slot {index + 1} start date and time
                      </label>
                      <input
                        id={`offer-slot-${index}`}
                        type="datetime-local"
                        value={slotVal}
                        onChange={(e) => handleSlotChange(index, e.target.value)}
                        className="h-10 w-full min-w-0 sm:flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(index)}
                        aria-label={`Remove slot ${index + 1}`}
                        className="inline-flex h-10 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-red-50 hover:border-red-200 hover:text-red-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-red-950/50 dark:hover:border-red-800 dark:hover:text-red-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="min-h-[42px] w-full rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
              >
                Publish offer
              </button>
            </div>
          </form>
        </section>

        {/* 2. My Offers List */}
        <section
          aria-labelledby="my-offers-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6 flex flex-col"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2
                id="my-offers-heading"
                className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                My offers
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Skills currently offered by {activeMember.name}.
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
              {myOffers.length} {myOffers.length === 1 ? 'offer' : 'offers'}
            </span>
          </div>

          {myOffers.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
              <BookOpen
                className="h-8 w-8 text-slate-300 dark:text-slate-600"
                aria-hidden="true"
              />
              <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                No offers published yet
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Use the Create offer form to publish your first mentoring session.
              </p>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-slate-200 dark:divide-slate-800">
              {myOffers.map(({ offer, openSlotsCount, bookedSlotsCount, rating }) => (
                <li key={offer.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                        {offer.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {offer.category} · {offer.level} · {offer.duration} min ·{' '}
                        <span className="font-mono font-medium text-slate-900 dark:text-slate-200 tabular-nums">
                          {offer.cost} {offer.cost === 1 ? 'credit' : 'credits'}
                        </span>
                      </p>
                    </div>

                    <div className="inline-flex items-center gap-1 text-xs shrink-0">
                      <Star
                        className={`h-3.5 w-3.5 ${
                          rating.count > 0
                            ? 'fill-amber-400 text-amber-500'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                        aria-hidden="true"
                      />
                      {rating.count > 0 ? (
                        <span className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                          {rating.average.toFixed(1)} ({rating.count})
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">No ratings</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    <span>
                      Open slots:{' '}
                      <strong className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {openSlotsCount}
                      </strong>
                    </span>
                    <span>
                      Booked slots:{' '}
                      <strong className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {bookedSlotsCount}
                      </strong>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* 3 & 4. Bookings on My Offers Table */}
      <section
        aria-labelledby="mentor-bookings-heading"
        className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="mentor-bookings-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Bookings on my offers
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
              Sorted by start time ascending. Credits are awarded when you mark a session
              completed.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            {bookingsOnMyOffers.length}{' '}
            {bookingsOnMyOffers.length === 1 ? 'booking' : 'bookings'}
          </span>
        </div>

        {bookingActionError && (
          <div
            role="alert"
            className="mx-6 mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400"
              aria-hidden="true"
            />
            <p className="leading-snug">{bookingActionError}</p>
          </div>
        )}

        {bookingsOnMyOffers.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <CalendarClock
              className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600"
              aria-hidden="true"
            />
            <p className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              No bookings on your offers yet
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600 dark:text-slate-300">
              When learners book sessions with {activeMember.name}, they will appear here.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    <th scope="col" className="px-6 py-3">
                      Booking ID
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Learner
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Skill
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Start time
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Credits
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Status
                    </th>
                    <th scope="col" className="px-6 py-3 text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {bookingsOnMyOffers.map(({ booking, learnerName, offerTitle, slot }) => {
                    const isBooked = booking.status === 'Booked';
                    const isCancelled = booking.status === 'Cancelled';
                    const isBeforeStart = slot ? now < slot.start : false;

                    return (
                      <tr
                        key={booking.id}
                        className="hover:bg-slate-50/75 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                          {booking.id}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {learnerName}
                        </td>
                        <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                          {offerTitle}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                          {slot ? formatSlotRange(slot.start, slot.end) : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap tabular-nums">
                          {booking.cost}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${STATUS_BADGE_STYLES[booking.status]}`}
                          >
                            {booking.status}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-right whitespace-nowrap">
                          {isBooked && (
                            <div className="inline-flex flex-col items-end gap-1">
                              <button
                                type="button"
                                onClick={() => handleMarkCompleted(booking.id)}
                                className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer ${
                                  isBeforeStart
                                    ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-950'
                                    : 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500'
                                }`}
                              >
                                Mark Completed
                              </button>
                              {isBeforeStart && (
                                <span className="text-[11px] text-amber-800 dark:text-amber-300">
                                  Available after start time
                                </span>
                              )}
                            </div>
                          )}

                          {isCancelled && (
                            <button
                              type="button"
                              onClick={() => handleMarkCompleted(booking.id)}
                              className="min-h-[34px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
                            >
                              Mark Completed
                            </button>
                          )}

                          {booking.status === 'Completed' && (
                            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              Credited ✓
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <ul className="divide-y divide-slate-200 dark:divide-slate-800 md:hidden">
              {bookingsOnMyOffers.map(({ booking, learnerName, offerTitle, slot }) => {
                const isBooked = booking.status === 'Booked';
                const isCancelled = booking.status === 'Cancelled';
                const isBeforeStart = slot ? now < slot.start : false;

                return (
                  <li key={booking.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                          {booking.id}
                        </span>
                        <h3 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {offerTitle}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          Learner: {learnerName}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium shrink-0 ${STATUS_BADGE_STYLES[booking.status]}`}
                      >
                        {booking.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      <span>{slot ? formatSlotRange(slot.start, slot.end) : '—'}</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {booking.cost} {booking.cost === 1 ? 'credit' : 'credits'}
                      </span>
                    </div>

                    {(isBooked || isCancelled) && (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        {isBooked && isBeforeStart && (
                          <span className="text-xs text-amber-800 dark:text-amber-300">
                            Available after start time
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleMarkCompleted(booking.id)}
                          className={`ml-auto min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer ${
                            isBooked && !isBeforeStart
                              ? 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500'
                              : isBooked && isBeforeStart
                                ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          Mark Completed
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
