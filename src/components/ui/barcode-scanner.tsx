import { useState } from "react";
import { Pressable, View } from "react-native";
import {
  CameraView,
  useCameraPermissions,
  type BarcodeType,
} from "expo-camera";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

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
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);

  if (!permission)
    return <View className={cn("h-64 rounded-3xl bg-secondary", className)} />;

  if (!permission.granted) {
    return (
      <View
        className={cn(
          "items-center justify-center gap-3 rounded-3xl bg-secondary p-6",
          className,
        )}
      >
        <Ionicons name="camera-outline" size={36} color="#717171" />
        <Text className="text-center text-body-md text-foreground">
          {permission.canAskAgain
            ? "Necesitamos la cámara para escanear códigos de barras."
            : "El permiso de cámara está bloqueado. Actívalo en los ajustes del teléfono."}
        </Text>
        {permission.canAskAgain ? (
          <Button
            label="Permitir cámara"
            onPress={requestPermission}
            className="px-8"
          />
        ) : null}
      </View>
    );
  }

  return (
    <View
      className={cn("h-64 overflow-hidden rounded-3xl bg-black", className)}
    >
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
        onBarcodeScanned={paused ? undefined : ({ data }) => onScan(data)}
      />
      <View
        pointerEvents="none"
        className="absolute inset-0 items-center justify-center"
      >
        <View
          className={cn(
            "h-28 w-4/5 rounded-2xl border-2",
            paused ? "border-white/40" : "border-white",
          )}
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
