import { ActivityIndicator, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { formatCents } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCloseout } from '../hooks/use-closeout';
import { useSalesReport } from '../hooks/use-sales';
import { netOf, returnedOf } from '../pdf/quick-report-pdf';

/** Resumen del día que se está viendo en la lista de ventas (hoy o un día anterior): neto, ventas y cambios. */
export function DaySummaryCard({ dateKey, label, sellerId }: { dateKey: string; label: string; sellerId?: number }) {
  const { data, isPending } = useSalesReport({ date: dateKey, sellerId });
  const report = data?.report;
  // Sin `sale.report` el servidor solo cuenta lo vendido por el propio usuario, aunque la lista muestre todas las ventas.
  const own = data ? !data.canSeeAllSellers : false;
  const closeout = useCloseout(report);
  const adj = closeout && closeout.ready && closeout.consistent ? closeout : null;

  if (isPending) return <ActivityIndicator className="mb-3 self-start px-5" />;
  if (!report) return null;

  const sales = adj ? adj.salesCount : report.summary.salesCount;
  const returned = returnedOf(report, adj);
  const cancelled = report.summary.cancelledCount;

  return (
    <View className="mx-5 mb-3 flex-row items-end justify-between gap-3 rounded-3xl border border-border bg-card p-4">
      <View className="shrink">
        <Text className="text-body-xs font-inter-medium text-muted-foreground">{own ? 'Tu venta neta' : 'Venta neta'} · {label}</Text>
        <Text className="text-h2 font-inter-bold text-foreground" adjustsFontSizeToFit numberOfLines={1}>{formatCents(netOf(report, adj))}</Text>
        {own ? <Text className="text-body-xs text-muted-foreground">Solo tus ventas; no incluye las de otros vendedores.</Text> : null}
      </View>
      <View className="items-end">
        <Text className="text-body-md font-inter-semibold text-foreground">{sales} {sales === 1 ? 'venta' : 'ventas'}</Text>
        {returned > 0 ? <Text className="text-body-xs text-amber-700">En cambios {formatCents(returned)}</Text> : null}
        {cancelled > 0 ? <Text className={cn('text-body-xs text-destructive')}>{cancelled} {cancelled === 1 ? 'cancelada' : 'canceladas'}</Text> : null}
      </View>
    </View>
  );
}
