"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { fetchCreditProducts, fetchInventoryProducts, fetchProducts } from "@/lib/queryFetchers";
export const useProducts = (options) => useResourceQuery(queryKeys.products, fetchProducts, options);
export const useInventoryProducts = (options) => useResourceQuery(queryKeys.inventoryProducts, fetchInventoryProducts, options);
export const useCreditProducts = (options) => useResourceQuery(queryKeys.creditProducts, fetchCreditProducts, options);
