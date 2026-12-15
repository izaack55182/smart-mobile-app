import { Text as RNText, type TextProps } from 'react-native';

const HAS_FONT = /font-inter/;
const HAS_COLOR = /text-(foreground|primary|secondary|muted|accent|card|destructive|white|black|\[#)/;

// Texto base: Inter y color de tema por defecto, salvo que className ya indique fuente o color
// (en React Native el orden de clases en conflicto no es confiable, por eso no se duplican).
export function Text({ className = '', ...rest }: TextProps & { className?: string }) {
  const base = `${HAS_FONT.test(className) ? '' : 'font-inter '}${HAS_COLOR.test(className) ? '' : 'text-foreground '}`;
  return <RNText className={`${base}${className}`} {...rest} />;
}
