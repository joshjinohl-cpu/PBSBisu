"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { fetchCredits } from "@/lib/queryFetchers";
export const useCredits = (options) => useResourceQuery(queryKeys.credits, fetchCredits, options);
