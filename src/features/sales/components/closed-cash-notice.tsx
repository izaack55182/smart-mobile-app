import { useState } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { PERMISSIONS } from '@/constants/permissions';
import { useSession } from '@/features/auth/session';
import { useOnline } from '@/hooks/use-online';
import { useCash } from '@/features/cash/hooks';

// Se recuerda mientras la app siga abierta: quien eligió "Vender de todos modos" no vuelve a ver el aviso hasta reiniciarla.
let dismissed = false;

/**
 * Aviso al vender con la caja cerrada. No bloquea: vender no exige caja abierta (las ventas sin conexión nunca se frenan).
 * Solo aparece si hay red, el usuario puede ver la caja y el servidor confirma que está cerrada.
 */
export function ClosedCashNotice() {
  const { can } = useSession();
  const online = useOnline();
  const [hidden, setHidden] = useState(dismissed);
  const cash = useCash(can(PERMISSIONS.cashView) && online);

  if (hidden || !online || cash.data?.open !== false) return null;
  const canOpen = can(PERMISSIONS.cashManage);

  return (
    <View className="gap-3 rounded-2xl border border-amber-300 bg-amber-100 p-3">
      <View className="flex-row items-start gap-2">
        <Ionicons name="lock-closed" size={18} color="#b45309" />
        <View className="flex-1">
          <Text className="text-body-md font-inter-semibold text-amber-700">La caja está cerrada</Text>
          <Text className="text-body-xs text-amber-700">
            {canOpen ? 'Ábrela para llevar el efectivo del día y hacer el corte.' : 'Pide que la abran para llevar el efectivo del día.'}
          </Text>
        </View>
      </View>
      <View className="flex-row gap-2">
        {canOpen ? (
          <View className="flex-1">
            <Button label="Abrir caja" onPress={() => router.push('/cash')} />
          </View>
        ) : null}
        <View className="flex-1">
          <Button
            label="Vender de todos modos"
            variant="outline"
            onPress={() => {
              dismissed = true;
              setHidden(true);
            }}
          />
        </View>
      </View>
    </View>
  );
}
