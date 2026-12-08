"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { fetchCutoffs } from "@/lib/queryFetchers";
export const useCutoffs = (options) => useResourceQuery(queryKeys.cutoffs, fetchCutoffs, options);
