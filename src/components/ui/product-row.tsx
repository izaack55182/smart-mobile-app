import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '@/components/ui/badge';
import { ProductImage } from '@/components/ui/product-image';
import { Text } from '@/components/ui/text';
import { formatCents } from '@/lib/format';
import { cn } from '@/lib/utils';

type Props = {
  item: {
    productName: string;
    variantName: string;
    sku: string | null;
    imageUrl: string | null;
    priceCents: number;
    stockQuantity: number;
    status: string;
  };
  onPress: () => void;
  /** Icono de la derecha: `add` cuando tocar la fila agrega el producto. */
  action?: 'open' | 'add';
};

/**
 * Fila de resultados del catálogo. El título es la variante: el nombre del producto suele ser
 * genérico ("Cargadores") y se repite en toda la lista.
 */
export function ProductRow({ item, onPress, action = 'open' }: Props) {
  const outOfStock = item.stockQuantity <= 0;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3 active:opacity-80">
      <ProductImage uri={item.imageUrl} size={76} />
      <View className="flex-1 gap-0.5">
        <Text className="text-body-md font-inter-semibold text-foreground" numberOfLines={2}>{item.variantName || item.productName}</Text>
        <Text className="text-body-xs text-muted-foreground" numberOfLines={1}>{[item.variantName ? item.productName : null, item.sku].filter(Boolean).join(' · ')}</Text>
        <View className="mt-1 flex-row items-center justify-between gap-2">
          <Text className="text-body-lg font-inter-bold text-foreground">{formatCents(item.priceCents)}</Text>
          <Text className={cn('text-body-xs font-inter-medium', outOfStock ? 'text-destructive' : 'text-emerald-700')}>
            {outOfStock ? 'Sin stock' : `${item.stockQuantity} en stock`}
          </Text>
        </View>
        {item.status !== 'active' ? <Badge label={item.status === 'draft' ? 'Borrador' : 'Archivada'} tone="warning" /> : null}
      </View>
      {action === 'add' ? <Ionicons name="add-circle" size={30} color="#090909" /> : <Ionicons name="chevron-forward" size={18} color="#717171" />}
    </Pressable>
  );
}
