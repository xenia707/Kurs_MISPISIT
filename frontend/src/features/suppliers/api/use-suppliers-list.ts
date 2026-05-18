import { useQuery } from "@tanstack/react-query";
import { apiFetch, apiList } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";

export type SupplierRow = {
  id: number;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  is_active: boolean;
  category_ids: number[];
  service_cities: string[];
};

export function useSuppliersList(limit = 200) {
  return useQuery({
    queryKey: qk.suppliers(limit),
    queryFn: () =>
      apiFetch<SupplierRow[]>(apiList("/api/suppliers", { skip: 0, limit })),
  });
}
