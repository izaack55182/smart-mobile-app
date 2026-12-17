import { useQuery } from '@tanstack/react-query';
import { usePaginated } from '@/lib/pagination';
import { fetchCash, fetchCashSession, fetchCashSessions } from './api';

export const cashKeys = {
  current: ['cash', 'current'] as const,
  sessions: ['cash', 'sessions'] as const,
  session: (id: number) => ['cash', 'session', id] as const,
};

/** Turno actual. Se refresca seguido: las ventas en efectivo cambian el esperado. */
export const useCash = (enabled = true) => useQuery({ queryKey: cashKeys.current, queryFn: fetchCash, staleTime: 10_000, enabled });
export const useCashSessions = () => usePaginated(cashKeys.sessions, (cursor) => fetchCashSessions(cursor));
export const useCashSession = (id: number | null) => useQuery({ queryKey: cashKeys.session(id ?? 0), queryFn: () => fetchCashSession(id as number), enabled: id !== null });
