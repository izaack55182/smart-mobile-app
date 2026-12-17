import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import { PERMISSIONS } from '@/constants/permissions';

type IconName = ComponentProps<typeof Ionicons>['name'];

// `name` = nombre del archivo de ruta en src/app/(app)/. Sin `permission` = visible para todos.
export const NAV_ITEMS: { name: string; label: string; icon: IconName; iconActive: IconName; permission?: string }[] = [
  { name: 'index', label: 'Inicio', icon: 'home-outline', iconActive: 'home' },
  { name: 'sell', label: 'Vender', icon: 'cart-outline', iconActive: 'cart', permission: PERMISSIONS.saleCreate },
  { name: 'catalog', label: 'Precios', icon: 'pricetags-outline', iconActive: 'pricetags', permission: PERMISSIONS.productView },
  { name: 'sales', label: 'Ventas', icon: 'receipt-outline', iconActive: 'receipt', permission: PERMISSIONS.saleView },
  { name: 'inventory', label: 'Inventario', icon: 'cube-outline', iconActive: 'cube', permission: PERMISSIONS.productMovements },
];
