import { useMemo, useState } from 'react';
import { Award, Clock, Search, Sparkles, Star, Users } from 'lucide-react';
import { BookingModal, type BookingSuccessData } from '../components/BookingModal.tsx';
import { BookingSuccessModal } from '../components/BookingSuccessModal.tsx';
import { useSkillSwap } from '../context/SkillSwapContext.tsx';
import type { Offer, OfferLevel } from '../engine.ts';

type SortOption = 'cost-asc' | 'cost-desc' | 'rating-desc';

const LEVEL_BADGE_STYLES: Record<OfferLevel, string> = {
  Beginner:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  Intermediate:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  Advanced:
    'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
};

export function MarketplacePage() {
  const { state, activeMember, activeMemberId, activeBalance, getOfferRating } =
    useSkillSwap();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('cost-asc');

  const [bookingOffer, setBookingOffer] = useState<Offer | null>(null);
  const [successData, setSuccessData] = useState<BookingSuccessData | null>(null);

  const mentorMap = useMemo(() => {
    return new Map(state.members.map((m) => [m.id, m]));
  }, [state.members]);

  const categories = useMemo(() => {
    const unique = new Set(state.offers.map((o) => o.category));
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [state.offers]);

  const now = Date.now();

  const enrichedOffers = useMemo(() => {
    return state.offers.map((offer) => {
      const mentor = mentorMap.get(offer.mentorId) ?? null;
      const offerSlots = state.slots.filter((s) => s.offerId === offer.id);
      const openSlotsCount = offerSlots.filter(
        (s) => s.start > now && s.bookedBy === null && s.bookingId === null
      ).length;
      const rating = getOfferRating(offer.id);
      return {
        offer,
        mentor,
        mentorName: mentor?.name ?? 'Unknown Mentor',
        offerSlots,
        openSlotsCount,
        rating,
        isOwnOffer: offer.mentorId === activeMemberId,
      };
    });
  }, [state.offers, state.slots, mentorMap, activeMemberId, getOfferRating, now]);

  // 1. Recommended for you strip: based on categories the selected member has booked before
  //    Exclude own offers and fully booked offers.
  const { recommendedOffers, bookedCategories } = useMemo(() => {
    const offerById = new Map(state.offers.map((o) => [o.id, o]));
    const categoryFreq = new Map<string, number>();

    const memberBookings = state.bookings.filter((b) => b.learnerId === activeMemberId);
    const nonCancelled = memberBookings.filter((b) => b.status !== 'Cancelled');
    const sourceBookings = nonCancelled.length > 0 ? nonCancelled : memberBookings;

    for (const booking of sourceBookings) {
      const offer = offerById.get(booking.offerId);
      if (offer) {
        categoryFreq.set(offer.category, (categoryFreq.get(offer.category) ?? 0) + 1);
      }
    }

    const categoriesSorted = Array.from(categoryFreq.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([cat]) => cat);

    if (categoryFreq.size === 0) {
      return { recommendedOffers: [], bookedCategories: [] as string[] };
    }

    const candidates = enrichedOffers
      .filter(
        (item) =>
          !item.isOwnOffer &&
          item.openSlotsCount > 0 &&
          categoryFreq.has(item.offer.category)
      )
      .sort((a, b) => {
        const freqA = categoryFreq.get(a.offer.category) ?? 0;
        const freqB = categoryFreq.get(b.offer.category) ?? 0;
        if (freqB !== freqA) return freqB - freqA;
        if (b.rating.average !== a.rating.average) {
          return b.rating.average - a.rating.average;
        }
        return a.offer.cost - b.offer.cost || a.offer.title.localeCompare(b.offer.title);
      });

    return {
      recommendedOffers: candidates.slice(0, 3),
      bookedCategories: categoriesSorted,
    };
  }, [state.bookings, state.offers, activeMemberId, enrichedOffers]);

  // 2. Top mentors leaderboard by completed sessions
  const mentorLeaderboard = useMemo(() => {
    const offerOwnerMap = new Map(state.offers.map((o) => [o.id, o.mentorId]));

    return state.members
      .map((member) => {
        const completedSessions = state.bookings.filter(
          (b) => b.mentorId === member.id && b.status === 'Completed'
        );
        const creditsEarned = completedSessions.reduce((sum, b) => sum + b.cost, 0);
        const mentorRatings = state.ratings.filter(
          (r) => offerOwnerMap.get(r.offerId) === member.id
        );
        const averageRating =
          mentorRatings.length > 0
            ? Number(
                (
                  mentorRatings.reduce((acc, r) => acc + r.stars, 0) /
                  mentorRatings.length
                ).toFixed(2)
              )
            : 0;

        return {
          member,
          completedCount: completedSessions.length,
          creditsEarned,
          averageRating,
          ratingCount: mentorRatings.length,
        };
      })
      .sort((a, b) => {
        if (b.completedCount !== a.completedCount) {
          return b.completedCount - a.completedCount;
        }
        if (b.averageRating !== a.averageRating) {
          return b.averageRating - a.averageRating;
        }
        if (b.creditsEarned !== a.creditsEarned) {
          return b.creditsEarned - a.creditsEarned;
        }
        return a.member.name.localeCompare(b.member.name);
      });
  }, [state.members, state.offers, state.bookings, state.ratings]);

  const filteredOffers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matching = enrichedOffers.filter((item) => {
      if (q) {
        const titleMatch = item.offer.title.toLowerCase().includes(q);
        const mentorMatch = item.mentorName.toLowerCase().includes(q);
        if (!titleMatch && !mentorMatch) return false;
      }
      if (selectedCategory !== 'all' && item.offer.category !== selectedCategory) {
        return false;
      }
      if (selectedLevel !== 'all' && item.offer.level !== selectedLevel) {
        return false;
      }
      return true;
    });

    return [...matching].sort((a, b) => {
      if (sortBy === 'cost-asc') {
        return a.offer.cost - b.offer.cost || a.offer.title.localeCompare(b.offer.title);
      }
      if (sortBy === 'cost-desc') {
        return b.offer.cost - a.offer.cost || a.offer.title.localeCompare(b.offer.title);
      }
      if (b.rating.average !== a.rating.average) {
        return b.rating.average - a.rating.average;
      }
      if (b.rating.count !== a.rating.count) {
        return b.rating.count - a.rating.count;
      }
      return a.offer.cost - b.offer.cost || a.offer.title.localeCompare(b.offer.title);
    });
  }, [enrichedOffers, searchQuery, selectedCategory, selectedLevel, sortBy]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'all' ||
    selectedLevel !== 'all' ||
    sortBy !== 'cost-asc';

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedLevel('all');
    setSortBy('cost-asc');
  };

  const activeBookingOfferSlots = useMemo(() => {
    if (!bookingOffer) return [];
    return state.slots.filter((s) => s.offerId === bookingOffer.id);
  }, [bookingOffer, state.slots]);

  return (
    <div className="space-y-8">
      {/* Landing Hero */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <p className="font-mono text-sm font-semibold text-teal-800 dark:text-teal-300 tabular-nums">
              Roll No: [2601030113]
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-4xl [text-wrap:balance]">
              Peer skill exchange powered by time credits
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Learn 1-on-1 from peers across programming, design, music, languages, and academics.
              Spend time credits to book a slot, or mentor others to earn credits back.
            </p>
          </div>

          <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-950 lg:min-w-[240px]">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Acting as
            </span>
            <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {activeMember.name}
            </span>
            <span className="text-sm font-medium text-teal-800 dark:text-teal-300 font-mono tabular-nums">
              {activeBalance} {activeBalance === 1 ? 'credit' : 'credits'} available
            </span>
          </div>
        </div>
      </section>

      {/* Recommended For You Strip */}
      <section aria-labelledby="recommended-heading" className="space-y-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div className="flex items-center gap-2">
            <Sparkles
              className="h-4 w-4 text-teal-700 dark:text-teal-400 shrink-0"
              aria-hidden="true"
            />
            <h2
              id="recommended-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Recommended for you
            </h2>
          </div>
          {bookedCategories.length > 0 && (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Based on your previous bookings in {bookedCategories.join(', ')}
            </p>
          )}
        </div>

        {recommendedOffers.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            {bookedCategories.length === 0
              ? `No past bookings yet for ${activeMember.name}. Book a session below to unlock category-based recommendations.`
              : 'All other open offers in your previously booked categories are currently full.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {recommendedOffers.map(({ offer, mentorName, openSlotsCount, rating }) => (
              <article
                key={`rec-${offer.id}`}
                className="flex flex-col justify-between rounded-2xl border border-teal-200 bg-white p-4 dark:border-teal-900/70 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-teal-800 dark:text-teal-300">
                      {offer.category}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {openSlotsCount} open {openSlotsCount === 1 ? 'slot' : 'slots'}
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {offer.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {mentorName} · {offer.duration} min ·{' '}
                    {rating.count > 0 ? `${rating.average.toFixed(1)}★` : 'No ratings yet'}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {offer.cost} {offer.cost === 1 ? 'credit' : 'credits'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setBookingOffer(offer)}
                    className="min-h-[36px] rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 whitespace-nowrap cursor-pointer"
                  >
                    Book
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Search, Filters & Sort Toolbar */}
      <section aria-label="Filter skill offers" className="space-y-4">
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-12">
          {/* Search Input */}
          <div className="lg:col-span-4">
            <label htmlFor="marketplace-search" className="sr-only">
              Search by skill title or mentor name
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="marketplace-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search skill or mentor..."
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400"
              />
            </div>
          </div>

          {/* Category Filter */}
          <div className="lg:col-span-3">
            <label htmlFor="marketplace-category" className="sr-only">
              Filter by category
            </label>
            <select
              id="marketplace-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
            >
              <option value="all">All Categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          {/* Level Filter */}
          <div className="lg:col-span-2">
            <label htmlFor="marketplace-level" className="sr-only">
              Filter by level
            </label>
            <select
              id="marketplace-level"
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
            >
              <option value="all">All Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>

          {/* Sort */}
          <div className="lg:col-span-2">
            <label htmlFor="marketplace-sort" className="sr-only">
              Sort offers
            </label>
            <select
              id="marketplace-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
            >
              <option value="cost-asc">Cost: Low to High</option>
              <option value="cost-desc">Cost: High to Low</option>
              <option value="rating-desc">Rating: High to Low</option>
            </select>
          </div>

          {/* Clear Filters */}
          <div className="sm:col-span-2 lg:col-span-1 flex items-center">
            <button
              type="button"
              onClick={handleClearFilters}
              disabled={!hasActiveFilters}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 whitespace-nowrap cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
          <p className="tabular-nums">
            Showing{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {filteredOffers.length}
            </span>{' '}
            of{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {state.offers.length}
            </span>{' '}
            skill offers
          </p>
        </div>
      </section>

      {/* Offers Grid or Empty State */}
      {filteredOffers.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            No offers match your filters.
          </p>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Try adjusting your search term, category, or difficulty level.
          </p>
          <button
            type="button"
            onClick={handleClearFilters}
            className="mt-5 inline-flex min-h-[40px] items-center rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
          >
            Clear filters
          </button>
        </section>
      ) : (
        <section
          aria-label="Skill offers"
          className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
        >
          {filteredOffers.map(
            ({ offer, mentorName, openSlotsCount, rating, isOwnOffer }) => {
              const isFullyBooked = openSlotsCount === 0;
              const isBookDisabled = isOwnOffer || isFullyBooked;

              return (
                <article
                  key={offer.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                >
                  <div>
                    {/* Category & Level Row */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate">
                        {offer.category}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${LEVEL_BADGE_STYLES[offer.level]}`}
                      >
                        {offer.level}
                      </span>
                    </div>

                    {/* Title */}
                    <h2 className="mt-2.5 font-display text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {offer.title}
                    </h2>

                    {/* Mentor + Duration */}
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        <span>{mentorName}</span>
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        <span>{offer.duration} min</span>
                      </span>
                    </div>

                    {/* Rating & Open Slots */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-sm dark:border-slate-800">
                      <div className="inline-flex items-center gap-1.5">
                        <Star
                          className={`h-4 w-4 ${
                            rating.count > 0
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-slate-300 dark:text-slate-600'
                          }`}
                          aria-hidden="true"
                        />
                        {rating.count > 0 ? (
                          <span className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                            {rating.average.toFixed(1)}{' '}
                            <span className="font-normal text-slate-500 dark:text-slate-400">
                              ({rating.count})
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400">
                            No ratings yet
                          </span>
                        )}
                      </div>

                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                        {openSlotsCount} open {openSlotsCount === 1 ? 'slot' : 'slots'}
                      </span>
                    </div>

                    {/* Status Badges / Own Offer Notice */}
                    {(isFullyBooked || isOwnOffer) && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {isOwnOffer && (
                          <span className="inline-flex items-center rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950/70 dark:text-teal-200">
                            Your offer
                          </span>
                        )}
                        {isFullyBooked && (
                          <span className="inline-flex items-center rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300">
                            Fully Booked
                          </span>
                        )}
                      </div>
                    )}

                    {isOwnOffer && (
                      <p className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                        You cannot book your own offer.
                      </p>
                    )}
                  </div>

                  {/* Card Footer: Cost + Book Button */}
                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <div>
                      <span className="font-mono text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {offer.cost} {offer.cost === 1 ? 'credit' : 'credits'}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={isBookDisabled}
                      onClick={() => setBookingOffer(offer)}
                      className="min-h-[40px] rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:bg-teal-600 dark:hover:bg-teal-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Book
                    </button>
                  </div>
                </article>
              );
            }
          )}
        </section>
      )}

      {/* Top Mentors Leaderboard by Completed Sessions */}
      <section
        aria-labelledby="leaderboard-heading"
        className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col gap-1 border-b border-slate-200 px-6 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Award
              className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0"
              aria-hidden="true"
            />
            <h2
              id="leaderboard-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Top mentors leaderboard
            </h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Ranked by completed mentoring sessions
          </p>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <th scope="col" className="px-6 py-3 w-16">
                  Rank
                </th>
                <th scope="col" className="px-4 py-3">
                  Mentor
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Completed sessions
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Avg rating
                </th>
                <th scope="col" className="px-6 py-3 text-right">
                  Credits earned
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {mentorLeaderboard.map((entry, idx) => {
                const isActive = entry.member.id === activeMemberId;
                return (
                  <tr
                    key={entry.member.id}
                    className={`transition-colors ${
                      isActive
                        ? 'bg-teal-50/40 dark:bg-teal-950/30'
                        : 'hover:bg-slate-50/75 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="px-6 py-3.5 font-mono font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                      #{idx + 1}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-slate-100">
                      {entry.member.name}
                      {isActive && (
                        <span className="ml-2 text-xs font-medium text-teal-800 dark:text-teal-300">
                          (You)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {entry.completedCount}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      {entry.ratingCount > 0 ? `${entry.averageRating.toFixed(1)}★` : '—'}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      +{entry.creditsEarned}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards */}
        <ul className="divide-y divide-slate-200 dark:divide-slate-800 md:hidden">
          {mentorLeaderboard.map((entry, idx) => {
            const isActive = entry.member.id === activeMemberId;
            return (
              <li
                key={`lb-mobile-${entry.member.id}`}
                className={`p-4 space-y-2 ${
                  isActive ? 'bg-teal-50/40 dark:bg-teal-950/30' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                      #{idx + 1}
                    </span>
                    <span className="font-medium text-sm text-slate-900 dark:text-slate-100 truncate">
                      {entry.member.name}
                    </span>
                    {isActive && (
                      <span className="text-xs font-medium text-teal-800 dark:text-teal-300 shrink-0">
                        (You)
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                    +{entry.creditsEarned} cr
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                  <span>
                    Completed:{' '}
                    <strong className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {entry.completedCount}
                    </strong>
                  </span>
                  <span>
                    Avg rating:{' '}
                    <strong className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {entry.ratingCount > 0 ? `${entry.averageRating.toFixed(1)}★` : '—'}
                    </strong>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Slot Selection Modal */}
      <BookingModal
        offer={bookingOffer}
        mentor={bookingOffer ? mentorMap.get(bookingOffer.mentorId) ?? null : null}
        slots={activeBookingOfferSlots}
        onClose={() => setBookingOffer(null)}
        onSuccess={(data) => {
          setBookingOffer(null);
          setSuccessData(data);
        }}
      />

      {/* Booking Confirmed Modal */}
      <BookingSuccessModal
        data={successData}
        onClose={() => setSuccessData(null)}
      />
    </div>
  );
}
