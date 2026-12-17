import { useMemo, useState, type ReactElement } from 'react';
import { ActivityIndicator, FlatList } from 'react-native';
import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';
import { EmptyState, ErrorState } from '@/components/ui/state-view';
import type { Page } from '@/lib/pagination';

type Props<T> = {
  query: UseInfiniteQueryResult<InfiniteData<Page<T>>, Error>;
  renderItem: (item: T) => ReactElement;
  keyExtractor: (item: T) => string;
  emptyTitle: string;
  emptyDescription?: string;
  /** Reemplaza el refresco por defecto (refetch) en el pull-to-refresh. */
  onRefresh?: () => Promise<unknown> | void;
  /** Oculta elementos (p. ej. ventas de cambio fusionadas con su venta original). */
  filterItem?: (item: T) => boolean;
};

// Cuerpo estándar de un listado: carga, error, vacío, scroll infinito y pull-to-refresh.
export function PaginatedList<T>({ query, renderItem, keyExtractor, emptyTitle, emptyDescription, onRefresh, filterItem }: Props<T>) {
  const [refreshing, setRefreshing] = useState(false);
  const items = useMemo(() => {
    const all = query.data?.pages.flatMap((p) => p.items) ?? [];
    return filterItem ? all.filter(filterItem) : all;
  }, [query.data, filterItem]);

  if (query.isPending) return <ActivityIndicator className="mt-16" />;
  if (query.isError && !items.length) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;

  return (
    <FlatList
      data={items}
      keyExtractor={keyExtractor}
      renderItem={({ item }) => renderItem(item)}
      contentContainerClassName="gap-3 px-5 pb-28"
      keyboardShouldPersistTaps="handled"
      refreshing={refreshing || (query.isRefetching && !query.isFetchingNextPage)}
      onRefresh={async () => {
        setRefreshing(true);
        try {
          await (onRefresh ? onRefresh() : query.refetch());
        } finally {
          setRefreshing(false);
        }
      }}
      onEndReachedThreshold={0.5}
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage();
      }}
      ListEmptyComponent={<EmptyState title={emptyTitle} description={emptyDescription} />}
      ListFooterComponent={
        query.isFetchingNextPage ? (
          <ActivityIndicator className="py-4" />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => query.fetchNextPage()} />
        ) : undefined
      }
    />
  );
}
