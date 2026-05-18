/** Нормализация города для сопоставления с бэкендом (trim + единые пробелы + lower). */
export function normCityKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}
