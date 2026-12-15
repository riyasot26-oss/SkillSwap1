import { useMemo, useState } from 'react';
import { Calendar, CalendarCheck2, CalendarDays, Clock, Star, User } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal.tsx';
import { useSkillSwap } from '../context/SkillSwapContext.tsx';
import {
  FULL_REFUND_WINDOW_MS,
  type Booking,
  type BookingStatus,
  type Slot,
} from '../engine.ts';
import {
  formatAgendaDayLabel,
  formatSlotRange,
  formatTimeRange,
  getLocalDayKey,
} from '../utils/formatters.ts';

type StatusFilter = 'All' | BookingStatus;

const STATUS_FILTERS: StatusFilter[] = ['All', 'Booked', 'Completed', 'Cancelled'];

const STATUS_BADGE_STYLES: Record<BookingStatus, string> = {
  Booked:
    'border-teal-200 bg-teal-50 text-teal-900 dark:border-teal-800 dark:bg-teal-950/70 dark:text-teal-200',
  Completed:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  Cancelled:
    'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

interface EnrichedSession {
  booking: Booking;
  offerTitle: string;
  mentorName: string;
  slot: Slot | null;
  ratingStars: number | null;
}

interface CancelPreviewTarget {
  booking: Booking;
  offerTitle: string;
  refundPreview: number;
  isFullRefund: boolean;
}

interface AgendaDayGroup {
  dayKey: string;
  dayLabel: string;
  items: EnrichedSession[];
}

export function MySessionsPage() {
  const {
    state,
    activeMember,
    activeMemberId,
    cancelBooking,
    rateBooking,
    getOfferRating,
  } = useSkillSwap();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [cancelTarget, setCancelTarget] = useState<CancelPreviewTarget | null>(null);
  const [draftStarsByBooking, setDraftStarsByBooking] = useState<Record<string, number>>({});
  const [ratingErrors, setRatingErrors] = useState<Record<string, string>>({});

  const now = Date.now();

  const sessions = useMemo<EnrichedSession[]>(() => {
    const offerMap = new Map(state.offers.map((o) => [o.id, o]));
    const memberMap = new Map(state.members.map((m) => [m.id, m]));
    const slotMap = new Map(state.slots.map((s) => [s.id, s]));
    const ratingMap = new Map(state.ratings.map((r) => [r.bookingId, r.stars]));

    return state.bookings
      .filter((b) => b.learnerId === activeMemberId)
      .map((booking) => {
        const offer = offerMap.get(booking.offerId);
        const mentor = memberMap.get(booking.mentorId);
        const slot = slotMap.get(booking.slotId) ?? null;
        return {
          booking,
          offerTitle: offer?.title ?? 'Skill Session',
          mentorName: mentor?.name ?? 'Mentor',
          slot,
          ratingStars: ratingMap.get(booking.id) ?? null,
        };
      })
      .sort((a, b) => {
        const startA = a.slot?.start ?? a.booking.createdAt;
        const startB = b.slot?.start ?? b.booking.createdAt;
        return startB - startA;
      });
  }, [state.bookings, state.offers, state.members, state.slots, state.ratings, activeMemberId]);

  // 4. Upcoming sessions agenda view grouped by day (Booked sessions ending in the future, sorted ascending)
  const upcomingAgendaGroups = useMemo<AgendaDayGroup[]>(() => {
    const upcoming = sessions
      .filter(
        (item): item is EnrichedSession & { slot: Slot } =>
          item.booking.status === 'Booked' &&
          item.slot !== null &&
          item.slot.end > now
      )
      .sort((a, b) => a.slot.start - b.slot.start);

    const groupsMap = new Map<string, AgendaDayGroup>();
    for (const item of upcoming) {
      const dayKey = getLocalDayKey(item.slot.start);
      let group = groupsMap.get(dayKey);
      if (!group) {
        group = {
          dayKey,
          dayLabel: formatAgendaDayLabel(item.slot.start, now),
          items: [],
        };
        groupsMap.set(dayKey, group);
      }
      group.items.push(item);
    }

    return Array.from(groupsMap.values());
  }, [sessions, now]);

  const counts = useMemo(() => {
    const map: Record<StatusFilter, number> = {
      All: sessions.length,
      Booked: 0,
      Completed: 0,
      Cancelled: 0,
    };
    for (const item of sessions) {
      map[item.booking.status] += 1;
    }
    return map;
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    if (statusFilter === 'All') return sessions;
    return sessions.filter((s) => s.booking.status === statusFilter);
  }, [sessions, statusFilter]);

  const openCancelDialog = (item: EnrichedSession) => {
    const currentNow = Date.now();
    const start = item.slot?.start ?? currentNow;
    const isFullRefund = start - currentNow >= FULL_REFUND_WINDOW_MS;
    const refundPreview = isFullRefund
      ? item.booking.cost
      : Math.floor(item.booking.cost / 2);

    setCancelTarget({
      booking: item.booking,
      offerTitle: item.offerTitle,
      refundPreview,
      isFullRefund,
    });
  };

  const handleConfirmCancel = () => {
    if (!cancelTarget) return;
    cancelBooking(cancelTarget.booking.id);
    setCancelTarget(null);
  };

  const handleSelectStars = (bookingId: string, stars: number) => {
    setDraftStarsByBooking((prev) => ({ ...prev, [bookingId]: stars }));
    setRatingErrors((prev) => {
      if (!prev[bookingId]) return prev;
      const next = { ...prev };
      delete next[bookingId];
      return next;
    });
  };

  const handleSubmitRating = (bookingId: string) => {
    const stars = draftStarsByBooking[bookingId] ?? 0;
    const res = rateBooking(bookingId, stars);
    if (!res.ok) {
      setRatingErrors((prev) => ({ ...prev, [bookingId]: res.error }));
    } else {
      setRatingErrors((prev) => {
        const next = { ...prev };
        delete next[bookingId];
        return next;
      });
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            My Sessions
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Learning sessions booked by {activeMember.name}. Active booking limit: {counts.Booked}{' '}
            / 3.
          </p>
        </div>
      </div>

      {/* Upcoming Sessions Agenda View Grouped by Day */}
      <section
        aria-labelledby="upcoming-agenda-heading"
        className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <CalendarDays
              className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0"
              aria-hidden="true"
            />
            <h2
              id="upcoming-agenda-heading"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Upcoming agenda
            </h2>
          </div>
          <span className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {upcomingAgendaGroups.reduce((sum, g) => sum + g.items.length, 0)} upcoming
          </span>
        </div>

        {upcomingAgendaGroups.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-slate-600 dark:text-slate-300">
            No upcoming sessions scheduled for {activeMember.name}. Book a session in the
            Marketplace to populate your agenda.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {upcomingAgendaGroups.map((group) => (
              <div key={group.dayKey} className="p-5 sm:px-6">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {group.dayLabel}
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {group.items.length} {group.items.length === 1 ? 'session' : 'sessions'}
                  </span>
                </div>

                <ul className="mt-3 space-y-2.5">
                  {group.items.map(({ booking, offerTitle, mentorName, slot }) => {
                    const isInProgress = slot ? slot.start <= now && slot.end > now : false;
                    return (
                      <li
                        key={`agenda-${booking.id}`}
                        className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-teal-800 dark:text-teal-300 tabular-nums">
                              {slot ? formatTimeRange(slot.start, slot.end) : ''}
                            </span>
                            {isInProgress && (
                              <span className="inline-flex items-center rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                In progress
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {offerTitle}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            Mentor: {mentorName} ·{' '}
                            <span className="font-mono tabular-nums">{booking.id}</span>
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-3 sm:justify-end shrink-0">
                          <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                            {booking.cost} {booking.cost === 1 ? 'credit' : 'credits'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              openCancelDialog({
                                booking,
                                offerTitle,
                                mentorName,
                                slot,
                                ratingStars: null,
                              })
                            }
                            className="min-h-[34px] rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-slate-900 dark:text-red-300 dark:hover:bg-red-950/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 whitespace-nowrap cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Status Filter Tabs & Full History */}
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Filter sessions by status"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
        >
          {STATUS_FILTERS.map((tab) => {
            const isSelected = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setStatusFilter(tab)}
                className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-teal-700 text-white dark:bg-teal-600'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                {tab}{' '}
                <span className="ml-1 font-mono text-xs tabular-nums">({counts[tab]})</span>
              </button>
            );
          })}
        </div>

        {/* Sessions List or Empty State */}
        {filteredSessions.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
            <CalendarCheck2
              className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600"
              aria-hidden="true"
            />
            <p className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {statusFilter === 'All'
                ? 'No sessions booked yet'
                : `No ${statusFilter.toLowerCase()} sessions`}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-300">
              {statusFilter === 'All'
                ? `Browse the Marketplace to book a 1-on-1 session as ${activeMember.name}.`
                : `${activeMember.name} does not have any sessions with status ${statusFilter}.`}
            </p>
            {statusFilter !== 'All' && (
              <button
                type="button"
                onClick={() => setStatusFilter('All')}
                className="mt-5 inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
              >
                Show all sessions
              </button>
            )}
          </section>
        ) : (
          <section aria-label="Session list" className="space-y-4">
            {filteredSessions.map((item) => {
              const { booking, offerTitle, mentorName, slot, ratingStars } = item;
              const draftStars = draftStarsByBooking[booking.id] ?? 0;
              const ratingError = ratingErrors[booking.id];
              const offerRating = getOfferRating(booking.offerId);

              return (
                <article
                  key={booking.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                          {booking.id}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS_BADGE_STYLES[booking.status]}`}
                        >
                          {booking.status}
                        </span>
                      </div>

                      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                        {offerTitle}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1.5">
                          <User className="h-4 w-4 text-slate-400" aria-hidden="true" />
                          <span>Mentor: {mentorName}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                          <span>
                            {slot ? formatSlotRange(slot.start, slot.end) : 'Scheduled slot'}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
                          <span>
                            {booking.cost} {booking.cost === 1 ? 'credit' : 'credits'}
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* Cancel Action: ONLY on Booked sessions */}
                    {booking.status === 'Booked' && (
                      <div className="shrink-0">
                        <button
                          type="button"
                          onClick={() => openCancelDialog(item)}
                          className="min-h-[40px] rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 dark:border-red-800 dark:bg-slate-800 dark:text-red-300 dark:hover:bg-red-950/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 whitespace-nowrap cursor-pointer"
                        >
                          Cancel booking
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Rating Section: ONLY on Completed sessions */}
                  {booking.status === 'Completed' && (
                    <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                      {ratingStars !== null ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              Your rating:
                            </span>
                            <div
                              className="inline-flex items-center gap-0.5"
                              aria-label={`Rated ${ratingStars} out of 5 stars`}
                            >
                              {[1, 2, 3, 4, 5].map((n) => (
                                <Star
                                  key={n}
                                  className={`h-4 w-4 ${
                                    n <= ratingStars
                                      ? 'fill-amber-400 text-amber-500'
                                      : 'text-slate-300 dark:text-slate-600'
                                  }`}
                                  aria-hidden="true"
                                />
                              ))}
                            </div>
                            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                              {ratingStars}/5
                            </span>
                          </div>

                          {offerRating.count > 0 && (
                            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              Offer average: {offerRating.average.toFixed(1)} ({offerRating.count}{' '}
                              {offerRating.count === 1 ? 'rating' : 'ratings'})
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                                Rate this session:
                              </span>
                              <div
                                role="radiogroup"
                                aria-label={`Rate ${offerTitle} from 1 to 5 stars`}
                                className="inline-flex items-center gap-1"
                              >
                                {[1, 2, 3, 4, 5].map((starValue) => {
                                  const active = starValue <= draftStars;
                                  return (
                                    <button
                                      key={starValue}
                                      type="button"
                                      role="radio"
                                      aria-checked={draftStars === starValue}
                                      aria-label={`${starValue} ${starValue === 1 ? 'star' : 'stars'}`}
                                      onClick={() => handleSelectStars(booking.id, starValue)}
                                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white transition-colors hover:border-amber-300 hover:bg-amber-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-amber-500 dark:hover:bg-amber-950/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
                                    >
                                      <Star
                                        className={`h-4 w-4 ${
                                          active
                                            ? 'fill-amber-400 text-amber-500'
                                            : 'text-slate-400 dark:text-slate-500'
                                        }`}
                                        aria-hidden="true"
                                      />
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleSubmitRating(booking.id)}
                              disabled={draftStars === 0}
                              className="min-h-[38px] rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:bg-teal-600 dark:hover:bg-teal-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Submit rating
                            </button>
                          </div>

                          {ratingError && (
                            <p
                              role="alert"
                              className="text-xs font-medium text-red-700 dark:text-red-400"
                            >
                              {ratingError}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}
      </div>

      {/* Cancel Confirmation Modal with Live Refund Preview */}
      <ConfirmModal
        open={cancelTarget !== null}
        title="Cancel this session?"
        description={
          cancelTarget
            ? cancelTarget.isFullRefund
              ? `Cancelling "${cancelTarget.offerTitle}" at least 2 hours before start gives a full refund of ${cancelTarget.refundPreview} of ${cancelTarget.booking.cost} credit${cancelTarget.booking.cost === 1 ? '' : 's'}. The slot will become available again in the Marketplace.`
              : `Cancelling "${cancelTarget.offerTitle}" less than 2 hours before start refunds 50% rounded down: ${cancelTarget.refundPreview} of ${cancelTarget.booking.cost} credit${cancelTarget.booking.cost === 1 ? '' : 's'}. The slot will become available again in the Marketplace.`
            : ''
        }
        confirmLabel="Confirm cancellation"
        cancelLabel="Keep booking"
        tone="danger"
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
