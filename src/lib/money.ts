/** Texto en pesos ("125.5") -> centavos enteros. Vacío o inválido = 0. */
export function pesosToCents(raw: string | number | null | undefined): number {
  const n = Number(raw);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

/** Centavos -> texto en pesos para un campo numérico ("12550" -> "125.5"). */
export function centsToPesos(cents: number): string {
  return cents ? String(cents / 100) : '';
}
