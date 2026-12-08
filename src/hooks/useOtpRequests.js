"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { fetchOtpRequests } from "@/lib/queryFetchers";
export const useOtpRequests = (options) => useResourceQuery(queryKeys.otpRequests, fetchOtpRequests, options);
