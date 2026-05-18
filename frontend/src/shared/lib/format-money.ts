/** Формат цены для интерфейса (рубль, неразрывный пробел в числе через ru-RU). */
export function formatRub(value: string | number): string {
  const raw = typeof value === "string" ? Number(value.replace(",", ".")) : value;
  if (!Number.isFinite(raw)) return typeof value === "string" ? value : String(value);
  return `${raw.toLocaleString("ru-RU", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₽`;
}
