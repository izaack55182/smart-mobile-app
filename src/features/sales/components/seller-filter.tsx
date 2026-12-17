import { View } from 'react-native';
import { Avatar } from '@/components/ui/avatar';
import { Select } from '@/components/ui/select';
import { Text } from '@/components/ui/text';
import { useSalesReport } from '../hooks/use-sales';

/**
 * Filtro de vendedor para las listas. Con `sale.report` el servidor deja ver a todos y filtrar por uno;
 * sin él las listas ya vienen solo con lo propio, y se avisa. `dateKey` acota de qué día salen los vendedores.
 */
export function SellerFilter({ dateKey, value, onChange, noun = 'ventas' }: { dateKey?: string; value?: number; onChange: (id: number | undefined) => void; noun?: string }) {
  // Los vendedores salen del reporte (solo vienen con `sale.report`); sin día elegido, los del mes.
  const { data } = useSalesReport(dateKey ? { date: dateKey } : { period: 'month' });
  if (!data) return null;

  if (!data.canSeeAllSellers) {
    return <Text className="px-5 pb-3 text-body-xs text-muted-foreground">Mostrando solo tus {noun}.</Text>;
  }
  if (!data.sellers.length && !value) return null;
  return (
    <View className="px-5 pb-3">
      <Select
        value={value ?? 0}
        options={[
          { value: 0, label: 'Todos los vendedores', leading: (size) => <Avatar icon="people-outline" size={size} /> },
          ...data.sellers.map((v) => ({ value: v.id, label: v.name, leading: (size: number) => <Avatar name={v.name} size={size} /> })),
        ]}
        onChange={(v) => onChange(v || undefined)}
        title="Vendedor"
      />
    </View>
  );
}
