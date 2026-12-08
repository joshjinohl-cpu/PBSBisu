"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { fetchSchoolYears } from "@/lib/queryFetchers";
export const useSchoolYears = (options) => useResourceQuery(queryKeys.schoolYears, fetchSchoolYears, options);
