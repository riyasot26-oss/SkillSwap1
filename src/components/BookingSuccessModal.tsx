import { useEffect, useRef } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type { BookingSuccessData } from './BookingModal.tsx';
import { formatSlotRange } from '../utils/formatters.ts';

interface BookingSuccessModalProps {
  data: BookingSuccessData | null;
  onClose: () => void;
}

export function BookingSuccessModal({ data, onClose }: BookingSuccessModalProps) {
  const doneBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!data) return;
    doneBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [data, onClose]);

  if (!data) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] dark:bg-black/70"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-success-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <CheckCircle2
              className="h-6 w-6 text-emerald-700 dark:text-emerald-400 shrink-0"
              aria-hidden="true"
            />
            <h2
              id="booking-success-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Booking confirmed
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation dialog"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <dl className="mt-5 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 text-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-slate-600 dark:text-slate-400">Booking ID</dt>
            <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {data.booking.id}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-slate-600 dark:text-slate-400">Skill</dt>
            <dd className="text-right font-medium text-slate-900 dark:text-slate-100">
              {data.offer.title}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-slate-600 dark:text-slate-400">Mentor</dt>
            <dd className="text-right font-medium text-slate-900 dark:text-slate-100">
              {data.mentorName}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-slate-600 dark:text-slate-400">Time</dt>
            <dd className="text-right font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {formatSlotRange(data.slot.start, data.slot.end)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-slate-600 dark:text-slate-400">New balance</dt>
            <dd className="font-mono font-semibold text-teal-800 dark:text-teal-300 tabular-nums">
              {data.newBalance} {data.newBalance === 1 ? 'credit' : 'credits'}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex justify-end">
          <button
            ref={doneBtnRef}
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
