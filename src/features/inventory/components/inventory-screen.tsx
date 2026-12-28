import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScreenHeader } from '@/routes/layout/components/screen-header';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Chip } from '@/components/ui/chip';
import { PaginatedList } from '@/components/ui/paginated-list';
import { PERMISSIONS } from '@/constants/permissions';
import { useSession } from '@/features/auth/session';
import { useDebounced } from '@/hooks/use-debounced';
import { formatDateShort } from '@/lib/format';
import { MOVEMENT_COLORS, MOVEMENT_META, STOCK_MOVEMENT_TYPES } from '../constants';
import { useStockMovements } from '../hooks/use-stock-movements';
import type { StockMovement, StockMovementFilters, StockMovementType } from '../types';

function MovementRow({ m, showUser }: { m: StockMovement; showUser: boolean }) {
  const meta = MOVEMENT_META[m.type] ?? { icon: 'ellipse', color: MOVEMENT_COLORS.neutral, short: m.type };
  const positive = m.quantity > 0;
  const qtyColor = positive ? MOVEMENT_COLORS.in : MOVEMENT_COLORS.out;
  return (
    <View className="gap-2 rounded-3xl border border-border bg-card p-3">
      <View className="flex-row items-center gap-3">
        <View className="size-11 items-center justify-center rounded-full" style={{ backgroundColor: `${meta.color}1f` }}>
          <Ionicons name={meta.icon as keyof typeof Ionicons.glyphMap} size={22} color={meta.color} />
        </View>

        <View className="flex-1 gap-0.5">
          <Text className="text-body-md font-inter-semibold text-foreground" numberOfLines={1}>
            {m.productName ?? 'Producto eliminado'}
          </Text>
          {m.variantName ? (
            <Text className="text-body-sm text-muted-foreground" numberOfLines={1}>
              {m.variantName}
            </Text>
          ) : null}
          <View className="mt-0.5 flex-row items-center gap-2">
            <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: `${meta.color}1f` }}>
              <Text className="text-body-xs font-inter-semibold" style={{ color: meta.color }}>
                {meta.short}
              </Text>
            </View>
            <Text className="text-body-xs text-muted-foreground">{formatDateShort(m.createdAt)}</Text>
          </View>
        </View>

        <View className="items-end">
          <Text className="text-h3 font-inter-bold" style={{ color: qtyColor }}>
            {positive ? `+${m.quantity}` : m.quantity}
          </Text>
          <Text className="text-body-xs text-muted-foreground">
            {m.stockBefore} → {m.stockAfter}
          </Text>
        </View>
      </View>

      {(showUser && m.userName) || m.notes ? (
        <View className="gap-1 border-t border-border pt-2">
          {showUser && m.userName ? (
            <View className="flex-row items-center gap-1.5">
              <Ionicons name="person-outline" size={13} color="#717171" />
              <Text className="text-body-xs text-muted-foreground">{m.userName}</Text>
            </View>
          ) : null}
          {m.notes ? (
            <View className="flex-row items-start gap-1.5">
              <Ionicons name="chatbubble-outline" size={13} color="#717171" style={{ marginTop: 1 }} />
              <Text className="flex-1 text-body-xs text-muted-foreground" numberOfLines={2}>
                {m.notes}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function InventoryScreen() {
  const { can } = useSession();
  // Registrar entradas necesita product.stock y consultar el catálogo (product.view).
  // Sin este permiso el servidor manda userName null y la búsqueda no coincide con usuarios.
  const canSeeUsers = can(PERMISSIONS.productMovementsUsers);
  const canRegister = can(PERMISSIONS.productStock) && can(PERMISSIONS.productView);
  const [search, setSearch] = useState('');
  const [type, setType] = useState<StockMovementType | undefined>();
  const debounced = useDebounced(search.trim());
  const filters = useMemo<StockMovementFilters>(() => ({ search: debounced || undefined, type }), [debounced, type]);
  const query = useStockMovements(filters);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <KeyboardAvoidingView className="flex-1" behavior="padding">
      <View className="gap-3 px-5 pb-3 pt-2">
        <ScreenHeader title="Inventario" right={canRegister ? (
            <Pressable
              onPress={() => router.push('/stock-entry')}
              accessibilityRole="button"
              className="h-10 flex-row items-center gap-2 rounded-full bg-primary px-4 active:opacity-80"
            >
              <Ionicons name="barcode-outline" size={18} color="#fff" />
              <Text className="text-body-sm font-inter-medium text-primary-foreground">Registrar</Text>
            </Pressable>
          ) : null} />
        <Input
          className="h-12"
          placeholder={canSeeUsers ? 'Buscar producto, SKU, usuario o nota' : 'Buscar producto, SKU o nota'}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          <Chip label="Todos" selected={!type} onPress={() => setType(undefined)} />
          {STOCK_MOVEMENT_TYPES.map((t) => (
            <Chip key={t} label={MOVEMENT_META[t].short} selected={type === t} onPress={() => setType(t)} />
          ))}
        </ScrollView>
      </View>
      <PaginatedList
        query={query}
        keyExtractor={(m) => String(m.id)}
        renderItem={(m) => <MovementRow m={m} showUser={canSeeUsers} />}
        emptyTitle="Sin movimientos"
        emptyDescription="No hay movimientos de inventario con estos filtros."
      />
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
