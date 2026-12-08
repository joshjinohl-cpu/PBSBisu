"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { fetchAnnouncements, fetchCatalogAnnouncements } from "@/lib/queryFetchers";
export const useAnnouncements = (options) => useResourceQuery(queryKeys.announcements, fetchAnnouncements, options);
export const useCatalogAnnouncements = (options) => useResourceQuery(queryKeys.catalogAnnouncements, fetchCatalogAnnouncements, options);
