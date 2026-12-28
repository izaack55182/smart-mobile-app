/** Minúsculas y sin acentos, para buscar "funda" y encontrar "Fundá". */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
