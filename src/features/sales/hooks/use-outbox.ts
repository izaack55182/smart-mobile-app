import { useQuery } from '@tanstack/react-query';
import { listOutbox } from '../outbox/outbox-store';

export const outboxKeys = { all: ['outbox'] as const };

/** Ventas pendientes de enviar y rechazadas (guardadas en el teléfono). */
export function useOutbox() {
  const query = useQuery({ queryKey: outboxKeys.all, queryFn: listOutbox });
  const sales = query.data ?? [];
  return {
    sales,
    pending: sales.filter((s) => s.status === 'pending'),
    rejected: sales.filter((s) => s.status === 'rejected'),
    isLoading: query.isPending,
  };
}
