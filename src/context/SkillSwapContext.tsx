import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  bookSlot as engineBookSlot,
  cancelBooking as engineCancelBooking,
  completeBooking as engineCompleteBooking,
  createOffer as engineCreateOffer,
  getBalance,
  getOfferAverageRating,
  getState,
  rateBooking as engineRateBooking,
  resetDemo as engineResetDemo,
  type CreateOfferInput,
  type Member,
  type SkillSwapState,
} from '../engine.ts';

export const ACTIVE_MEMBER_STORAGE_KEY = 'skillswap_active_member_v1';
export const THEME_STORAGE_KEY = 'skillswap_theme_v1';

export type ThemeMode = 'light' | 'dark';
export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
}

interface SkillSwapContextValue {
  state: SkillSwapState;
  activeMemberId: string;
  activeMember: Member;
  activeBalance: number;
  setActiveMemberId: (memberId: string) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  getMemberBalance: (memberId: string) => number;
  getOfferRating: (offerId: string) => { average: number; count: number };
  refreshState: () => void;
  bookSlot: (slotId: string) => ReturnType<typeof engineBookSlot>;
  cancelBooking: (bookingId: string) => ReturnType<typeof engineCancelBooking>;
  completeBooking: (bookingId: string) => ReturnType<typeof engineCompleteBooking>;
  rateBooking: (bookingId: string, stars: number) => ReturnType<typeof engineRateBooking>;
  createOffer: (data: CreateOfferInput) => ReturnType<typeof engineCreateOffer>;
  resetDemo: () => void;
  toasts: ToastItem[];
  showToast: (type: ToastType, message: string) => void;
  dismissToast: (id: string) => void;
}

const SkillSwapContext = createContext<SkillSwapContextValue | null>(null);

function loadPersistedMemberId(members: Member[]): string {
  try {
    const saved = window.localStorage.getItem(ACTIVE_MEMBER_STORAGE_KEY);
    if (saved && members.some((m) => m.id === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage read failures
  }
  return members[0]?.id ?? 'm1';
}

function loadPersistedTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // Ignore storage read failures
  }
  return 'light';
}

export function SkillSwapProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SkillSwapState>(() => getState());
  const [activeMemberId, setActiveMemberIdState] = useState<string>(() =>
    loadPersistedMemberId(getState().members)
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadPersistedTheme());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write failures
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (type: ToastType, message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, message }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast]
  );

  const refreshState = useCallback(() => {
    setState(getState());
  }, []);

  const setActiveMemberId = useCallback(
    (memberId: string) => {
      const currentMembers = getState().members;
      const target = currentMembers.find((m) => m.id === memberId);
      if (!target) return;
      try {
        window.localStorage.setItem(ACTIVE_MEMBER_STORAGE_KEY, memberId);
      } catch {
        // Ignore storage write failures
      }
      setActiveMemberIdState(memberId);
      showToast('info', `Now acting as ${target.name}`);
    },
    [showToast]
  );

  const activeMember = useMemo(() => {
    return (
      state.members.find((m) => m.id === activeMemberId) ??
      state.members[0] ?? { id: 'm1', name: 'Aarav Sharma' }
    );
  }, [state.members, activeMemberId]);

  const activeBalance = useMemo(() => {
    return getBalance(activeMember.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.ledger, activeMember.id]);

  const getMemberBalance = useCallback(
    (memberId: string) => {
      void state.ledger;
      return getBalance(memberId);
    },
    [state.ledger]
  );

  const getOfferRating = useCallback(
    (offerId: string) => {
      void state.ratings;
      return getOfferAverageRating(offerId);
    },
    [state.ratings]
  );

  const bookSlot = useCallback(
    (slotId: string) => {
      const res = engineBookSlot(activeMember.id, slotId);
      refreshState();
      if (res.ok) {
        showToast('success', `Session booked (${res.booking.id}).`);
      } else {
        showToast('error', res.error);
      }
      return res;
    },
    [activeMember.id, refreshState, showToast]
  );

  const cancelBooking = useCallback(
    (bookingId: string) => {
      const res = engineCancelBooking(activeMember.id, bookingId);
      refreshState();
      if (res.ok) {
        showToast(
          'success',
          `Booking cancelled. Refunded ${res.refundAmount} credit${res.refundAmount === 1 ? '' : 's'}.`
        );
      } else {
        showToast('error', res.error);
      }
      return res;
    },
    [activeMember.id, refreshState, showToast]
  );

  const completeBooking = useCallback(
    (bookingId: string) => {
      const res = engineCompleteBooking(activeMember.id, bookingId);
      refreshState();
      if (res.ok) {
        showToast('success', `Session marked completed (+${res.ledgerEntry.amount} credits).`);
      } else {
        showToast('error', res.error);
      }
      return res;
    },
    [activeMember.id, refreshState, showToast]
  );

  const rateBooking = useCallback(
    (bookingId: string, stars: number) => {
      const res = engineRateBooking(activeMember.id, bookingId, stars);
      refreshState();
      if (res.ok) {
        showToast('success', `Thanks for rating this session ${stars}/5!`);
      } else {
        showToast('error', res.error);
      }
      return res;
    },
    [activeMember.id, refreshState, showToast]
  );

  const createOffer = useCallback(
    (data: CreateOfferInput) => {
      const res = engineCreateOffer(activeMember.id, data);
      refreshState();
      if (res.ok) {
        showToast('success', `Published "${res.offer.title}".`);
      } else {
        showToast('error', res.error);
      }
      return res;
    },
    [activeMember.id, refreshState, showToast]
  );

  const resetDemo = useCallback(() => {
    const res = engineResetDemo();
    if (res.ok) {
      setState(res.state);
      if (!res.state.members.some((m) => m.id === activeMemberId)) {
        const fallback = res.state.members[0]?.id ?? 'm1';
        setActiveMemberIdState(fallback);
        try {
          window.localStorage.setItem(ACTIVE_MEMBER_STORAGE_KEY, fallback);
        } catch {
          // Ignore storage write failures
        }
      }
      showToast('success', 'Demo data has been reset to initial state.');
    }
  }, [activeMemberId, showToast]);

  const value = useMemo<SkillSwapContextValue>(
    () => ({
      state,
      activeMemberId: activeMember.id,
      activeMember,
      activeBalance,
      setActiveMemberId,
      theme,
      toggleTheme,
      getMemberBalance,
      getOfferRating,
      refreshState,
      bookSlot,
      cancelBooking,
      completeBooking,
      rateBooking,
      createOffer,
      resetDemo,
      toasts,
      showToast,
      dismissToast,
    }),
    [
      state,
      activeMember,
      activeBalance,
      setActiveMemberId,
      theme,
      toggleTheme,
      getMemberBalance,
      getOfferRating,
      refreshState,
      bookSlot,
      cancelBooking,
      completeBooking,
      rateBooking,
      createOffer,
      resetDemo,
      toasts,
      showToast,
      dismissToast,
    ]
  );

  return <SkillSwapContext.Provider value={value}>{children}</SkillSwapContext.Provider>;
}

export function useSkillSwap(): SkillSwapContextValue {
  const ctx = useContext(SkillSwapContext);
  if (!ctx) {
    throw new Error('useSkillSwap must be used inside a SkillSwapProvider');
  }
  return ctx;
}
