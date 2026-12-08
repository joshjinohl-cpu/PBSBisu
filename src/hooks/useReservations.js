"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { fetchAdminReservations, fetchMyReservations } from "@/lib/queryFetchers";
export const useReservations = (options) => useResourceQuery(queryKeys.reservations, fetchAdminReservations, options);
export const useMyReservations = (userId, options) => useResourceQuery(queryKeys.myReservations(userId), () => fetchMyReservations(userId), { enabled: Boolean(userId), ...options });
