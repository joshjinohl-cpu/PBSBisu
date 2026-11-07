"use client";
import { appFetch } from "@/lib/clientAuth";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { encodeOrderId } from "@/lib/hashOrderId";
import {
  Search, X, CheckCircle, ShoppingBag, ChevronRight,
  Pencil, Trash2, AlertTriangle, MapPin, Phone, FileText,
  Filter, ClipboardList, GraduationCap, Briefcase, User,
  Clock, Eye, Printer, Star
} from "lucide-react";
import { printIGPForm } from '@/lib/printIGP';

const ACTIVE_STATUSES = ["pending", "confirmed", "preparing", "accepted", "checking"];
import './orders.styles.css';

const STATUS_MAP = {
  1: "pending", 2: "confirmed", 3: "rejected", 4: "pending", 5: "archived", 
  6: "accepted", 7: "active", 8: "preparing", 9: "cancelled", 
  12: "checking", 13: "confirmed", 14: "paid", 15: "paid", 20: "completed", 21: "accepted"
};

const REV_STATUS_MAP = {
  "pending": 1, "rejected": 3, "archived": 5, "accepted": 6,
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
  { value: "all",    label: "All Orders" },
  { value: "unpaid", label: "Unpaid" },
  { value: "paid",   label: "Paid" },
];

// Status options available for admin to select
const STATUS_OPTIONS = ["pending", "confirmed", "paid", "cancelled"];

// Status options for auxiliary service inquiries only
const SERVICE_STATUS_OPTIONS = ["pending", "accepted", "rejected", "completed"];

function normalizeServiceStatus(status) {
  const normalized = String(status || "pending").trim().toLowerCase();
  const canonical = normalized === "approved" ? "accepted" : normalized;
  return SERVICE_STATUS_OPTIONS.includes(canonical) ? canonical : "pending";
}

function statusClassName(status) {
  return String(status || "pending").trim().toLowerCase().replace(/\s+/g, "-");
}

function statusLabel(status) {
  const value = String(status || "pending").trim();
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function getAdminStatusOptions(order) {
  const options = order.is_inquiry ? SERVICE_STATUS_OPTIONS : STATUS_OPTIONS;
  const available = order.payment_method_id === 5
    ? options.filter(status => status !== "paid")
    : options;
  const current = order.is_inquiry
    ? normalizeServiceStatus(order.status)
    : String(order.status || "pending").trim().toLowerCase();
  return available.includes(current) ? available : [...available, current];
}

// Get the current step index based on order status
function getStepIndex(status) {
  const s = (status || "").toLowerCase();
  if (s === "pending")                           return 0;
  if (s === "confirmed" || s === "processing")   return 1;
  if (s === "paid" || s === "completed") return 2;
  return 0;
}

// Get the current step index for service inquiries
function getServiceStepIndex(status) {
  const s = (status || "").toLowerCase();
  if (s === "pending")  return 0;
  if (s === "accepted") return 1;
  if (s === "completed") return 2;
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

  const [dateFilter, setDateFilter]             = useState("all"); // all | today | week | month | year

  // Rating Modal States
  const [ratedOrders, setRatedOrders]         = useState({});
  const [isRatingOpen, setIsRatingOpen]       = useState(false);
  const [ratingTarget, setRatingTarget]       = useState(null);
  const [ratingStars, setRatingStars]         = useState(0);
  const [ratingComment, setRatingComment]     = useState("");
  const [ratingLoading, setRatingLoading]     = useState(false);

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
          delivery_status, shipping_fee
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

      let creditByOrder = {};
      if (adminMode) {
        try {
          const response = await appFetch("/api/credits");
          if (response.ok) {
            const creditRows = await response.json();
            creditByOrder = Object.fromEntries(
              (creditRows || []).filter(c => c.order_id).map(c => [c.order_id, c])
            );
          }
        } catch {}
      }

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

      const { data: statusTypesData } = await supabase
        .from('status_types').select('status_type_id, status_name');
      const statusNameById = Object.fromEntries(
        (statusTypesData || []).map(status => [status.status_type_id, status.status_name])
      );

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
        status:     o.payment_method_id === 5
          ? (creditByOrder[o.order_id]?.is_paid ? "paid" : (STATUS_MAP[o.status_type_id] === "paid" ? "pending" : STATUS_MAP[o.status_type_id] || "pending"))
          : (STATUS_MAP[o.status_type_id] || "pending"),
        credit_is_paid: Boolean(creditByOrder[o.order_id]?.is_paid),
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
        status:     normalizeServiceStatus(statusNameById[i.status_type_id] || STATUS_MAP[i.status_type_id]),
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

      // Fetch rating status for the current customer
      if (!adminMode) {
        const { data: userRatings, error: urErr } = await supabase
          .from('ratings')
          .select('order_id, service_inquiry_id')
          .eq('user_id', loggedUserId);
          
        if (!urErr && userRatings) {
          const ratedMap = {};
          userRatings.forEach(r => {
            if (r.order_id) ratedMap[`order_${r.order_id}`] = true;
            if (r.service_inquiry_id) ratedMap[`inquiry_${r.service_inquiry_id}`] = true;
          });
          setRatedOrders(ratedMap);
        }
      }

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
      if (order?.payment_method_id === 5 && (newStatus || "").toLowerCase() === "paid") {
        window.alert("Mark the linked credit as fully paid in Credits to update this order.");
        return;
      }
      const table = order?.is_inquiry ? 'service_inquiries' : 'orders';
      const idKey = order?.is_inquiry ? 'id' : 'order_id';
      
      if (order?.is_inquiry) {
        const response = await appFetch(`/api/service-inquiries/${orderId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: (newStatus || "").toLowerCase() }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to update service inquiry status.");
      } else {
        const updatePayload = {
          status_type_id: REV_STATUS_MAP[(newStatus || "").toLowerCase()] || 1,
        };
        if ((newStatus || "").toLowerCase() === "delivered") {
          updatePayload.payment_status_type_id = 15;
          updatePayload.delivery_status = "delivered";
        }
        if ((newStatus || "").toLowerCase() === "confirmed") {
          updatePayload.payment_status_type_id = 13;
        }
        if ((newStatus || "").toLowerCase() === "paid") {
          updatePayload.payment_status_type_id = 15;
        }

        const { error } = await supabase
          .from(table)
          .update(updatePayload)
          .eq(idKey, orderId);
        if (error) throw error;
      }
      setOrders(prev => prev.map(o => o.order_id === orderId ? { ...o, status: newStatus } : o));
      if (selectedOrder?.order_id === orderId) 
        setSelectedOrder(prev => ({ ...prev, status: newStatus }));

      // Dispatch email confirmation if moved to confirmed
      if ((newStatus || "").toLowerCase() === "confirmed") {
        const trackingId = order.is_inquiry ? `INQ-${order.order_id.toString().padStart(4, '0')}` : encodeOrderId(order.order_id);
        appFetch('/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: order.user_id,
            orderId: order.order_id,
            trackingId: trackingId,
            customerName: order.customer,
            total: order.total_amount
          })
        }).catch(err => console.error("Failed to send email notification", err));
      }

      if (order?.is_inquiry && (newStatus || "").toLowerCase() === "accepted") {
        appFetch('/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'service_inquiry_accepted', inquiryId: order.order_id }),
        }).then(async response => {
          if (!response.ok) {
            const result = await response.json().catch(() => ({}));
            throw new Error(result.error || 'Email notification failed.');
          }
        }).catch(err => console.error("Failed to send service inquiry acceptance email", err));
      }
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

  // Handle direct print from table without opening modal
  const handlePrintIGP = async (order, e) => {
    if (e) e.stopPropagation();
    try {
      let itemsToPrint = [];
      if (order.is_inquiry) {
        itemsToPrint = [{
          order_details_id: order.id,
          quantity: order.quantity || 1,
          unit_price: order.auxiliary_services?.price || 0,
          sub_total: (order.auxiliary_services?.price || 0) * (order.quantity || 1),
          products: {
            product_name: order.auxiliary_services?.name || "Service",
            price: order.auxiliary_services?.price || 0
          }
        }];
      } else {
        const { data } = await supabase
          .from("orders_details")
          .select('quantity, unit_price, sub_total, products (product_name, price)')
          .eq("order_id", order.order_id);
        itemsToPrint = data || [];
      }
      printIGPForm(order, itemsToPrint);
    } catch (err) {
      console.error("Print error:", err);
    }
  };

  // Submit Rating
  const submitRating = async (e) => {
    e.preventDefault();
    if (ratingStars === 0) return alert("Please select a star rating!");
    setRatingLoading(true);

    try {
      const payload = {
        user_id: localStorage.getItem("user_id"),
        stars: ratingStars,
        comment: ratingComment,
      };

      if (ratingTarget.is_inquiry) {
        payload.service_inquiry_id = ratingTarget.order_id;
      } else {
        payload.order_id = ratingTarget.order_id;
      }

      const res = await appFetch("/api/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to submit rating");
      }

      alert("Thank you for your rating!");
      
      // Update local rated map
      setRatedOrders(prev => ({
        ...prev,
        [ratingTarget.is_inquiry ? `inquiry_${ratingTarget.order_id}` : `order_${ratingTarget.order_id}`]: true
      }));

      setIsRatingOpen(false);
      setRatingStars(0);
      setRatingComment("");
    } catch (err) {
      alert("Error submitting rating: " + err.message);
    } finally {
      setRatingLoading(false);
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
      
    let matchStatus = false;
    const st = (o.status || "").toLowerCase();
    if (statusFilter === "all") matchStatus = true;
    else if (statusFilter === "unpaid") {
      matchStatus = ["pending", "confirmed", "preparing", "accepted", "checking"].includes(st);
    } else if (statusFilter === "paid") {
      matchStatus = ["completed", "paid", "delivered"].includes(st);
    } else {
      matchStatus = st === statusFilter.toLowerCase();
    }
    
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



  return (
    <div className="om-container">



      {/* Payment Summary Cards — Admin Only */}
      {isAdmin && (
        <div style={{ display: "flex", gap: 16, marginBottom: 20, flexWrap: "wrap" }}>
          {[
            { label: "Total Revenue", val: `₱${tabFiltered.reduce((s, o) => s + Number(o.total_amount || 0), 0).toLocaleString()}`, color: "var(--color-purple)" },
            { label: activeTab === "services" ? "Accepted (Total ₱)" : "Completed (Total ₱)", val: `₱${tabFiltered.filter(o => { const st = (o.status || "").toLowerCase(); return activeTab === "services" ? st === "accepted" : (st === "paid" || st === "completed"); }).reduce((s, o) => s + Number(o.total_amount || 0), 0).toLocaleString(undefined, {minimumFractionDigits: 2})}`, color: "var(--color-success)" },
            { label: "Pending (Total ₱)", val: `₱${tabFiltered.filter(o => (o.status || "").toLowerCase() === "pending").reduce((s, o) => s + Number(o.total_amount || 0), 0).toLocaleString(undefined, {minimumFractionDigits: 2})}`, color: "var(--color-warning)" },
            { label: activeTab === "services" ? "Rejected (Total ₱)" : "Canceled (Total ₱)", val: `₱${tabFiltered.filter(o => { const st = (o.status || "").toLowerCase(); return activeTab === "services" ? st === "rejected" : (st === "cancelled" || st === "rejected"); }).reduce((s, o) => s + Number(o.total_amount || 0), 0).toLocaleString(undefined, {minimumFractionDigits: 2})}`, color: "var(--color-danger)" },
          ].map((card, i) => (
            <div key={i} style={{ flex: 1, minWidth: 150, background: "var(--color-surface)", borderRadius: 14, padding: "18px 20px", boxShadow: "0 1px 6px rgba(0,0,0,0.06)" }}>
              <span style={{ fontSize: "1.5rem", fontWeight: 800, color: card.color, display: "block" }}>{card.val}</span>
              <span style={{ fontSize: "0.78rem", color: "var(--color-text-muted)", marginTop: 2 }}>{card.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Tab Switcher — Product Orders / Auxiliary Services */}
      <div className="order-type-switcher" style={{ marginBottom: 16 }} role="group" aria-label="Order type">
        <button
          type="button"
          className={`order-type-btn ${activeTab === "products" ? "active" : ""}`}
          onClick={() => { setActiveTab("products"); setCustomerTab("all"); setStatusFilter("all"); setSearchTerm(""); setDateFilter("all"); }}
          aria-pressed={activeTab === "products"}
        >
          <ShoppingBag size={18} aria-hidden="true" />
          Product Orders
        </button>
        <button
          type="button"
          className={`order-type-btn ${activeTab === "services" ? "active" : ""}`}
          onClick={() => { setActiveTab("services"); setCustomerTab("all"); setStatusFilter("all"); setSearchTerm(""); setDateFilter("all"); }}
          aria-pressed={activeTab === "services"}
        >
          <ClipboardList size={18} aria-hidden="true" />
          Auxiliary Services
        </button>
      </div>

      {/* Date Range Filter Dropdown */}
      {isAdmin && (
        <div className="om-filter-wrap" style={{ marginBottom: 16 }}>
          <Clock size={15} className="om-filter-icon" />
          <select 
            className="om-filter-select" 
            value={dateFilter}
            onChange={e => setDateFilter(e.target.value)}
          >
            <option value="all">All Time</option>
            <option value="today">Today</option>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
            <option value="year">This Year</option>
          </select>
        </div>
      )}

      {/* Admin Status Pipeline Tabs */}
      {isAdmin && (() => {
        // We use dateFiltered as base for counts
        const base = orders.filter(o => activeTab === "products" ? !o.is_inquiry : o.is_inquiry).filter(isWithinDateFilter);
        
        const countAll = base.length;
        const countUnpaid = base.filter(o => !["completed", "paid", "delivered"].includes((o.status || "").toLowerCase())).length;
        const countPaid = base.filter(o => ["completed", "paid", "delivered"].includes((o.status || "").toLowerCase())).length;

        return (
          <div className="om-customer-tabs" style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
            {[
              { key: "all",    label: "All Orders", count: countAll,    icon: <ClipboardList size={14} /> },
              { key: "unpaid", label: "Unpaid",     count: countUnpaid, icon: <Clock size={14} /> },
              { key: "paid",   label: "Paid",       count: countPaid,   icon: <CheckCircle size={14} /> },
            ].map(tab => (
              <button
                key={tab.key}
                type="button"
                className={`om-filter-pill ${statusFilter === tab.key ? 'om-pill-active' : ''}`}
                onClick={() => { setStatusFilter(tab.key); setCustomerTab("all"); }}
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
              {activeTab === "services" ? "All Service Inquiries" : "All Orders"}
            </h2>
            <span className="om-count">
              {`${filtered.length} order${filtered.length !== 1 ? 's' : ''}`}
            </span>
          </div>
          <div className="om-header-controls">
            {/* Status filter dropdown — non-admin only */}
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
                placeholder="Search by name or Order ID..."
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

        {/* ── Per-Order Table ─────────────────────── */}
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
                    {isAdmin && <th>CUSTOMER</th>}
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
                    <tr 
                      key={order.order_id} 
                      className="om-row"
                      style={{ cursor: 'pointer' }}
                      onClick={() => openView(order)}
                    >
                      <td data-label="Order ID" className="om-id-cell">
                        {order.is_inquiry ? `INQ-${order.order_id.toString().padStart(4, '0')}` : encodeOrderId(order.order_id)}
                        {order.is_inquiry && <span className="om-inquiry-badge">Inquiry</span>}
                      </td>
                      {isAdmin && (
                        <td data-label="Customer">
                          <div className="om-customer-name">{order.customer || "Guest"}</div>
                          <div className="om-date-sub" style={{ fontSize: '11px', textTransform: 'capitalize' }}>
                            {order.customer_role || "Customer"}
                          </div>
                        </td>
                      )}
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
                            <div style={{ fontSize: '13px', color: "var(--color-text-muted)", display: 'flex', alignItems: 'center', gap: '4px' }}>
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
                      <td data-label="Status" onClick={e => e.stopPropagation()}>
                        {isAdmin ? (
                          <select
                            className={`om-status-select om-status-${statusClassName(order.status)}`}
                            value={order.status || "pending"}
                            onChange={e => updateStatus(order.order_id, e.target.value)}
                            disabled={statusLoading}
                            style={{ margin: 0, height: '32px', borderRadius: '20px', padding: '0 12px', fontSize: '12px', border: '1px solid transparent' }}
                          >
                          {getAdminStatusOptions(order).map(s => (
                            <option key={s} value={s}>
                              {s.charAt(0).toUpperCase() + s.slice(1)}
                            </option>
                          ))}
                          </select>
                        ) : (
                          <span className={`om-status-pill ${statusClassName(order.status)}`}>
                            {statusLabel(order.status)}
                          </span>
                        )}
                      </td>
                      <td data-label="Actions">
                        <div className="om-actions-wrap">
                          {isAdmin && (
                            <button 
                              className="om-modal-action-btn" 
                              onClick={e => handlePrintIGP(order, e)}
                              style={{ padding: '6px 12px', background: "var(--color-info-surface)", color: "var(--color-purple)", borderRadius: '6px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', border: '1px solid #c7d2fe', cursor: 'pointer', fontWeight: 600, marginRight: '4px' }}
                              title="Print IGP"
                            >
                              <Printer size={14} /> Print IGP
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button 
                      className="om-modal-action-btn" 
                      onClick={() => printIGPForm(selectedOrder, orderItems)}
                      style={{ padding: '6px 12px', background: "var(--color-info-surface)", color: "var(--color-purple)", borderRadius: '6px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', border: '1px solid #c7d2fe', cursor: 'pointer', fontWeight: 600 }}
                    >
                      <Printer size={14} /> Print IGP
                    </button>
                    <select
                      className={`om-status-select om-status-${statusClassName(selectedOrder.status)}`}
                      value={selectedOrder.status || "pending"}
                      onChange={e => updateStatus(selectedOrder.order_id, e.target.value)}
                      disabled={statusLoading}
                    >
                    {getAdminStatusOptions(selectedOrder).map(s => (
                      <option key={s} value={s}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </option>
                    ))}
                    </select>
                  </div>
                ) : (
                  <span className={`om-status-pill ${statusClassName(selectedOrder.status)}`}>
                    {statusLabel(selectedOrder.status)}
                  </span>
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
                    <span className="om-modal-label">
                      {selectedOrder.delivery_status?.toLowerCase().includes("pickup") || selectedOrder.delivery_address?.toLowerCase().includes("pickup")
                        ? "Pickup Location"
                        : "Delivery Address"}
                    </span>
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
                {selectedOrder.shipping_fee > 0 && (
                  <div className="om-modal-detail">
                    <span className="om-modal-label">Shipping Fee</span>
                    <span className="om-modal-value">
                      ₱{Number(selectedOrder.shipping_fee).toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                    </span>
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
                      <div className="om-step-icon" style={{ background: "var(--color-danger-surface)", borderColor: '#ef4444', color: "var(--color-danger)" }}>
                        <span className="om-step-emoji">❌</span>
                      </div>
                    </div>
                    <div className="om-step-content">
                      <div className="om-step-label" style={{ color: "var(--color-danger)" }}>Rejected</div>
                      <div className="om-step-desc" style={{ color: '#fca5a5' }}>Inquiry was not approved</div>
                      <div className="om-step-badge" style={{ background: "var(--color-danger-surface)", color: "var(--color-danger)", borderColor: '#fecaca' }}>Current Status</div>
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
              
              {/* Customer Action: Rate Order if Paid and Unrated */}
              {!isAdmin && selectedOrder.status === "paid" && (
                <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center' }}>
                  {ratedOrders[selectedOrder.is_inquiry ? `inquiry_${selectedOrder.order_id}` : `order_${selectedOrder.order_id}`] ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: "var(--color-success)", fontWeight: 600, background: "var(--color-success-surface)", padding: '10px 20px', borderRadius: '20px' }}>
                      <CheckCircle size={18} /> You have rated this order
                    </div>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setRatingTarget(selectedOrder);
                        setRatingStars(0);
                        setRatingComment("");
                        setIsRatingOpen(true);
                      }}
                      style={{ 
                        background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', 
                        color: 'white', border: 'none', padding: '12px 24px', borderRadius: '12px', 
                        fontWeight: '700', display: 'flex', alignItems: 'center', gap: '10px',
                        cursor: 'pointer', boxShadow: '0 4px 12px rgba(245, 158, 11, 0.25)' 
                      }}
                    >
                      <Star size={18} fill="currentColor" /> Rate this Order
                    </button>
                  )}
                </div>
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
                <label className="om-edit-label">
                  <MapPin size={14} /> {editForm.delivery_address?.toLowerCase().includes("pickup") ? "Pickup Location" : "Delivery Address"}
                </label>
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

      {/* Customer Rating Modal */}
      {isRatingOpen && ratingTarget && (
        <div className="om-overlay" onClick={() => !ratingLoading && setIsRatingOpen(false)}>
          <div className="om-confirm-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '400px' }}>
            <div className="om-confirm-icon-wrap" style={{ background: "var(--color-warning-surface)", color: "var(--color-warning)" }}>
              <Star size={26} fill="currentColor" />
            </div>
            <h3 className="om-confirm-title">Rate your Order</h3>
            <p className="om-confirm-desc" style={{ marginBottom: '20px' }}>
              How was your experience with <strong>{encodeOrderId(ratingTarget.order_id)}</strong>?
            </p>
            
            <form onSubmit={submitRating} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Star Selector */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setRatingStars(s)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: s <= ratingStars ? '#f59e0b' : '#e2e8f0',
                      transition: 'transform 0.2s, color 0.2s',
                      transform: s <= ratingStars ? 'scale(1.2)' : 'scale(1)',
                    }}
                    onMouseEnter={(e) => {
                      if (!ratingLoading) e.currentTarget.style.transform = 'scale(1.2)';
                    }}
                    onMouseLeave={(e) => {
                      if (!ratingLoading) e.currentTarget.style.transform = s <= ratingStars ? 'scale(1.2)' : 'scale(1)';
                    }}
                  >
                    <Star size={36} fill="currentColor" />
                  </button>
                ))}
              </div>
              {ratingStars > 0 && <div style={{ textAlign: 'center', fontSize: '0.9rem', color: "var(--color-warning)", fontWeight: 'bold', marginTop: '-10px' }}>
                {ratingStars === 1 ? 'Poor' : ratingStars === 2 ? 'Fair' : ratingStars === 3 ? 'Good' : ratingStars === 4 ? 'Very Good' : 'Excellent!'}
              </div>}
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', textAlign: 'left' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: '700', color: "var(--color-text-muted)" }}>Comments (Optional)</label>
                <textarea
                  placeholder="Tell us what you think..."
                  value={ratingComment}
                  onChange={e => setRatingComment(e.target.value)}
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    border: "1px solid var(--color-border)",
                    background: "var(--color-surface-muted)",
                    minHeight: '80px',
                    fontSize: '0.9rem',
                    fontFamily: 'inherit',
                    outline: 'none',
                    resize: 'vertical',
                    boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)'
                  }}
                />
              </div>

              <div className="om-confirm-actions">
                <button 
                  type="button" 
                  className="om-cancel-btn"
                  onClick={() => setIsRatingOpen(false)}
                  disabled={ratingLoading}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="om-confirm-btn"
                  style={{ background: '#f59e0b', borderColor: '#d97706', color: 'white' }}
                  disabled={ratingLoading}
                >
                  {ratingLoading ? "Submitting..." : "Submit Rating"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
