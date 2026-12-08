"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { fetchCategories, fetchServiceCategories } from "@/lib/queryFetchers";
export const useCategories = (options) => useResourceQuery(queryKeys.categories, fetchCategories, options);
export const useServiceCategories = (options) => useResourceQuery(queryKeys.serviceCategories, fetchServiceCategories, options);
