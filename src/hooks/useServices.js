"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { fetchServices } from "@/lib/queryFetchers";
export const useServices = (options) => useResourceQuery(queryKeys.services, fetchServices, options);
