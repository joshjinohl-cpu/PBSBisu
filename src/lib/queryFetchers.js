import { appFetch } from "@/lib/clientAuth";
import { supabase } from "@/lib/supabase";

async function getJson(url) {
  const response = await appFetch(url);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || data.message || `Request failed (${response.status}).`);
  return data;
}

export async function fetchProducts() {
  const { data, error } = await supabase.from("products")
    .select("*, product_category(category_name)").eq("is_deleted", false).eq("is_active", true);
  if (error) throw error;
  return (data || []).map((product) => {
    let category = product.product_category?.category_name || "Uncategorized";
    category = /fish/i.test(category) ? "Fish Product" : "Auxiliary";
    return { ...product, category };
  });
}
export const fetchServices = () => getJson("/api/auxiliary-services");
export const fetchSchoolYears = () => getJson("/api/school-years");
export const fetchCutoffs = () => getJson("/api/cutoffs");
export const fetchCredits = () => getJson("/api/credits");
export const fetchAdminReservations = () => getJson("/api/admin/reservations");
export async function fetchMyReservations(userId) {
  const { data, error } = await supabase.from("reservations").select(`
      *, products(product_id, product_name, price, image_url, unit)
    `).eq("user_id", userId).eq("is_deleted", false).order("created_at", { ascending: false });
  if (error) throw error;
  const statusMap = { 1: "pending", 4: "pending", 3: "rejected", 6: "approved", 9: "cancelled", 14: "claimed" };
  return (data || []).map((reservation) => ({
    ...reservation,
    status: statusMap[reservation.status_type_id] || "pending",
  }));
}
export const fetchOtpRequests = () => getJson("/api/admin/otp-requests");
export const fetchRatings = () => getJson("/api/ratings?admin=true");
export const fetchReceipts = () => getJson("/api/receipts");
export const fetchAnnouncements = () => getJson("/api/announcements");
export async function fetchCatalogAnnouncements() {
  const { data, error } = await supabase.from("announcements").select("*")
    .eq("is_deleted", false).not("product_id", "is", null);
  if (error) throw error;
  return data || [];
}
export async function fetchStaff() {
  const { data, error } = await supabase.from("users").select(`
    user_id, fname, mname, lname, ext, email, username, status, created_at,
    user_role_id, user_roles!inner(user_role_id, role_name)
  `).eq("user_roles.role_name", "staff").not("fname", "is", null);
  if (error) throw error;
  return (data || []).map((staff) => ({
    ...staff,
    fullname: [staff.fname, staff.mname, staff.lname, staff.ext].filter(Boolean).join(" "),
  }));
}
export const fetchServiceInquiries = () => getJson("/api/service-inquiries");
export const fetchArchive = async (resource) => getJson(`/api/admin/archive/${resource}`);

export async function fetchCategories() {
  const { data, error } = await supabase.from("product_category").select("*").order("product_category_id");
  if (error) throw error;
  return data || [];
}

export async function fetchServiceCategories() {
  const { data, error } = await supabase.from("service_categories").select("*").order("category_name");
  if (error) throw error;
  return data || [];
}

export async function fetchCreditCustomers() {
  const { data, error } = await supabase.from("users")
    .select("user_id, fname, mname, lname, ext").order("fname");
  if (error) throw error;
  return (data || []).map((user) => ({
    user_id: user.user_id,
    name: [user.fname, user.mname, user.lname, user.ext].filter(Boolean).join(" "),
  }));
}

export async function fetchCreditProducts() {
  const { data, error } = await supabase.from("products")
    .select("product_id, product_name, price, unit").eq("is_deleted", false).order("product_name");
  if (error) throw error;
  return data || [];
}

export async function fetchCreditOrders() {
  const { data, error } = await supabase.from("orders")
    .select("order_id, user_id, total_amount, created_at").eq("is_deleted", false)
    .order("created_at", { ascending: false }).limit(100);
  if (error) throw error;
  return data || [];
}

export async function fetchCustomers() {
  const { data, error } = await supabase.from("users").select(`
    user_id, fname, mname, lname, ext, email, status, deleted_at, created_at,
    user_roles!inner(user_role_id, role_name),
    student_profiles(student_id_number, course_id),
    faculty_profiles(employee_id, department_id)
  `).neq("user_roles.role_name", "admin").neq("user_roles.role_name", "staff")
    .not("fname", "is", null).not("email", "is", null);
  if (error) throw error;
  return (data || []).map((customer) => ({
    ...customer,
    fullname: [customer.fname, customer.mname, customer.lname, customer.ext].filter(Boolean).join(" "),
  }));
}

export async function fetchCustomerRoles() {
  const { data, error } = await supabase.from("user_roles").select("*");
  if (error) throw error;
  return data || [];
}

export async function fetchCustomerLookups() {
  const [courses, departments] = await Promise.all([
    supabase.from("courses").select("course_id, course_name, college").order("college"),
    supabase.from("departments").select("department_id, department_name").order("department_name"),
  ]);
  if (courses.error) throw courses.error;
  if (departments.error) throw departments.error;
  return { courses: courses.data || [], departments: departments.data || [] };
}

export async function fetchInventoryProducts() {
  const [{ data: products, error }, { data: sales, error: salesError }] = await Promise.all([
    supabase.from("products").select("*, product_category(category_name)").eq("is_deleted", false).order("product_id", { ascending: false }),
    supabase.from("orders_details").select("product_id, quantity, sub_total, orders!inner(is_deleted, status_type_id)")
      .eq("orders.is_deleted", false).neq("orders.status_type_id", 3).neq("orders.status_type_id", 9),
  ]);
  if (error) throw error;
  if (salesError) throw salesError;
  const salesMap = {};
  (sales || []).forEach((sale) => {
    if (!salesMap[sale.product_id]) salesMap[sale.product_id] = { qty: 0, rev: 0 };
    salesMap[sale.product_id].qty += Number(sale.quantity) || 0;
    salesMap[sale.product_id].rev += Number(sale.sub_total) || 0;
  });
  return (products || []).map((product) => {
    const stats = salesMap[product.product_id] || { qty: 0, rev: 0 };
    let category = product.product_category?.category_name || "Uncategorized";
    if (category === "Fresh Fish") category = "Fish Product";
    return {
      ...product,
      category,
      sold_qty: stats.qty,
      revenue: stats.rev,
      net_profit: stats.rev - (stats.qty * (Number(product.cost_price) || 0)),
    };
  });
}

export async function fetchReportStats() {
  const [orders, products, users] = await Promise.all([
    supabase.from("orders").select("total_amount").eq("is_deleted", false),
    supabase.from("products").select("product_name").eq("is_deleted", false),
    supabase.from("users").select("*", { count: "exact", head: true }),
  ]);
  if (orders.error) throw orders.error;
  if (products.error) throw products.error;
  if (users.error) throw users.error;
  return { orders: orders.data || [], products: products.data || [], userCount: users.count || 0 };
}
