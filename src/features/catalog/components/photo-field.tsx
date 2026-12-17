import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { ProductImage } from '@/components/ui/product-image';
import { Text } from '@/components/ui/text';
import { useFeedback } from '@/components/feedback/feedback-provider';
import type { LocalPhoto } from '../api/variants';

/** Foto de una variante: vista previa y botones para tomarla, elegirla de la galería o quitarla. */
export function PhotoField({ uri, onPick, onRemove, disabled }: { uri: string | null; onPick: (photo: LocalPhoto) => void; onRemove: () => void; disabled?: boolean }) {
  const feedback = useFeedback();

  const handle = (result: ImagePicker.ImagePickerResult) => {
    if (result.canceled) return;
    const a = result.assets[0];
    onPick({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName, fileSize: a.fileSize });
  };
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [1, 1] };
  const take = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return feedback.error({ title: 'Sin permiso de cámara', description: 'Actívalo en los ajustes del teléfono o elige una foto de la galería.' });
    handle(await ImagePicker.launchCameraAsync(options));
  };
  const pick = async () => handle(await ImagePicker.launchImageLibraryAsync(options));

  return (
    <View className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3">
      <ProductImage uri={uri} size={64} />
      <View className="flex-1 gap-2">
        <Text className="text-body-sm font-inter-semibold text-foreground">Foto (opcional)</Text>
        <View className="flex-row flex-wrap gap-2">
          <Pressable onPress={() => void take()} disabled={disabled} accessibilityRole="button" className="h-9 flex-row items-center gap-1.5 rounded-full bg-primary px-3.5 active:opacity-80">
            <Ionicons name="camera-outline" size={16} color="#fff" />
            <Text className="text-body-sm font-inter-medium text-primary-foreground">Tomar</Text>
          </Pressable>
          <Pressable onPress={() => void pick()} disabled={disabled} accessibilityRole="button" className="h-9 flex-row items-center gap-1.5 rounded-full bg-secondary px-3.5 active:opacity-80">
            <Ionicons name="images-outline" size={16} color="#090909" />
            <Text className="text-body-sm font-inter-medium text-foreground">Galería</Text>
          </Pressable>
          {uri ? (
            <Pressable onPress={onRemove} disabled={disabled} accessibilityRole="button" accessibilityLabel="Quitar foto" className="size-9 items-center justify-center rounded-full bg-secondary active:opacity-80">
              <Ionicons name="trash-outline" size={16} color="#717171" />
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}
