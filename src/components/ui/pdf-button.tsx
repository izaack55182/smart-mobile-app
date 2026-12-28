import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';
import { Text } from '@/components/ui/text';
import { useFeedback } from '@/components/feedback/feedback-provider';
import { previewPdf, sharePdf } from '@/lib/pdf';

type Props = {
  /** Arma el HTML del reporte (puede consultar datos antes). */
  buildHtml: () => Promise<string> | string;
  /** Nombre del archivo PDF al compartir. */
  fileName: string;
  title?: string;
};

/** Botón de ícono que abre las opciones del PDF: vista previa (para revisar el diseño) o compartir el archivo. */
export function PdfButton({ buildHtml, fileName, title = 'Reporte en PDF' }: Props) {
  const feedback = useFeedback();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<'preview' | 'share' | null>(null);

  const run = async (kind: 'preview' | 'share') => {
    setBusy(kind);
    try {
      const html = await buildHtml();
      if (kind === 'preview') await previewPdf(html);
      else await sharePdf(html, fileName);
      setOpen(false);
    } catch (e) {
      setOpen(false);
      feedback.error({ title: 'No se pudo generar el PDF', description: e instanceof Error ? e.message : 'Intenta de nuevo.', cause: e });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={title} className="size-10 items-center justify-center rounded-full bg-secondary active:opacity-70">
        <Ionicons name="document-text-outline" size={20} color="#090909" />
      </Pressable>
      <Drawer open={open} onClose={() => setOpen(false)} dismissible={!busy}>
        <View className="gap-3 px-5 pb-2">
          <Text className="text-center text-h4 font-inter-bold text-foreground">{title}</Text>
          <Button label="Compartir PDF" loading={busy === 'share'} disabled={!!busy} onPress={() => void run('share')} />
          <Button label="Vista previa" variant="outline" loading={busy === 'preview'} disabled={!!busy} onPress={() => void run('preview')} />
          {busy ? <ActivityIndicator className="self-center" /> : null}
        </View>
      </Drawer>
    </>
  );
}
