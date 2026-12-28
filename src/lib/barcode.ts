import type { BarcodeType } from 'expo-camera';

/** Dígito verificador GS1 (EAN-13, EAN-8, UPC-A): el último dígito se calcula con los anteriores. */
function gs1CheckDigitOk(digits: string): boolean {
  if (!/^\d+$/.test(digits)) return false;
  const body = digits.slice(0, -1);
  let sum = 0;
  // Se pesa de derecha a izquierda: 3, 1, 3, 1…
  for (let i = 0; i < body.length; i++) sum += Number(body[body.length - 1 - i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1]);
}

const GS1_LENGTH: Partial<Record<BarcodeType, number>> = { ean13: 13, ean8: 8, upc_a: 12 };

/**
 * ¿Es una lectura confiable por sí sola? Un EAN/UPC con dígito verificador correcto casi nunca es una lectura
 * parcial. Cualquier otra (Code 39, ITF, Code 128, o un EAN sin verificador válido) puede salir cortada o
 * mezclada, y se exige leerla igual dos veces seguidas antes de aceptarla.
 */
export function isTrustedRead(type: BarcodeType, data: string): boolean {
  const length = GS1_LENGTH[type];
  return length !== undefined && data.length === length && gs1CheckDigitOk(data);
}
