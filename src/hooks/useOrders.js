"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { fetchCreditOrders } from "@/lib/queryFetchers";
export const useOrders = (queryFn, options) => useResourceQuery(queryKeys.orders, queryFn, options);
export const useServiceInquiries = (queryFn, options) => useResourceQuery(queryKeys.serviceInquiries, queryFn, options);
export const useCreditOrders = (options) => useResourceQuery(queryKeys.creditOrders, fetchCreditOrders, options);
