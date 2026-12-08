"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { fetchRatings } from "@/lib/queryFetchers";
export const useRatings = (options) => useResourceQuery(queryKeys.ratings, fetchRatings, options);
