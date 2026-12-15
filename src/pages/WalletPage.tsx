import { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Download, Wallet as WalletIcon } from 'lucide-react';
import { useSkillSwap } from '../context/SkillSwapContext.tsx';
import { getBalance, INITIAL_CREDITS, type LedgerEntry, type LedgerEntryType } from '../engine.ts';
import { formatDateTime } from '../utils/formatters.ts';

interface LedgerRow extends LedgerEntry {
  runningBalance: number;
}

const TYPE_STYLES: Record<LedgerEntryType, string> = {
  Booking: 'text-red-700 dark:text-red-400',
  Refund: 'text-teal-800 dark:text-teal-300',
  Earning: 'text-emerald-700 dark:text-emerald-400',
};

function formatSignedAmount(amount: number): string {
  if (amount > 0) return `+${amount}`;
  return String(amount);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function WalletPage() {
  const { state, activeMember, getMemberBalance, showToast } = useSkillSwap();

  const currentBalance = getBalance(activeMember.id);

  const { ledgerRows, ledgerTotal, isReconciled } = useMemo(() => {
    const entriesWithIndex = state.ledger
      .map((entry, idx) => ({ entry, idx }))
      .filter(({ entry }) => entry.memberId === activeMember.id);

    entriesWithIndex.sort((a, b) => a.entry.createdAt - b.entry.createdAt || a.idx - b.idx);

    let running = INITIAL_CREDITS;
    let total = 0;
    const computed: LedgerRow[] = entriesWithIndex.map(({ entry }) => {
      running += entry.amount;
      total += entry.amount;
      return {
        ...entry,
        runningBalance: running,
      };
    });

    const newestFirst = [...computed].reverse();
    return {
      ledgerRows: newestFirst,
      ledgerTotal: total,
      isReconciled: INITIAL_CREDITS + total === currentBalance,
    };
  }, [state.ledger, activeMember.id, currentBalance]);

  const systemCheck = useMemo(() => {
    const sumMemberBalances = state.members.reduce(
      (sum, member) => sum + getMemberBalance(member.id),
      0
    );
    const heldInActiveBookings = state.bookings
      .filter((b) => b.status === 'Booked')
      .reduce((sum, b) => sum + b.cost, 0);
    const expectedTotal = INITIAL_CREDITS * state.members.length;
    const actualTotal = sumMemberBalances + heldInActiveBookings;
    const matches = actualTotal === expectedTotal;
    const forfeitedCredits = expectedTotal - actualTotal;

    return {
      sumMemberBalances,
      heldInActiveBookings,
      expectedTotal,
      actualTotal,
      matches,
      forfeitedCredits,
    };
  }, [state.members, state.bookings, getMemberBalance]);

  const handleExportCsv = () => {
    if (ledgerRows.length === 0) return;

    const headers = [
      'Date/Time',
      'Type',
      'Amount',
      'Skill Title',
      'Booking ID',
      'Running Balance',
    ];
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...ledgerRows.map((row) =>
        [
          formatDateTime(row.createdAt),
          row.type,
          formatSignedAmount(row.amount),
          row.offerTitle,
          row.bookingId,
          row.runningBalance,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    const csvContent = lines.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const slug = activeMember.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `skillswap-ledger-${slug}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('success', `Exported ${ledgerRows.length} ledger entries to CSV.`);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Wallet
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Time credit balance and transaction ledger for {activeMember.name}.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={ledgerRows.length === 0}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Balance Summary & System Credit Check */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Member Current Balance Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Current balance
          </p>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="font-mono text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums sm:text-5xl">
              {currentBalance}
            </span>
            <span className="text-base font-medium text-slate-600 dark:text-slate-300">
              {currentBalance === 1 ? 'credit' : 'credits'}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
            <p className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
              Starting {INITIAL_CREDITS} + ledger total (
              {formatSignedAmount(ledgerTotal)}) = {currentBalance}
            </p>
            {isReconciled ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                Reconciled ✓
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300">
                Mismatch
              </span>
            )}
          </div>
        </div>

        {/* System Credit Check Box */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                System credit check
              </h2>
              {systemCheck.matches ? (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Matched ✓</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delta {systemCheck.forfeitedCredits}</span>
                </span>
              )}
            </div>

            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-600 dark:text-slate-400">All member balances</dt>
                <dd className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {systemCheck.sumMemberBalances}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-600 dark:text-slate-400">
                  Held in active (Booked) bookings
                </dt>
                <dd className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {systemCheck.heldInActiveBookings}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400 font-mono tabular-nums">
            {systemCheck.sumMemberBalances} + {systemCheck.heldInActiveBookings} ={' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {systemCheck.actualTotal}
            </strong>{' '}
            (expected 10 × {state.members.length} = {systemCheck.expectedTotal}
            {systemCheck.matches ? ' ✓' : ''})
            {!systemCheck.matches && systemCheck.forfeitedCredits > 0 && (
              <p className="mt-1 font-sans text-slate-500 dark:text-slate-400">
                Difference of {systemCheck.forfeitedCredits} reflects partial cancellation fees
                retained outside active escrow.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Ledger Section */}
      <section
        aria-label="Transaction ledger"
        className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Transaction history
          </h2>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {ledgerRows.length} {ledgerRows.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {ledgerRows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <WalletIcon
              className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600"
              aria-hidden="true"
            />
            <p className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              No transactions yet
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600 dark:text-slate-300">
              Bookings, cancellation refunds, and mentor earnings for {activeMember.name} will
              appear here.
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
                      Date &amp; time
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Type
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Related session
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Amount
                    </th>
                    <th scope="col" className="px-6 py-3 text-right">
                      Running balance
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {ledgerRows.map((row) => {
                    const amountColor =
                      row.amount < 0
                        ? 'text-red-700 dark:text-red-400'
                        : row.amount > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-700 dark:text-slate-300';

                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-slate-50/75 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <td className="px-6 py-3.5 text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                          {formatDateTime(row.createdAt)}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className={`font-medium ${TYPE_STYLES[row.type]}`}>
                            {row.type}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {row.offerTitle}
                          </div>
                          <div className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {row.bookingId}
                          </div>
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right font-mono font-semibold whitespace-nowrap tabular-nums ${amountColor}`}
                        >
                          {formatSignedAmount(row.amount)}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap tabular-nums">
                          {row.runningBalance}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <ul className="divide-y divide-slate-200 dark:divide-slate-800 md:hidden">
              {ledgerRows.map((row) => {
                const amountColor =
                  row.amount < 0
                    ? 'text-red-700 dark:text-red-400'
                    : row.amount > 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-700 dark:text-slate-300';

                return (
                  <li key={row.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className={`text-xs font-semibold ${TYPE_STYLES[row.type]}`}>
                          {row.type}
                        </span>
                        <p className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {row.offerTitle}
                        </p>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {row.bookingId}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <p className={`font-mono text-base font-bold tabular-nums ${amountColor}`}>
                          {formatSignedAmount(row.amount)}
                        </p>
                        <p className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                          Bal: {row.runningBalance}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatDateTime(row.createdAt)}
                    </p>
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
