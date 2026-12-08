"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
export const useReportStats = (queryFn, options) => useResourceQuery(queryKeys.reportStats, queryFn, options);
export const useReportData = (type, range, queryFn, options) => useResourceQuery(queryKeys.reportData(type, range), queryFn, options);
