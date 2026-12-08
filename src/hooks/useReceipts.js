"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { fetchReceipts } from "@/lib/queryFetchers";
export const useReceipts = (options) => useResourceQuery(queryKeys.receipts, fetchReceipts, options);
export const useReceiptOptions = (queryFn, options) => useResourceQuery(queryKeys.receiptOptions, queryFn, options);
