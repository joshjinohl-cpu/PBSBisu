"use client";
import { queryKeys } from "@/lib/queryKeys";
import { useResourceQuery } from "@/hooks/useResourceQuery";
import { fetchCreditCustomers, fetchCustomerLookups, fetchCustomerRoles, fetchCustomers } from "@/lib/queryFetchers";
export const useCustomers = (options) => useResourceQuery(queryKeys.customers, fetchCustomers, options);
export const useCustomerLookups = (options) => useResourceQuery(queryKeys.customerLookups, fetchCustomerLookups, options);
export const useCustomerRoles = (options) => useResourceQuery(queryKeys.customerRoles, fetchCustomerRoles, options);
export const useCreditCustomers = (options) => useResourceQuery(queryKeys.creditCustomers, fetchCreditCustomers, options);
