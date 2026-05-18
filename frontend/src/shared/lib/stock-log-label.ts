/** Человекочитаемая операция журнала остатков (совпадает с ``StockService``). */
export function stockLogOperationRu(operation: string): string {
  switch (operation) {
    case "purchase_receive":
      return "Приёмка";
    case "shipment_ship":
      return "Отгрузка";
    default:
      return operation;
  }
}
