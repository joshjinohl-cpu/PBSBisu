import { queryKeys } from "@/lib/queryKeys";
import {
  fetchAdminReservations,
  fetchAnnouncements,
  fetchCategories,
  fetchCatalogAnnouncements,
  fetchCredits,
  fetchCreditCustomers,
  fetchCreditOrders,
  fetchCreditProducts,
  fetchCustomerLookups,
  fetchCustomerRoles,
  fetchCustomers,
  fetchCutoffs,
  fetchInventoryProducts,
  fetchOtpRequests,
  fetchProducts,
  fetchRatings,
  fetchReceipts,
  fetchSchoolYears,
  fetchServices,
  fetchStaff,
  fetchServiceCategories,
} from "@/lib/queryFetchers";

const tabQueries = {
  Inventory: [
    [queryKeys.inventoryProducts, fetchInventoryProducts],
    [queryKeys.categories, fetchCategories],
  ],
  Catalog: [[queryKeys.products, fetchProducts], [queryKeys.services, fetchServices], [queryKeys.catalogAnnouncements, fetchCatalogAnnouncements]],
  Announcements: [[queryKeys.announcements, fetchAnnouncements], [queryKeys.products, fetchProducts], [queryKeys.services, fetchServices]],
  Services: [[queryKeys.services, fetchServices], [queryKeys.serviceCategories, fetchServiceCategories]],
  Reservations: [[queryKeys.reservations, fetchAdminReservations]],
  Customers: [[queryKeys.customers, fetchCustomers], [queryKeys.customerRoles, fetchCustomerRoles], [queryKeys.customerLookups, fetchCustomerLookups]],
  Credits: [
    [queryKeys.credits, fetchCredits], [queryKeys.schoolYears, fetchSchoolYears],
    [queryKeys.creditCustomers, fetchCreditCustomers], [queryKeys.creditProducts, fetchCreditProducts], [queryKeys.creditOrders, fetchCreditOrders],
  ],
  SchoolYears: [[queryKeys.schoolYears, fetchSchoolYears]],
  Cutoffs: [[queryKeys.cutoffs, fetchCutoffs], [queryKeys.schoolYears, fetchSchoolYears]],
  Staff: [[queryKeys.staff, fetchStaff]],
  OtpRequests: [[queryKeys.otpRequests, fetchOtpRequests]],
  Ratings: [[queryKeys.ratings, fetchRatings]],
  Receipts: [[queryKeys.receipts, fetchReceipts]],
};

export function prefetchDashboardTab(queryClient, tab) {
  const queries = tabQueries[tab] || [];
  return Promise.all(queries.map(([queryKey, queryFn]) =>
    queryClient.prefetchQuery({ queryKey, queryFn })
  ));
}

export function prefetchAllDashboardTables(queryClient) {
  return Promise.all(Object.keys(tabQueries).map((tab) => prefetchDashboardTab(queryClient, tab)));
}
