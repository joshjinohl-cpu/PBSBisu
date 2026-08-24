"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { encodeOrderId } from "@/lib/hashOrderId";
import {
  Search, X, CheckCircle, ShoppingBag, ChevronRight,
  Pencil, Trash2, AlertTriangle, MapPin, Phone, FileText,
  Filter, ClipboardList, GraduationCap, Briefcase, User,
  Clock, Eye
} from "lucide-react";

const ACTIVE_STATUSES = ["pending", "confirmed", "preparing", "ready", "accepted", "checking"];
const HISTORY_STATUSES = ["delivered", "completed", "cancelled", "rejected", "paid"];
import './orders.styles.css';

const STATUS_MAP = {
  1: "pending", 2: "ready", 3: "rejected", 4: "pending", 5: "archived", 
  6: "accepted", 7: "active", 8: "preparing", 9: "cancelled", 
  12: "checking", 13: "confirmed", 14: "delivered", 15: "paid"
};

const REV_STATUS_MAP = {
  "pending": 1, "ready": 2, "rejected": 3, "archived": 5, "accepted": 6,
  "active": 7, "preparing": 8, "cancelled": 9, "checking": 12, 
  "confirmed": 13, "delivered": 14, "paid": 15
};

const PM_MAP = { 1: "COD", 2: "Cash", 3: "GCASH", 4: "Maya", 5: "Credit" };
const REV_PM_MAP = { "cod": 1, "cash": 2, "gcash": 3, "maya": 4, "credit": 5 };

// Order progress steps shown in the view modal
const STATUS_STEPS = [
  { key: "pending",   label: "Order Placed",  icon: "📋", desc: "Your order has been received" },
  { key: "confirmed", label: "Confirmed",     icon: "✅", desc: "Order confirmed by PBS staff" },
  { key: "paid",      label: "Paid/Completed",icon: "🎉", desc: "Order successfully paid and completed" },
];

// Service inquiry progress steps shown in the view modal
const SERVICE_STATUS_STEPS = [
  { key: "pending",  label: "Inquiry Submitted", icon: "📋", desc: "Your service inquiry has been submitted" },
  { key: "accepted", label: "Accepted",           icon: "✅", desc: "Inquiry accepted by PBS staff" },
];

// Only pending orders can be edited by customers
const EDITABLE_STATUSES = ["pending"];

// Filter options for the status dropdown
const STATUS_FILTER_OPTIONS = [
  { value: "all",       label: "All Orders" },
  { value: "pending",   label: "Pending" },
  { value: "confirmed", label: "Processing" },
  { value: "preparing", label: "Preparing" },
  { value: "ready",     label: "Ready for Pickup" },
  { value: "delivered", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

// Status options available for admin to select
const STATUS_OPTIONS = ["pending", "confirmed", "paid", "cancelled"];

// Status options for auxiliary service inquiries only
const SERVICE_STATUS_OPTIONS = ["pending", "accepted", "rejected"];

// Get the current step index based on order status
function getStepIndex(status) {
  const s = (status || "").toLowerCase();
  if (s === "pending")                           return 0;
  if (s === "confirmed" || s === "processing")   return 1;
  if (s === "paid" || s === "delivered" || s === "completed") return 2;
  return 0;
}

// Get the current step index for service inquiries
function getServiceStepIndex(status) {
  const s = (status || "").toLowerCase();
  if (s === "pending")  return 0;
  if (s === "accepted") return 1;
  return 0;
}

// Check if an order status allows editing
function canModify(status) {
  return EDITABLE_STATUSES.includes((status || "").toLowerCase());
}

// Simple credit card SVG icon
function CreditCardIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>
    </svg>
  );
}

export default function OrdersPage() {
  const router = useRouter();

  const [orders, setOrders]               = useState([]);
  const [loading, setLoading]             = useState(true);
  const [searchTerm, setSearchTerm]       = useState("");
  const [statusFilter, setStatusFilter]   = useState("all");
  const [isAdmin, setIsAdmin]             = useState(false);
  const [activeTab, setActiveTab]         = useState("products");
  const [customerTab, setCustomerTab]     = useState("all");

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderItems, setOrderItems]       = useState([]);
  const [itemsLoading, setItemsLoading]   = useState(false);
  const [isViewOpen, setIsViewOpen]       = useState(false);

  const [cancelOrder, setCancelOrder]     = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);

  const [editOrder, setEditOrder]         = useState(null);
  const [editForm, setEditForm]           = useState({});
  const [editLoading, setEditLoading]     = useState(false);
  const [editSuccess, setEditSuccess]     = useState(false);

  const [statusLoading, setStatusLoading] = useState(false);

  // New: history toggle & customer modal
  const [showHistory, setShowHistory]           = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [dateFilter, setDateFilter]             = useState("all"); // all | today | week | month | year

  useEffect(() => { fetchOrders(); }, []);

  // Fetch all orders based on user role
  const fetchOrders = async () => {
    setLoading(true);
    try {
      const loggedUserId = localStorage.getItem("user_id");
      const role = (localStorage.getItem("userRole") || "").toLowerCase();
      const adminMode = role === "admin" || role === "staff";
      setIsAdmin(adminMode);

      // Base query — exclude soft deleted orders
      let query = supabase
        .from('orders')
        .select(`
          order_id, order_date, created_at, status_type_id, total_amount,
          payment_method_id, reference_number, payment_status_type_id,
          user_id, delivery_address, contact_number, notes,
          delivery_status
        `)
        .eq('is_deleted', false)
        .order('order_date', { ascending: false });

      // Customers only see their own orders
      if (!adminMode) {
        if (!loggedUserId) { setOrders([]); setLoading(false); return; }
        query = query.eq('user_id', loggedUserId);
      }

      const { data: ordersData, error: ordersError } = await query;
      if (ordersError) throw ordersError;

      // ────────────────────────────────────────────────────────────────────────
      // NEW: Fetch Service Inquiries to merge into the table
      // ────────────────────────────────────────────────────────────────────────
      let inqQuery = supabase
        .from('service_inquiries')
        .select('*, auxiliary_services(name, price)')
        .order('created_at', { ascending: false });

      if (!adminMode) {
        if (loggedUserId) inqQuery = inqQuery.eq('user_id', loggedUserId);
        else inqQuery = null;
      }
      
      let inqData = [];
      if (inqQuery) {
        const { data } = await inqQuery;
        inqData = data || [];
      }

      // Fetch customer names
      const customerIds = [...new Set([
        ...(ordersData || []).map(o => o.user_id),
        ...inqData.map(i => i.user_id)
      ].filter(Boolean))];

      let usersMap = {};
      if (customerIds.length > 0) {
        const { data: usersData } = await supabase
          .from('users').select('user_id, fname, mname, lname, ext, user_roles(role_name)').in('user_id', customerIds);
        if (usersData) usersMap = Object.fromEntries(usersData.map(u => [u.user_id, {
          name: [u.fname, u.mname, u.lname, u.ext].filter(Boolean).join(" "),
          role: u.user_roles?.role_name || "customer"
        }]));
      }

      // Fetch product names for orders
      const orderIds = (ordersData || []).map(o => o.order_id);
      let orderNamesMap = {};
      if (orderIds.length > 0) {
        const { data: detailsData } = await supabase
          .from('orders_details').select('order_id, product_id').in('order_id', orderIds);

        if (detailsData && detailsData.length > 0) {
          const productIds = [...new Set(detailsData.map(d => d.product_id).filter(Boolean))];
          let productsMap = {};
          if (productIds.length > 0) {
            const { data: productsData } = await supabase
              .from('products').select('product_id, product_name').in('product_id', productIds);
            if (productsData) productsMap = Object.fromEntries(
              productsData.map(p => [p.product_id, p.product_name])
            );
          }
          detailsData.forEach(d => {
            const name = productsMap[d.product_id];
            if (!name) return;
            if (!orderNamesMap[d.order_id]) orderNamesMap[d.order_id] = [];
            orderNamesMap[d.order_id].push(name);
          });
        }
      }

      const formattedOrders = (ordersData || []).map(o => ({
        ...o,
        customer:       usersMap[o.user_id]?.name || "Guest Customer",
        customer_role:  usersMap[o.user_id]?.role || "customer",
        order_name: orderNamesMap[o.order_id] ? orderNamesMap[o.order_id].join(', ') : '',
        status:     STATUS_MAP[o.status_type_id] || "pending",
        payment_method: PM_MAP[o.payment_method_id] || "COD",
        payment_status: STATUS_MAP[o.payment_status_type_id] || "pending",
        is_inquiry: false
      }));

      const formattedInquiries = inqData.map(i => ({
        ...i,
        order_id:   i.id, // Use ID as order_id for internal keying
        customer:       usersMap[i.user_id]?.name || "Guest Customer",
        customer_role:  usersMap[i.user_id]?.role || "customer",
        order_name: i.auxiliary_services?.name || "Service Inquiry",
        status:     STATUS_MAP[i.status_type_id] || "pending",
        total_amount: (i.auxiliary_services?.price || 0) * (i.quantity || 1),
        payment_method: "Inquiry",
        payment_status: (i.status_type_id === 14 || i.status_type_id === 15) ? "paid" : "pending",
        order_date: i.created_at,
        is_inquiry: true
      }));

      const combined = [...formattedOrders, ...formattedInquiries].sort((a, b) => 
        new Date(b.order_date || b.created_at) - new Date(a.order_date || a.created_at)
      );

      setOrders(combined);

    } catch (err) {
      console.error("Fetch error:", err.message);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  // Open order details modal and fetch order items
  const openView = async (order) => {
    setSelectedOrder(order);
    setIsViewOpen(true);
    setItemsLoading(true);
    try {
      if (order.is_inquiry) {
        // Transform the inquiry into a list of 1 item for the modal
        setOrderItems([{
          order_details_id: order.id,
          quantity: order.quantity || 1,
          unit_price: order.auxiliary_services?.price || 0,
          sub_total: (order.auxiliary_services?.price || 0) * (order.quantity || 1),
          products: {
            product_name: order.auxiliary_services?.name || "Service",
            image_url: order.image_url || "/image/placeholder.png",
            price: order.auxiliary_services?.price || 0
          }
        }]);
      } else {
        const { data } = await supabase
          .from("orders_details")
          .select(`
            order_details_id,
            quantity,
            unit_price,
            sub_total,
            products (product_name, image_url, price)
          `)
          .eq("order_id", order.order_id);
        setOrderItems(data || []);
      }
    } catch { 
      setOrderItems([]); 
    } finally { 
      setItemsLoading(false); 
    }
  };

  const closeView = () => { 
    setIsViewOpen(false); 
    setSelectedOrder(null); 
    setOrderItems([]); 
  };

  // Update order status (admin only)
  const updateStatus = async (orderId, newStatus) => {
    setStatusLoading(true);
    try {
      const order = orders.find(o => o.order_id === orderId);
      const table = order?.is_inquiry ? 'service_inquiries' : 'orders';
      const idKey = order?.is_inquiry ? 'id' : 'order_id';
      
      const updatePayload = { 
        status_type_id: REV_STATUS_MAP[(newStatus||"").toLowerCase()] || 1 
      };

      if ((newStatus||"").toLowerCase() === "delivered") {
        updatePayload.payment_status_type_id = 15;
        updatePayload.delivery_status = "delivered";
      }
      if ((newStatus||"").toLowerCase() === "confirmed") {
        updatePayload.payment_status_type_id = 13;
      }
      if ((newStatus||"").toLowerCase() === "paid") {
        updatePayload.payment_status_type_id = 15;
      }

      const { error } = await supabase
        .from(table)
        .update(updatePayload)
        .eq(idKey, orderId);

      if (error) throw error;
      setOrders(prev => prev.map(o => o.order_id === orderId ? { ...o, status: newStatus } : o));
      if (selectedOrder?.order_id === orderId) 
        setSelectedOrder(prev => ({ ...prev, status: newStatus }));
    } catch (err) { 
      console.error("Status update error:", err.message); 
    } finally { 
      setStatusLoading(false); 
    }
  };

  const openCancel = (order, e) => { 
    e?.stopPropagation(); 
    setCancelOrder(order); 
  };

  // Handle order cancellation or soft delete
  const confirmCancel = async () => {
    if (!cancelOrder) return;
    setCancelLoading(true);
    try {
      const table = cancelOrder.is_inquiry ? 'service_inquiries' : 'orders';
      const idKey = cancelOrder.is_inquiry ? 'id' : 'order_id';

      if (isAdmin) {
        let error;
        if (cancelOrder.is_inquiry) {
          // Hard delete inquiries since they don't have is_deleted/deleted_at
          const res = await supabase.from(table).delete().eq(idKey, cancelOrder.order_id);
          error = res.error;
        } else {
          // Admin: soft delete for orders
          const res = await supabase
            .from(table)
            .update({ 
              is_deleted: true, 
              deleted_at: new Date().toISOString() 
            })
            .eq(idKey, cancelOrder.order_id);
          error = res.error;
        }

        if (error) throw error;
        setOrders(prev => prev.filter(o => o.order_id !== cancelOrder.order_id));
        if (selectedOrder?.order_id === cancelOrder.order_id) closeView();
      } else {
        // Customer: mark as cancelled
        const { error } = await supabase
          .from(table)
          .update({ status_type_id: REV_STATUS_MAP['cancelled'] || 9 })
          .eq(idKey, cancelOrder.order_id);

        if (error) throw error;

        setOrders(prev => prev.map(o =>
          o.order_id === cancelOrder.order_id ? { ...o, status: 'cancelled' } : o
        ));
        if (selectedOrder?.order_id === cancelOrder.order_id)
          setSelectedOrder(prev => ({ ...prev, status: 'cancelled' }));
      }
      setCancelOrder(null);
    } catch (err) { 
      console.error("Delete/Cancel error:", err.message); 
      alert("Error: " + err.message); 
    } finally { 
      setCancelLoading(false); 
    }
  };

  // Open edit modal with current order data pre-filled
  const openEdit = (order, e) => {
    e?.stopPropagation();
    setEditOrder(order);
    setEditForm({
      delivery_address: order.delivery_address || "",
      contact_number:   order.contact_number   || "",
      payment_method:   order.payment_method   || "COD",
      notes:            order.notes            || "",
    });
    setEditSuccess(false);
  };

  // Save edited order details
  const saveEdit = async () => {
    if (!editOrder) return;
    setEditLoading(true);
    try {
      const { error } = await supabase.from('orders').update({
        delivery_address: editForm.delivery_address,
        contact_number:   editForm.contact_number,
        payment_method_id: REV_PM_MAP[(editForm.payment_method || "COD").toLowerCase()] || 1,
        notes:            editForm.notes,
      }).eq('order_id', editOrder.order_id);

      if (error) throw error;

      setOrders(prev => prev.map(o => 
        o.order_id === editOrder.order_id ? { ...o, ...editForm } : o
      ));
      if (selectedOrder?.order_id === editOrder.order_id) 
        setSelectedOrder(prev => ({ ...prev, ...editForm }));

      setEditSuccess(true);
      setTimeout(() => { setEditOrder(null); setEditSuccess(false); }, 1200);
    } catch (err) { 
      console.error("Edit error:", err.message); 
    } finally { 
      setEditLoading(false); 
    }
  };

  // Filter orders by search term and status
  // First filter by active tab (all / student / faculty / external) and type (products vs services)
  const typeFiltered = orders.filter(o => 
    activeTab === "products" ? !o.is_inquiry : o.is_inquiry
  );

  // Time Range Filter Logic
  const isWithinDateFilter = (o) => {
    if (dateFilter === "all") return true;
    const dateStr = o.order_date || o.created_at;
    if (!dateStr) return false;
    
    const date = new Date(dateStr);
    const now = new Date();
    
    if (dateFilter === "today") {
      return date.setHours(0,0,0,0) === now.setHours(0,0,0,0);
    }
    if (dateFilter === "week") {
      const msInDay = 24 * 60 * 60 * 1000;
      return (now - date) / msInDay <= 7;
    }
    if (dateFilter === "month") {
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    }
    if (dateFilter === "year") {
      return date.getFullYear() === now.getFullYear();
    }
    return true;
  };

  const dateFiltered = typeFiltered.filter(isWithinDateFilter);

  const tabFiltered = customerTab === "all"
    ? dateFiltered
    : dateFiltered.filter(o => {
        const r = (o.customer_role || "").toLowerCase();
        if (customerTab === "student") return r === "student";
        if (customerTab === "faculty") return r === "faculty";
        if (customerTab === "external") return r === "customer" || r === "external" || r === "";
        return true;
      });

  const filtered = tabFiltered.filter(o => {
    const inquiryID = o.is_inquiry ? `INQ-${o.order_id.toString().padStart(4, '0')}` : "";
    const matchSearch =
      o.customer.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (o.is_inquiry ? inquiryID.toLowerCase().includes(searchTerm.toLowerCase()) : encodeOrderId(o.order_id).toLowerCase().includes(searchTerm.toLowerCase())) ||
      o.order_id.toString().includes(searchTerm) ||
      o.order_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus =
      statusFilter === "all" ||
      (o.status || "").toLowerCase() === statusFilter.toLowerCase();
    return matchSearch && matchStatus;
  });

  const currentStep = selectedOrder
    ? (selectedOrder.is_inquiry ? getServiceStepIndex(selectedOrder.status) : getStepIndex(selectedOrder.status))
    : 0;
  const isRejected = selectedOrder?.is_inquiry && (selectedOrder.status || "").toLowerCase() === "rejected";

  // Count orders per status for filter pill badges
  const statusCounts = STATUS_FILTER_OPTIONS.reduce((acc, opt) => {
    acc[opt.value] = opt.value === "all"
      ? tabFiltered.length
      : tabFiltered.filter(o => (o.status || "").toLowerCase() === opt.value.toLowerCase()).length;
    return acc;
  }, {});

  // ── Admin: Group orders by customer ──────────────────────────────────────
  const historyFiltered = isAdmin
    ? tabFiltered.filter(o => {
        const st = (o.status || "").toLowerCase();
        return showHistory
          ? HISTORY_STATUSES.includes(st)
          : ACTIVE_STATUSES.includes(st);
      })
    : filtered;

  // Search within history-filtered for admin
  const adminSearched = isAdmin
    ? historyFiltered.filter(o => {
        if (!searchTerm) return true;
        const term = searchTerm.toLowerCase();
        const inquiryID = o.is_inquiry ? `INQ-${o.order_id.toString().padStart(4, '0')}` : "";
        return (
          o.customer.toLowerCase().includes(term) ||
          (o.is_inquiry ? inquiryID.toLowerCase().includes(term) : encodeOrderId(o.order_id).toLowerCase().includes(term)) ||
          o.order_id.toString().includes(searchTerm) ||
          o.order_name.toLowerCase().includes(term)
        );
      })
    : [];

  // Build grouped customer map for admin view
  const customerGroups = (() => {
    if (!isAdmin) return [];
    const map = new Map();
    adminSearched.forEach(o => {
      const uid = o.user_id || "guest";
      if (!map.has(uid)) {
        map.set(uid, {
          user_id: uid,
          name: o.customer,
          role: o.customer_role || "customer",
          orders: [],
          totalSpent: 0,
          latestDate: null,
        });
      }
      const g = map.get(uid);
      g.orders.push(o);
      g.totalSpent += Number(o.total_amount || 0);
      const d = new Date(o.order_date || o.created_at);
      if (!g.latestDate || d > g.latestDate) g.latestDate = d;
    });
    return Array.from(map.values()).sort((a, b) => (b.latestDate || 0) - (a.latestDate || 0));
  })();

  // Helper: role badge color
  const roleBadge = (role) => {
    const r = (role || "").toLowerCase();
    if (r === "student") return { bg: "#eff6ff", color: "#2563eb", label: "Student" };
    if (r === "faculty") return { bg: "#f0fdf4", color: "#16a34a", label: "Faculty" };
    return { bg: "#f8fafc", color: "#64748b", label: "External" };
  };

  // Orders shown inside the customer modal — derived from LIVE orders state
  const customerModalOrders = selectedCustomer
    ? orders.filter(o => o.user_id === selectedCustomer.user_id)
    : [];

  return (
    <div className="om-container">



      {/* Payment Summary Cards — Admin Only */}
      {isAdmin && (
        <div style={{ display: "flex", gap: 16, marginBottom: 20, flexWrap: "wrap" }}>
          {[
            { label: "Total Revenue", val: `₱${tabFiltered.reduce((s, o) => s + Number(o.total_amount || 0), 0).toLocaleString()}`, color: "#6366f1" },
            { label: activeTab === "services" ? "Accepted (Total ₱)" : "Completed (Total ₱)", val: `₱${tabFiltered.filter(o => { const st = (o.status || "").toLowerCase(); return activeTab === "services" ? st === "accepted" : (st === "delivered" || st === "completed"); }).reduce((s, o) => s + Number(o.total_amount || 0), 0).toLocaleString(undefined, {minimumFractionDigits: 2})}`, color: "#16a34a" },
            { label: "Pending (Total ₱)", val: `₱${tabFiltered.filter(o => (o.status || "").toLowerCase() === "pending").reduce((s, o) => s + Number(o.total_amount || 0), 0).toLocaleString(undefined, {minimumFractionDigits: 2})}`, color: "#eab308" },
            { label: activeTab === "services" ? "Rejected (Total ₱)" : "Canceled (Total ₱)", val: `₱${tabFiltered.filter(o => { const st = (o.status || "").toLowerCase(); return activeTab === "services" ? st === "rejected" : (st === "cancelled" || st === "rejected"); }).reduce((s, o) => s + Number(o.total_amount || 0), 0).toLocaleString(undefined, {minimumFractionDigits: 2})}`, color: "#ef4444" },
          ].map((card, i) => (
            <div key={i} style={{ flex: 1, minWidth: 150, background: "#fff", borderRadius: 14, padding: "18px 20px", boxShadow: "0 1px 6px rgba(0,0,0,0.06)" }}>
              <span style={{ fontSize: "1.5rem", fontWeight: 800, color: card.color, display: "block" }}>{card.val}</span>
              <span style={{ fontSize: "0.78rem", color: "#64748b", marginTop: 2 }}>{card.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Tab Switcher — Product Orders / Auxiliary Services */}
      <div className="modern-tab-switcher" style={{ marginBottom: 16 }}>
        <button
          type="button"
          className={`modern-tab-btn ${activeTab === "products" ? "active" : ""}`}
          onClick={() => { setActiveTab("products"); setCustomerTab("all"); setStatusFilter("all"); setSearchTerm(""); setDateFilter("all"); }}
        >
          Product Orders
        </button>
        <button
          type="button"
          className={`modern-tab-btn ${activeTab === "services" ? "active" : ""}`}
          onClick={() => { setActiveTab("services"); setCustomerTab("all"); setStatusFilter("all"); setSearchTerm(""); setDateFilter("all"); }}
        >
          Auxiliary Services
        </button>
      </div>

      {/* Date Range Filter Tabs */}
      {isAdmin && (
        <div className="om-date-filters" style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
          {[
            { key: "all",   label: "All Time" },
            { key: "today", label: "Today" },
            { key: "week",  label: "This Week" },
            { key: "month", label: "This Month" },
            { key: "year",  label: "This Year" },
          ].map(f => (
            <button
              key={f.key}
              type="button"
              className={`om-date-btn ${dateFilter === f.key ? 'om-date-active' : ''}`}
              onClick={() => setDateFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* Customer Type Filter Tabs */}
      {isAdmin && (() => {
        const base = orders.filter(o => activeTab === "products" ? !o.is_inquiry : o.is_inquiry).filter(isWithinDateFilter);
        const countAll      = base.length;
        const countStudent  = base.filter(o => (o.customer_role || "").toLowerCase() === "student").length;
        const countFaculty  = base.filter(o => (o.customer_role || "").toLowerCase() === "faculty").length;
        const countExternal = base.filter(o => { const r = (o.customer_role || "").toLowerCase(); return r === "customer" || r === "external" || r === ""; }).length;
        return (
          <div className="om-customer-tabs" style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
            {[
              { key: "all",      label: "All Orders",  count: countAll,     icon: <ClipboardList size={14} /> },
              { key: "student",  label: "Student",      count: countStudent, icon: <GraduationCap size={14} /> },
              { key: "faculty",  label: "Faculty",      count: countFaculty, icon: <Briefcase size={14} /> },
              { key: "external", label: "External",     count: countExternal,icon: <User size={14} /> },
            ].map(tab => (
              <button
                key={tab.key}
                type="button"
                className={`om-filter-pill ${customerTab === tab.key ? 'om-pill-active' : ''}`}
                onClick={() => { setCustomerTab(tab.key); setStatusFilter("all"); }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>{tab.icon} {tab.label}</span>
                <span className="om-pill-count">{tab.count}</span>
              </button>
            ))}
          </div>
        );
      })()}

      <div className="om-card">
        <div className="om-card-header">
          <div className="om-header-left">
            <h2 className="om-title">
              {isAdmin
                ? (showHistory ? "Order History" : (activeTab === "services" ? "All Service Inquiries" : "All Orders"))
                : (activeTab === "services" ? "My Service Inquiries" : "My Orders")}
            </h2>
            <span className="om-count">
              {isAdmin
                ? `${customerGroups.length} customer${customerGroups.length !== 1 ? 's' : ''}`
                : `${filtered.length} order${filtered.length !== 1 ? 's' : ''}`}
            </span>
          </div>
          <div className="om-header-controls">
            {/* History Toggle — admin only */}
            {isAdmin && (
              <button
                type="button"
                className={`om-history-toggle ${showHistory ? 'active' : ''}`}
                onClick={() => setShowHistory(h => !h)}
              >
                <Clock size={14} />
                {showHistory ? "Active Orders" : "Show History"}
              </button>
            )}

            {/* Status filter dropdown — admin only, only in non-grouped mode or for non-admin */}
            {!isAdmin && (
              <div className="om-filter-wrap">
                <Filter size={15} className="om-filter-icon" />
                <select 
                  className="om-filter-select" 
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                >
                  {STATUS_FILTER_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}{statusCounts[opt.value] > 0 ? ` (${statusCounts[opt.value]})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Search input */}
            <div className="om-search-wrap">
              <Search size={16} className="om-search-icon" />
              <input 
                type="text"
                placeholder={isAdmin 
                  ? "Search by customer name..." 
                  : "Search by name or Order ID..."}
                value={searchTerm} 
                onChange={e => setSearchTerm(e.target.value)}
                className="om-search-input" 
              />
              {searchTerm && (
                <button className="om-search-clear" onClick={() => setSearchTerm("")}>
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ── Admin: Customer-Grouped Table ─────────────────────────────── */}
        {isAdmin ? (
          <div className="om-table-wrap">
            {loading ? (
              <div className="om-empty">
                <div className="om-spinner" />
                <p>Loading orders...</p>
              </div>
            ) : customerGroups.length === 0 ? (
              <div className="om-empty">
                <ShoppingBag size={40} className="om-empty-icon" />
                <p>{showHistory ? "No completed or canceled orders found." : "No active orders found."}</p>
                <button className="om-clear-filter" onClick={() => setShowHistory(h => !h)}>
                  {showHistory ? "View Active Orders" : "View Order History"}
                </button>
              </div>
            ) : (
              <table className="om-table">
                <thead>
                  <tr>
                    <th>CUSTOMER</th>
                    <th>ROLE</th>
                    <th>ORDERS</th>
                    <th>TOTAL SPENT</th>
                    <th>LATEST ORDER</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {customerGroups.map(cg => {
                    const rb = roleBadge(cg.role);
                    return (
                      <tr key={cg.user_id} className="om-row" style={{ cursor: 'pointer' }} onClick={() => setSelectedCustomer(cg)}>
                        <td data-label="Customer">
                          <div className="om-customer-name">{cg.name}</div>
                        </td>
                        <td data-label="Role">
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '3px 10px',
                              borderRadius: '99px',
                              fontSize: '11px',
                              fontWeight: 700,
                              background: rb.bg,
                              color: rb.color,
                            }}
                          >
                            {rb.label}
                          </span>
                        </td>
                        <td data-label="Orders">
                          <span style={{ fontWeight: 700, color: '#6366f1' }}>{cg.orders.length}</span>
                        </td>
                        <td data-label="Total Spent" className="om-total-cell">
                          ₱{cg.totalSpent.toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                        </td>
                        <td data-label="Latest Order">
                          <div className="om-date-sub" style={{ fontSize: '13px', color: '#475569' }}>
                            {cg.latestDate
                              ? cg.latestDate.toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" })
                              : "N/A"}
                          </div>
                        </td>
                        <td data-label="Actions">
                          <button className="om-view-btn" onClick={(e) => { e.stopPropagation(); setSelectedCustomer(cg); }}>
                            <Eye size={14} /> View Orders <ChevronRight size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          /* ── Non-Admin: Original Per-Order Table ─────────────────────── */
          <div className="om-table-wrap">
            {loading ? (
              <div className="om-empty">
                <div className="om-spinner" />
                <p>Loading orders...</p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="om-empty">
                <ShoppingBag size={40} className="om-empty-icon" />
                <p>No orders found{statusFilter !== "all" ? ` for "${statusFilter}"` : ""}.</p>
                {statusFilter !== "all" && (
                  <button className="om-clear-filter" onClick={() => setStatusFilter("all")}>
                    Clear filter
                  </button>
                )}
              </div>
            ) : (
              <table className="om-table">
                <thead>
                  <tr>
                    <th>ORDER ID</th>
                    <th>ORDER NAME</th>
                    <th>PAYMENT</th>
                    <th>CONTACT / REF</th>
                    <th>TOTAL</th>
                    <th>STATUS</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(order => (
                    <tr key={order.order_id} className="om-row">
                      <td data-label="Order ID" className="om-id-cell">
                        {order.is_inquiry ? `INQ-${order.order_id.toString().padStart(4, '0')}` : encodeOrderId(order.order_id)}
                        {order.is_inquiry && <span className="om-inquiry-badge">Inquiry</span>}
                      </td>
                      <td data-label="Order Name">
                        {order.order_name
                          ? <span className="om-order-name-text">{order.order_name}</span>
                          : <span className="om-dash">—</span>}
                      </td>
                      <td data-label="Payment">
                        {order.is_inquiry ? (
                          <span className="om-method inquiry">SERVICE</span>
                        ) : (
                          <span className={`om-method ${order.payment_method === 'GCASH' ? 'gcash' : 'cod'}`}>
                            {order.payment_method || 'COD'}
                          </span>
                        )}
                      </td>
                      <td data-label="Contact / Ref">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          {order.contact_number && (
                            <div style={{ fontSize: '13px', color: '#475569', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <Phone size={12} /> {order.contact_number}
                            </div>
                          )}
                          {order.reference_number && (
                            <div>
                              <span className="om-ref">{order.reference_number}</span>
                            </div>
                          )}
                          {!order.contact_number && !order.reference_number && (
                            <span className="om-dash">—</span>
                          )}
                        </div>
                      </td>
                      <td data-label="Total" className="om-total-cell">
                        ₱{Number(order.total_amount).toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                      </td>
                      <td data-label="Status">
                        <span className={`om-status-pill ${(order.status || "pending").toLowerCase().replace(/\s+/g, "-")}`}>
                          {order.status || "Pending"}
                        </span>
                      </td>
                      <td data-label="Actions">
                        <div className="om-actions-wrap">
                          <button className="om-view-btn" onClick={() => openView(order)}>
                            View <ChevronRight size={13} />
                          </button>
                          {canModify(order.status) && (
                            <>
                              <button 
                                className="om-edit-btn" 
                                onClick={e => openEdit(order, e)} 
                                title="Edit Order"
                              >
                                <Pencil size={14} />
                              </button>
                              <button 
                                className="om-cancel-btn-icon" 
                                onClick={e => openCancel(order, e)} 
                                title="Cancel Order"
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Order View Modal */}
      {isViewOpen && selectedOrder && (
        <div className="om-overlay" onClick={closeView}>
          <div className="om-modal" onClick={e => e.stopPropagation()}>
            <div className="om-modal-header">
              <div>
                <div className="om-modal-order-id">
                  {selectedOrder.is_inquiry ? `INQ-${selectedOrder.order_id.toString().padStart(4, '0')}` : encodeOrderId(selectedOrder.order_id)}
                </div>
                <div className="om-modal-date">
                  {(selectedOrder.order_date || selectedOrder.created_at)
                    ? new Date(selectedOrder.order_date || selectedOrder.created_at).toLocaleDateString("en-PH", { 
                        year: "numeric", month: "long", day: "numeric" 
                      })
                    : "N/A"}
                </div>
              </div>
              <div className="om-modal-header-right">
                {isAdmin ? (
                  <select
                    className={`om-status-select om-status-${(selectedOrder.status || "pending").toLowerCase().replace(/\s+/g, "-")}`}
                    value={selectedOrder.status || "pending"}
                    onChange={e => updateStatus(selectedOrder.order_id, e.target.value)}
                    disabled={statusLoading}
                  >
                    {(selectedOrder.is_inquiry ? SERVICE_STATUS_OPTIONS : STATUS_OPTIONS).map(s => (
                      <option key={s} value={s}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className={`om-status-pill ${(selectedOrder.status || "pending").toLowerCase().replace(/\s+/g, "-")}`}>
                    {selectedOrder.status || "Pending"}
                  </span>
                )}
                {/* Customer edit and cancel buttons in modal */}
                {!isAdmin && canModify(selectedOrder.status) && (
                  <>
                    <button 
                      className="om-modal-action-btn edit" 
                      onClick={() => { closeView(); openEdit(selectedOrder); }}
                    >
                      <Pencil size={13} /> Edit
                    </button>
                    <button 
                      className="om-modal-action-btn cancel" 
                      onClick={() => { closeView(); openCancel(selectedOrder); }}
                    >
                      <Trash2 size={13} /> Cancel
                    </button>
                  </>
                )}
                <button className="om-modal-close" onClick={closeView}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="om-modal-body">
              {/* Order Summary Details */}
              <div className="om-modal-summary">
                <div className="om-modal-detail">
                  <span className="om-modal-label">Customer</span>
                  <span className="om-modal-value">{selectedOrder.customer}</span>
                </div>
                <div className="om-modal-detail">
                  <span className="om-modal-label">Payment Method</span>
                  <span className={`om-method ${selectedOrder.payment_method === 'GCASH' ? 'gcash' : 'cod'}`}>
                    {selectedOrder.payment_method || "COD"}
                  </span>
                </div>
                {selectedOrder.reference_number && (
                  <div className="om-modal-detail">
                    <span className="om-modal-label">Reference No.</span>
                    <span className="om-ref">{selectedOrder.reference_number}</span>
                  </div>
                )}
                {selectedOrder.delivery_address && (
                  <div className="om-modal-detail">
                    <span className="om-modal-label">Delivery Address</span>
                    <span className="om-modal-value">{selectedOrder.delivery_address}</span>
                  </div>
                )}
                {selectedOrder.contact_number && (
                  <div className="om-modal-detail">
                    <span className="om-modal-label">Contact Number</span>
                    <span className="om-modal-value">{selectedOrder.contact_number}</span>
                  </div>
                )}
                {selectedOrder.notes && (
                  <div className="om-modal-detail om-full-width">
                    <span className="om-modal-label">Notes</span>
                    <span className="om-modal-value">{selectedOrder.notes}</span>
                  </div>
                )}
                <div className="om-modal-detail">
                  <span className="om-modal-label">Total Amount</span>
                  <span className="om-modal-total">
                    ₱{Number(selectedOrder.total_amount).toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Order Progress Steps */}
              <div className="om-modal-divider" />
              <h4 className="om-modal-section-title">{selectedOrder.is_inquiry ? "Inquiry Progress" : "Order Progress"}</h4>
              {selectedOrder.is_inquiry && isRejected ? (
                /* Rejected inquiry — show a simple rejected state */
                <div className="om-steps">
                  <div className="om-step done">
                    <div className="om-step-left">
                      <div className="om-step-icon"><CheckCircle size={16} /></div>
                      <div className="om-step-line done" />
                    </div>
                    <div className="om-step-content">
                      <div className="om-step-label">Inquiry Submitted</div>
                      <div className="om-step-desc">Your service inquiry was submitted</div>
                    </div>
                  </div>
                  <div className="om-step current" style={{ '--step-accent': '#ef4444' }}>
                    <div className="om-step-left">
                      <div className="om-step-icon" style={{ background: '#fee2e2', borderColor: '#ef4444', color: '#ef4444' }}>
                        <span className="om-step-emoji">❌</span>
                      </div>
                    </div>
                    <div className="om-step-content">
                      <div className="om-step-label" style={{ color: '#ef4444' }}>Rejected</div>
                      <div className="om-step-desc" style={{ color: '#fca5a5' }}>Inquiry was not approved</div>
                      <div className="om-step-badge" style={{ background: '#fef2f2', color: '#ef4444', borderColor: '#fecaca' }}>Current Status</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="om-steps">
                  {(selectedOrder.is_inquiry ? SERVICE_STATUS_STEPS : STATUS_STEPS).map((step, i) => {
                    const stepsArr = selectedOrder.is_inquiry ? SERVICE_STATUS_STEPS : STATUS_STEPS;
                    const isCompleted = i < currentStep;
                    const isCurrent   = i === currentStep;
                    return (
                      <div 
                        key={step.key}
                        className={`om-step ${isCompleted ? "done" : ""} ${isCurrent ? "current" : ""} ${i > currentStep ? "pending-step" : ""}`}
                      >
                        <div className="om-step-left">
                          <div className="om-step-icon">
                            {isCompleted 
                              ? <CheckCircle size={16} />
                              : isCurrent 
                                ? <span className="om-step-emoji">{step.icon}</span>
                                : <span className="om-step-num">{i + 1}</span>}
                          </div>
                          {i < stepsArr.length - 1 && (
                            <div className={`om-step-line ${isCompleted ? "done" : ""}`} />
                          )}
                        </div>
                        <div className="om-step-content">
                          <div className="om-step-label">{step.label}</div>
                          <div className="om-step-desc">{step.desc}</div>
                          {isCurrent && <div className="om-step-badge">Current Status</div>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Order Items List */}
              {itemsLoading ? (
                <>
                  <div className="om-modal-divider" />
                  <div className="om-items-loading">
                    <div className="om-spinner sm" /> Loading items...
                  </div>
                </>
              ) : orderItems.length > 0 && (
                <>
                  <div className="om-modal-divider" />
                  <h4 className="om-modal-section-title">Items Ordered</h4>
                  <div className="om-items-list">
                    {orderItems.map((item, i) => {
                      // Use stored quantity and unit_price from orders_details (not live product price)
                      const qty       = item.quantity || 1;
                      const unitPrice = item.unit_price || item.products?.price || 0;
                      const lineTotal = item.sub_total || (unitPrice * qty);
                      return (
                        <div key={i} className="om-item-row">
                          <div className="om-item-img-wrap">
                            <img
                              src={item.products?.image_url || "/image/placeholder.png"}
                              alt={item.products?.product_name}
                              className="om-item-img"
                            />
                          </div>
                          <div className="om-item-info">
                            <div className="om-item-name">
                              {item.products?.product_name || "Product"}
                            </div>
                            <div className="om-item-qty">
                              Qty: {qty} × ₱{Number(unitPrice).toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                            </div>
                          </div>
                          <div className="om-item-price">
                            ₱{Number(lineTotal).toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Cancel / Delete Confirmation Modal */}
      {cancelOrder && (
        <div className="om-overlay" onClick={() => !cancelLoading && setCancelOrder(null)}>
          <div className="om-confirm-modal" onClick={e => e.stopPropagation()}>
            <div className="om-confirm-icon-wrap"><AlertTriangle size={26} /></div>
            <h3 className="om-confirm-title">
              {isAdmin ? "Move to Archive?" : "Cancel this order?"}
            </h3>
            <p className="om-confirm-desc">
              {isAdmin 
                ? <>You are about to move <strong>{encodeOrderId(cancelOrder.order_id)}</strong> to the archive. You can restore it later from Trash & Archive.</>
                : <>You are about to cancel <strong>{encodeOrderId(cancelOrder.order_id)}</strong>. This action <strong>cannot be undone</strong>.</>
              }
            </p>
            <div className="om-confirm-order-info">
              <div className="om-confirm-row">
                <span>Customer</span>
                <span>{cancelOrder.customer}</span>
              </div>
              <div className="om-confirm-row">
                <span>Total Amount</span>
                <span>₱{Number(cancelOrder.total_amount).toLocaleString("en-PH", { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="om-confirm-row">
                <span>Payment</span>
                <span>{cancelOrder.payment_method || "COD"}</span>
              </div>
            </div>
            <div className="om-confirm-actions">
              <button 
                className="om-confirm-no" 
                onClick={() => setCancelOrder(null)} 
                disabled={cancelLoading}
              >
                Keep Order
              </button>
              <button 
                className="om-confirm-yes" 
                onClick={confirmCancel} 
                disabled={cancelLoading}
              >
                {cancelLoading
                  ? <><div className="om-spinner sm white" /> Processing...</>
                  : <><Trash2 size={15} /> {isAdmin ? "Yes, Archive" : "Yes, Cancel Order"}</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Order Modal — customers only */}
      {editOrder && !isAdmin && (
        <div className="om-overlay" onClick={() => !editLoading && setEditOrder(null)}>
          <div className="om-edit-modal" onClick={e => e.stopPropagation()}>
            <div className="om-edit-header">
              <div>
                <h3 className="om-edit-title">Edit Order</h3>
                <p className="om-edit-subtitle">
                  {encodeOrderId(editOrder.order_id)} · Only pending orders can be edited
                </p>
              </div>
              <button 
                className="om-modal-close" 
                onClick={() => setEditOrder(null)} 
                disabled={editLoading}
              >
                <X size={18} />
              </button>
            </div>
            <div className="om-edit-body">
              {/* Payment Method Selection */}
              <div className="om-edit-field">
                <label className="om-edit-label"><CreditCardIcon /> Payment Method</label>
                <div className="om-payment-options">
                  {["COD", "GCASH"].map(m => (
                    <button 
                      key={m} 
                      type="button"
                      className={`om-payment-opt ${editForm.payment_method === m ? "selected" : ""}`}
                      onClick={() => setEditForm(prev => ({ ...prev, payment_method: m }))}
                    >
                      {m === "GCASH" ? "💙 GCash" : "💵 Cash on Delivery"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Delivery Address */}
              <div className="om-edit-field">
                <label className="om-edit-label"><MapPin size={14} /> Delivery Address</label>
                <input 
                  type="text" 
                  className="om-edit-input" 
                  placeholder="Enter delivery address"
                  value={editForm.delivery_address}
                  onChange={e => setEditForm(prev => ({ ...prev, delivery_address: e.target.value }))} 
                />
              </div>

              {/* Contact Number */}
              <div className="om-edit-field">
                <label className="om-edit-label"><Phone size={14} /> Contact Number</label>
                <input 
                  type="text" 
                  className="om-edit-input" 
                  placeholder="e.g. 09xx-xxx-xxxx"
                  value={editForm.contact_number}
                  onChange={e => setEditForm(prev => ({ ...prev, contact_number: e.target.value }))} 
                />
              </div>

              {/* Order Notes */}
              <div className="om-edit-field">
                <label className="om-edit-label">
                  <FileText size={14} /> Order Notes 
                  <span className="om-optional">(optional)</span>
                </label>
                <textarea 
                  className="om-edit-textarea" 
                  placeholder="Any special instructions..."
                  value={editForm.notes} 
                  rows={3}
                  onChange={e => setEditForm(prev => ({ ...prev, notes: e.target.value }))} 
                />
              </div>
            </div>

            {/* Edit Modal Footer */}
            <div className="om-edit-footer">
              <button 
                className="om-edit-discard-btn" 
                onClick={() => setEditOrder(null)} 
                disabled={editLoading}
              >
                Discard
              </button>
              <button 
                className="om-edit-save-btn" 
                onClick={saveEdit} 
                disabled={editLoading}
              >
                {editSuccess 
                  ? <><CheckCircle size={16} /> Saved!</>
                  : editLoading 
                    ? <><div className="om-spinner sm white" /> Saving...</>
                    : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Customer Orders Modal (Admin) ──────────────────────────────── */}
      {selectedCustomer && (
        <div className="om-overlay" style={{ zIndex: 9998 }} onClick={() => setSelectedCustomer(null)}>
          <div className="om-customer-modal" onClick={e => e.stopPropagation()}>
            <div className="om-modal-header">
              <div>
                <div className="om-modal-order-id">{selectedCustomer.name}</div>
                <div className="om-modal-date" style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                  {(() => { const rb = roleBadge(selectedCustomer.role); return (
                    <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: '99px', fontSize: '10px', fontWeight: 700, background: rb.bg, color: rb.color }}>
                      {rb.label}
                    </span>
                  ); })()}
                  <span>{selectedCustomer.orders.length} order{selectedCustomer.orders.length !== 1 ? 's' : ''}</span>
                  <span>·</span>
                  <span style={{ fontWeight: 700, color: '#2563eb' }}>₱{selectedCustomer.totalSpent.toLocaleString("en-PH", { minimumFractionDigits: 2 })}</span>
                </div>
              </div>
              <div className="om-modal-header-right">
                <button className="om-modal-close" onClick={() => setSelectedCustomer(null)}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="om-modal-body" style={{ padding: '16px 24px 24px' }}>
              <div className="om-table-wrap">
                <table className="om-table">
                  <thead>
                    <tr>
                      <th>ORDER ID</th>
                      <th>ORDER NAME</th>
                      <th>PAYMENT</th>
                      <th>TOTAL</th>
                      <th>DATE</th>
                      <th>STATUS</th>
                      <th>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customerModalOrders.map(order => (
                      <tr key={order.order_id} className="om-row">
                        <td data-label="Order ID" className="om-id-cell">
                          {order.is_inquiry ? `INQ-${order.order_id.toString().padStart(4, '0')}` : encodeOrderId(order.order_id)}
                          {order.is_inquiry && <span className="om-inquiry-badge">Inquiry</span>}
                        </td>
                        <td data-label="Order Name">
                          {order.order_name
                            ? <span className="om-order-name-text">{order.order_name}</span>
                            : <span className="om-dash">—</span>}
                        </td>
                        <td data-label="Payment">
                          {order.is_inquiry ? (
                            <span className="om-method inquiry">SERVICE</span>
                          ) : (
                            <span className={`om-method ${order.payment_method === 'GCASH' ? 'gcash' : 'cod'}`}>
                              {order.payment_method || 'COD'}
                            </span>
                          )}
                        </td>
                        <td data-label="Total" className="om-total-cell">
                          ₱{Number(order.total_amount).toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                        </td>
                        <td data-label="Date">
                          <div className="om-date-sub" style={{ fontSize: '12px' }}>
                            {(order.order_date || order.created_at)
                              ? new Date(order.order_date || order.created_at).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" })
                              : "N/A"}
                          </div>
                        </td>
                        <td data-label="Status">
                          <select
                            className={`om-status-select om-status-${(order.status || "pending").toLowerCase().replace(/\s+/g, "-")}`}
                            value={order.status || "pending"}
                            onChange={e => updateStatus(order.order_id, e.target.value)}
                            disabled={statusLoading}
                          >
                            {(order.is_inquiry ? SERVICE_STATUS_OPTIONS : STATUS_OPTIONS).map(s => (
                              <option key={s} value={s}>
                                {s.charAt(0).toUpperCase() + s.slice(1)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td data-label="Actions">
                          <div className="om-actions-wrap">
                            <button className="om-view-btn" onClick={() => openView(order)}>
                              View <ChevronRight size={13} />
                            </button>
                            <button
                              className="om-cancel-btn-icon"
                              onClick={e => openCancel(order, e)}
                              title="Move to Archive"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}