/**
 * PDF-экспорт отчётов WMS на клиенте (``jspdf`` + ``jspdf-autotable``).
 *
 * Кириллица: встраивается **Noto Sans** из ``/fonts/NotoSans-Regular.ttf`` (см. ``public/fonts``),
 * иначе jsPDF использует Helvetica и ломает русские заголовки/ячейки.
 */
import type { LowStockRow, StockLogPage, StockSummaryRow } from "@/features/reports/api/use-reports";

let _notoBase64: string | null = null;

function uint8ToBase64(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function loadNotoBase64(): Promise<string> {
  if (_notoBase64) return _notoBase64;
  const res = await fetch("/fonts/NotoSans-Regular.ttf");
  if (!res.ok) throw new Error(`Не удалось загрузить шрифт для PDF: ${res.status}`);
  const buf = await res.arrayBuffer();
  _notoBase64 = uint8ToBase64(new Uint8Array(buf));
  return _notoBase64;
}

async function loadPdfLibs(): Promise<{
  jsPDF: typeof import("jspdf").jsPDF;
  autoTable: (typeof import("jspdf-autotable"))["default"];
}> {
  const [{ jsPDF }, autoTableMod] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  return { jsPDF, autoTable: autoTableMod.default };
}

type JsPdfDoc = InstanceType<(typeof import("jspdf"))["jsPDF"]>;

async function applyUnicodeFont(doc: JsPdfDoc): Promise<void> {
  const b64 = await loadNotoBase64();
  doc.addFileToVFS("NotoSans-Regular.ttf", b64);
  doc.addFont("NotoSans-Regular.ttf", "NotoSans", "normal");
  doc.setFont("NotoSans", "normal");
}

async function baseDoc(jsPDF: (typeof import("jspdf"))["jsPDF"], title: string): Promise<JsPdfDoc> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  await applyUnicodeFont(doc);
  doc.setFontSize(14);
  doc.text("Xenia WMS", 14, 16);
  doc.setFontSize(11);
  doc.setTextColor(60, 60, 60);
  doc.text(title, 14, 24);
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(9);
  doc.text(`Сформировано: ${new Date().toLocaleString("ru-RU")}`, 14, 30);
  return doc;
}

const cellFont = { font: "NotoSans", fontStyle: "normal" as const };

/** Сводная матрица остатков (SKU × склад). */
export async function downloadStockSummaryPdf(rows: StockSummaryRow[]): Promise<void> {
  const { jsPDF, autoTable } = await loadPdfLibs();
  const doc = await baseDoc(jsPDF, "Отчёт: сводка остатков");
  autoTable(doc, {
    startY: 36,
    head: [["SKU", "Товар", "Склад (id)", "Склад", "Кол-во"]],
    body: rows.map((r) => [
      r.sku,
      r.product_name,
      String(r.warehouse_id),
      r.warehouse_name,
      String(r.quantity),
    ]),
    styles: { fontSize: 8, cellPadding: 1.5, ...cellFont },
    headStyles: { fillColor: [34, 80, 50], textColor: 255, ...cellFont },
  });
  doc.save(`xenia-stock-summary-${Date.now()}.pdf`);
}

/** Товары ниже порога min_stock. */
export async function downloadLowStockPdf(rows: LowStockRow[]): Promise<void> {
  const { jsPDF, autoTable } = await loadPdfLibs();
  const doc = await baseDoc(jsPDF, "Отчёт: низкий остаток");
  autoTable(doc, {
    startY: 36,
    head: [["SKU", "Название", "min_stock", "Всего на складах"]],
    body: rows.map((r) => [r.sku, r.name, String(r.min_stock), String(r.total_quantity)]),
    styles: { fontSize: 8, cellPadding: 1.5, ...cellFont },
    headStyles: { fillColor: [34, 80, 50], textColor: 255, ...cellFont },
  });
  doc.save(`xenia-low-stock-${Date.now()}.pdf`);
}

/** Журнал движений (страница из ответа API). */
export async function downloadStockLogPdf(page: StockLogPage): Promise<void> {
  const { jsPDF, autoTable } = await loadPdfLibs();
  const doc = await baseDoc(jsPDF, `Отчёт: журнал движений (всего записей: ${page.total})`);
  autoTable(doc, {
    startY: 36,
    head: [["ID", "Время", "SKU", "Товар", "Склад", "Δ", "До", "После", "Операция"]],
    body: page.items.map((r) => [
      String(r.id),
      r.changed_at,
      r.sku || "—",
      r.product_name || `Товар #${r.product_id}`,
      r.warehouse_name || `Склад #${r.warehouse_id}`,
      String(r.change),
      String(r.quantity_before),
      String(r.quantity_after),
      r.operation === "purchase_receive"
        ? "Приёмка"
        : r.operation === "shipment_ship"
          ? "Отгрузка"
          : r.operation,
    ]),
    styles: { fontSize: 7, cellPadding: 1, ...cellFont },
    headStyles: { fillColor: [34, 80, 50], textColor: 255, ...cellFont },
  });
  doc.save(`xenia-stock-log-${Date.now()}.pdf`);
}
