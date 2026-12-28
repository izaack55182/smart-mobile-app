import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, Pressable, View } from "react-native";
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
  type BarcodeType,
} from "expo-camera";
import { useIsFocused } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { Text } from "@/components/ui/text";
import { isTrustedRead } from "@/lib/barcode";
import { cn } from "@/lib/utils";

/** Dos lecturas iguales dentro de este tiempo cuentan como confirmadas. */
const CONFIRM_WINDOW_MS = 700;

// El recuadro que ve el usuario. Solo se leen los códigos cuyo centro cae dentro de él (más un margen):
// la cámara analiza toda la imagen, no solo el recuadro.
const FRAME_HEIGHT = 112;
const FRAME_WIDTH_RATIO = 0.8;
const FRAME_MARGIN = 12;

const BARCODE_TYPES: BarcodeType[] = [
  "ean13",
  "ean8",
  "upc_a",
  "upc_e",
  "code128",
  "code39",
  "itf14",
];

type Props = {
  onScan: (code: string) => void;
  paused?: boolean;
  className?: string;
};

export function BarcodeScanner({ onScan, paused, className }: Props) {
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  // El panel de permiso se abre solo; "Ahora no" lo cierra y queda la tarjeta para volver a abrirlo.
  const [dismissed, setDismissed] = useState(false);
  const [torch, setTorch] = useState(false);
  // Solo puede haber una cámara activa a la vez y las pestañas siguen montadas al cambiar de módulo:
  // sin desmontar al perder el foco, al regresar la vista se queda en negro.
  const focused = useIsFocused();

  // La cámara a veces entrega una lectura parcial o distinta de la real mientras enfoca. Un EAN/UPC válido se acepta
  // al instante; el resto, solo cuando sale igual dos veces seguidas. Una lectura parcial cambia en cada intento y
  // nunca se confirma, así que ya no llega a la pantalla.
  const pending = useRef({ code: "", count: 0, at: 0 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const handleScanned = useCallback(
    ({ type, data, cornerPoints }: BarcodeScanningResult) => {
      // Fuera del recuadro se ignora. Si la cámara no entrega la posición (algunos tipos en iOS), se acepta.
      if (cornerPoints?.length && size.width > 0) {
        const cx = cornerPoints.reduce((n, p) => n + p.x, 0) / cornerPoints.length;
        const cy = cornerPoints.reduce((n, p) => n + p.y, 0) / cornerPoints.length;
        const halfW = (size.width * FRAME_WIDTH_RATIO) / 2 + FRAME_MARGIN;
        const halfH = FRAME_HEIGHT / 2 + FRAME_MARGIN;
        if (Math.abs(cx - size.width / 2) > halfW || Math.abs(cy - size.height / 2) > halfH) return;
      }
      const now = Date.now();
      const p = pending.current;
      pending.current =
        p.code === data && now - p.at < CONFIRM_WINDOW_MS
          ? { code: data, count: p.count + 1, at: now }
          : { code: data, count: 1, at: now };
      if (isTrustedRead(type as BarcodeType, data) || pending.current.count >= 2) onScan(data);
    },
    [onScan, size],
  );

  // Al volver de los ajustes del teléfono se consulta el permiso de nuevo.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void getPermission();
    });
    return () => sub.remove();
  }, [getPermission]);

  if (!permission)
    return <View className={cn("h-64 rounded-3xl bg-secondary", className)} />;

  if (!permission.granted) {
    const blocked = !permission.canAskAgain;
    return (
      <View
        className={cn(
          "items-center justify-center gap-3 rounded-3xl bg-secondary p-5",
          className,
          "h-auto",
        )}
      >
        <Ionicons name="camera-outline" size={32} color="#717171" />
        <Text className="text-center text-body-sm text-muted-foreground">
          Falta el permiso de cámara para escanear.
        </Text>
        <Button
          label="Activar cámara"
          onPress={() => setDismissed(false)}
          className="h-12 px-8"
        />
        <Drawer open={focused && !dismissed} onClose={() => setDismissed(true)}>
          <View className="items-center gap-3 pb-2">
            <View className="size-20 items-center justify-center rounded-full bg-secondary">
              <Ionicons name="camera-outline" size={40} color="#090909" />
            </View>
            <Text className="text-center text-h4 font-inter-bold text-foreground">
              {blocked ? "La cámara está bloqueada" : "Permite usar la cámara"}
            </Text>
            <Text className="text-center text-body-md text-muted-foreground">
              {blocked
                ? "Abre los ajustes, entra a Permisos y activa la cámara."
                : "Se usa para escanear los códigos de barras de los productos."}
            </Text>
            <View className="mt-2 w-full gap-2">
              <Button
                label={blocked ? "Abrir ajustes" : "Permitir cámara"}
                onPress={() => {
                  setDismissed(true);
                  void (blocked ? Linking.openSettings() : requestPermission());
                }}
              />
              <Button
                label="Ahora no"
                variant="outline"
                onPress={() => setDismissed(true)}
              />
            </View>
          </View>
        </Drawer>
      </View>
    );
  }

  return (
    <View
      className={cn("h-64 overflow-hidden rounded-3xl bg-black", className)}
      onLayout={(e) => setSize(e.nativeEvent.layout)}
    >
      {focused ? (
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
          onBarcodeScanned={paused ? undefined : handleScanned}
        />
      ) : null}
      <View
        pointerEvents="none"
        className="absolute inset-0 items-center justify-center"
      >
        <View
          className={cn(
            "rounded-2xl border-2",
            paused ? "border-white/40" : "border-white",
          )}
          style={{ height: FRAME_HEIGHT, width: `${FRAME_WIDTH_RATIO * 100}%` }}
        />
      </View>
      <Pressable
        onPress={() => setTorch((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={torch ? "Apagar linterna" : "Encender linterna"}
        className="absolute right-3 top-3 size-10 items-center justify-center rounded-full bg-black/50"
      >
        <Ionicons
          name={torch ? "flash" : "flash-outline"}
          size={20}
          color="#fff"
        />
      </Pressable>
    </View>
  );
}
