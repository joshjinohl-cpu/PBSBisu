"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { fetchStaff } from "@/lib/queryFetchers";
export const useStaff = (options) => useResourceQuery(queryKeys.staff, fetchStaff, options);
