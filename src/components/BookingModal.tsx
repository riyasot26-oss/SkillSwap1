import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CalendarClock, X } from 'lucide-react';
import type { Booking, Member, Offer, Slot } from '../engine.ts';
import { useSkillSwap } from '../context/SkillSwapContext.tsx';
import { formatSlotRange } from '../utils/formatters.ts';

export interface BookingSuccessData {
  booking: Booking;
  slot: Slot;
  offer: Offer;
  mentorName: string;
  newBalance: number;
}

interface BookingModalProps {
  offer: Offer | null;
  mentor: Member | null;
  slots: Slot[];
  onClose: () => void;
  onSuccess: (data: BookingSuccessData) => void;
}

type SlotStatus = 'Available' | 'Taken' | 'Past';

function getSlotStatus(slot: Slot, now: number): SlotStatus {
  if (slot.bookedBy !== null || slot.bookingId !== null) {
    return 'Taken';
  }
  if (slot.start <= now) {
    return 'Past';
  }
  return 'Available';
}

const STATUS_BADGE_STYLES: Record<SlotStatus, string> = {
  Available:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  Taken:
    'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300',
  Past:
    'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function BookingModal({
  offer,
  mentor,
  slots,
  onClose,
  onSuccess,
}: BookingModalProps) {
  const { activeBalance, bookSlot } = useSkillSwap();
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const now = Date.now();

  const sortedSlots = useMemo(() => {
    return [...slots].sort((a, b) => a.start - b.start);
  }, [slots]);

  useEffect(() => {
    if (!offer) return;
    setErrorMessage(null);
    const firstAvailable = sortedSlots.find(
      (s) => getSlotStatus(s, Date.now()) === 'Available'
    );
    setSelectedSlotId(firstAvailable?.id ?? sortedSlots[0]?.id ?? '');
  }, [offer, sortedSlots]);

  useEffect(() => {
    if (!offer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [offer, onClose]);

  if (!offer) return null;

  const handleConfirm = () => {
    if (!selectedSlotId) {
      setErrorMessage('Please select a time slot first.');
      return;
    }
    const res = bookSlot(selectedSlotId);
    if (!res.ok) {
      setErrorMessage(res.error);
      return;
    }
    setErrorMessage(null);
    onSuccess({
      booking: res.booking,
      slot: res.slot,
      offer,
      mentorName: mentor?.name ?? 'Mentor',
      newBalance: res.balance,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/70"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <h2
              id="booking-modal-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug"
            >
              Book a session
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300 truncate">
              {offer.title} · {mentor?.name ?? 'Unknown mentor'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950">
            <span className="text-slate-600 dark:text-slate-300">
              Session cost:{' '}
              <strong className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {offer.cost} {offer.cost === 1 ? 'credit' : 'credits'}
              </strong>
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              Your balance:{' '}
              <strong className="font-mono font-semibold text-teal-800 dark:text-teal-300 tabular-nums">
                {activeBalance} {activeBalance === 1 ? 'credit' : 'credits'}
              </strong>
            </span>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400"
                aria-hidden="true"
              />
              <p className="leading-snug">{errorMessage}</p>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Choose a time slot ({sortedSlots.length})
            </p>
            <div role="radiogroup" aria-label="Time slots" className="space-y-2">
              {sortedSlots.map((slot) => {
                const status = getSlotStatus(slot, now);
                const isSelected = selectedSlotId === slot.id;
                return (
                  <label
                    key={slot.id}
                    className={`flex min-h-[48px] cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-3 transition-colors sm:flex-nowrap sm:gap-3 sm:px-4 ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50/50 ring-1 ring-teal-700 dark:border-teal-400 dark:bg-teal-950/40 dark:ring-teal-400'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                      <input
                        type="radio"
                        name="booking-slot"
                        value={slot.id}
                        checked={isSelected}
                        onChange={() => {
                          setSelectedSlotId(slot.id);
                          setErrorMessage(null);
                        }}
                        className="h-4 w-4 shrink-0 accent-teal-700 dark:accent-teal-400 cursor-pointer"
                      />
                      <div className="flex min-w-0 items-center gap-2 text-sm text-slate-900 dark:text-slate-100">
                        <CalendarClock
                          className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400"
                          aria-hidden="true"
                        />
                        <span className="font-medium tabular-nums break-words">
                          {formatSlotRange(slot.start, slot.end)}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${STATUS_BADGE_STYLES[status]}`}
                    >
                      {status}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 px-6 py-4 dark:border-slate-800 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!selectedSlotId}
            className="min-h-[40px] rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300 dark:bg-teal-600 dark:hover:bg-teal-500 dark:disabled:bg-slate-700 dark:disabled:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Confirm booking
          </button>
        </div>
      </div>
    </div>
  );
}
