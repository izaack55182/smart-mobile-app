import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export { esc, pdfDocument, pdfSection } from './pdf-html';

/** Abre la vista previa del sistema (con opción de imprimir o guardar) sin generar archivo: sirve para revisar el diseño. */
export async function previewPdf(html: string) {
  await Print.printAsync({ html });
}

/**
 * Genera el PDF a partir del HTML y abre el menú de compartir (WhatsApp, correo, guardar…).
 * El PDF se pide en base64 y se escribe en la caché de la app con un nombre legible. No se comparte ni se lee el
 * archivo temporal de expo-print: en Android/Expo Go eso falla ("Not allowed to read file under given URL" /
 * "missing read permission"), mientras que la caché de la propia app sí es accesible.
 */
export async function sharePdf(html: string, fileName: string, size?: { width: number; height: number }) {
  const { base64 } = await Print.printToFileAsync({ html, base64: true, ...size });
  if (!base64) throw new Error('No se pudo generar el PDF.');

  const safe = fileName.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'reporte';
  const dest = new File(Paths.cache, `${safe}.pdf`);
  if (dest.exists) dest.delete();
  dest.create();
  await dest.write(base64, { encoding: 'base64' });

  if (!(await Sharing.isAvailableAsync())) throw new Error('Compartir no está disponible en este dispositivo.');
  await Sharing.shareAsync(dest.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: safe });
}
