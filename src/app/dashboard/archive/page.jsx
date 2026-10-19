"use client";
import { appFetch } from "@/lib/clientAuth";

import { useEffect, useState } from "react";
import { authHeaders } from "@/lib/clientAuth";
import { supabase } from "@/lib/supabase";
import { 
  Trash2, Megaphone, Package, 
  CalendarCheck, RotateCcw, 
  Clock, Printer, ShoppingBag
} from "lucide-react";

export default function ArchivePage() {
  const [activeTab, setActiveTab] = useState("announcements");
  const [announcements, setAnnouncements] = useState([]);
  const [products, setProducts] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [services, setServices] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState(null);

  useEffect(() => {
    fetchAllArchived();
  }, []);

  const fetchAllArchived = async () => {
    setLoading(true);
    try {
      // Fetch archived announcements
      const { data: annData } = await supabase
        .from("announcements")
        .select(`*, products(product_name)`)
        .eq("is_deleted", true)
        .order("deleted_at", { ascending: false });

      // Fetch soft deleted products
      const { data: prodData } = await supabase
        .from("products")
        .select("*")
        .eq("is_deleted", true)
        .order("deleted_at", { ascending: false });

      // Fetch rejected reservations
      const { data: resData } = await supabase
        .from("reservations")
        .select(`*, products(product_name, unit)`)
        .eq("is_deleted", true)
        .order("deleted_at", { ascending: false });

      // Fetch deleted auxiliary services
      const { data: svcData } = await supabase
        .from("auxiliary_services")
        .select(`*, service_categories(category_name)`)
        .eq("is_deleted", true)
        .order("deleted_at", { ascending: false });

      // Fetch deleted orders (admin deleted)
      const { data: ordData } = await supabase
        .from("orders")
        .select(`*, users!fk_orders_customer(fname, mname, lname, ext)`)
        .eq("is_deleted", true)
        .order("deleted_at", { ascending: false });
      
      setAnnouncements(annData || []);
      setProducts(prodData || []);
      setReservations(resData || []);
      setServices((svcData || []).map(s => ({
        ...s,
        category: s.service_categories?.category_name || "Others"
      })));
      setOrders((ordData || []).map(o => ({
        ...o,
        users: o.users ? { ...o.users, fullname: [o.users.fname, o.users.mname, o.users.lname, o.users.ext].filter(Boolean).join(" ") } : null
      })));
    } catch (err) {
      console.error("Failed to fetch archived data:", err.message);
    } finally {
      setLoading(false);
    }
  };

  // Restore archived announcement back to active
  const restoreAnnouncement = async (id) => {
    setRestoring(id);
    try {
      await supabase
        .from("announcements")
        .update({ status: "active", is_deleted: false, deleted_at: null })
        .eq("announcement_id", id);
      fetchAllArchived();
    } catch (err) {
      console.error("Failed to restore announcement:", err.message);
    } finally {
      setRestoring(null);
    }
  };

  // Restore deleted product back to active
  const restoreProduct = async (id) => {
    setRestoring(id);
    try {
      await supabase
        .from("products")
        .update({ is_deleted: false, deleted_at: null, status: "active" })
        .eq("product_id", id);
      fetchAllArchived();
    } catch (err) {
      console.error("Failed to restore product:", err.message);
    } finally {
      setRestoring(null);
    }
  };

  // Restore deleted auxiliary service back to active
  const restoreService = async (id) => {
    setRestoring(id);
    try {
      await supabase
        .from("auxiliary_services")
        .update({ is_deleted: false, deleted_at: null })
        .eq("id", id);
      fetchAllArchived();
    } catch (err) {
      console.error("Failed to restore service:", err.message);
    } finally {
      setRestoring(null);
    }
  };

  // Restore deleted order back to active
  const restoreOrder = async (id) => {
    setRestoring(id);
    try {
      await supabase
        .from("orders")
        .update({ is_deleted: false, deleted_at: null })
        .eq("order_id", id);
      fetchAllArchived();
    } catch (err) {
      console.error("Failed to restore order:", err.message);
    } finally {
      setRestoring(null);
    }
  };

  // Restore deleted reservation back to active
  const restoreReservation = async (id) => {
    setRestoring(id);
    try {
      const response = await appFetch(`/api/admin/reservations/${id}`, {
        method: "PATCH", headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ is_deleted: false })
      });
      if (!response.ok) throw new Error((await response.json()).error || "Restore failed");
      fetchAllArchived();
    } catch (err) {
      console.error("Failed to restore reservation:", err.message);
      window.alert(err.message);
    } finally {
      setRestoring(null);
    }
  };

  const tabs = [
    { key: "announcements", label: "Announcements", icon: <Megaphone size={15} />,    count: announcements.length },
    { key: "products",      label: "Products",      icon: <Package size={15} />,       count: products.length },
    { key: "services",      label: "Services",      icon: <Printer size={15} />,       count: services.length },
    { key: "orders",        label: "Orders",        icon: <ShoppingBag size={15} />,   count: orders.length },
    { key: "reservations",  label: "Reservations",  icon: <CalendarCheck size={15} />, count: reservations.length },
  ];

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "60vh", color: "var(--color-text-muted)" }}>
      Loading archive...
    </div>
  );

  return (
    <div style={{ padding: "24px 20px", fontFamily: "var(--font)", background: "var(--bg)", minHeight: "100vh" }}>

      {/* Page Header */}
      <div style={{
        background: "var(--color-surface)", borderRadius: "16px", padding: "22px 28px",
        marginBottom: "24px", border: "1px solid #e8eaf2",
        boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
        position: "relative", overflow: "hidden"
      }}>
        <div style={{
          position: "absolute", top: 0, left: 0, right: 0, height: "3px",
          background: "linear-gradient(90deg, #6366f1, #8b5cf6)"
        }} />
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{
            background: "var(--color-danger-surface)", color: "var(--color-danger)", padding: "10px",
            borderRadius: "10px", border: "1px solid #fecaca"
          }}>
            <Trash2 size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: "1.15rem", fontWeight: 800, color: "var(--color-text)" }}>
              Trash & Archive
            </h2>
            <p style={{ fontSize: "0.85rem", color: "var(--color-text-muted)", marginTop: "2px" }}>
              View and restore deleted announcements, products, services, orders, and reservations
            </p>
          </div>
        </div>
      </div>

      {/* Tab Buttons */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "20px", flexWrap: "wrap" }}>
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            style={{
              display: "flex", alignItems: "center", gap: "7px",
              padding: "9px 18px", borderRadius: "999px", border: "1px solid",
              fontWeight: 700, fontSize: "0.82rem", cursor: "pointer",
              transition: "all 0.2s",
              background: activeTab === tab.key ? "#6366f1" : "var(--color-surface)",
              color: activeTab === tab.key ? "#fff" : "var(--color-text-muted)",
              borderColor: activeTab === tab.key ? "#6366f1" : "#e8eaf2",
            }}
          >
            {tab.icon}
            {tab.label}
            <span style={{
              background: activeTab === tab.key ? "rgba(255,255,255,0.25)" : "var(--color-surface-muted)",
              color: activeTab === tab.key ? "#fff" : "var(--color-text-muted)",
              borderRadius: "999px", padding: "1px 8px", fontSize: "0.72rem", fontWeight: 800
            }}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Announcements Tab */}
      {activeTab === "announcements" && (
        <div>
          {announcements.length === 0 ? (
            <EmptyState icon={<Megaphone size={40} />} label="No archived announcements" />
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "16px" }}>
              {announcements.map((ann) => (
                <ArchiveCard
                  key={ann.announcement_id}
                  title={ann.title || "No title"}
                  subtitle={`Product: ${ann.products?.product_name || "N/A"}`}
                  meta={`Archived • ${ann.deleted_at ? new Date(ann.deleted_at).toLocaleDateString("en-PH") : new Date(ann.created_at).toLocaleDateString("en-PH")}`}
                  icon={<Megaphone size={18} />}
                  onRestore={() => restoreAnnouncement(ann.announcement_id)}
                  restoring={restoring === ann.announcement_id}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Products Tab */}
      {activeTab === "products" && (
        <div>
          {products.length === 0 ? (
            <EmptyState icon={<Package size={40} />} label="No deleted products" />
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "16px" }}>
              {products.map((prod) => (
                <ArchiveCard
                  key={prod.product_id}
                  title={prod.product_name}
                  subtitle={`Price: ₱${prod.price} • Stock: ${prod.stock_quantity} ${prod.unit || "kg"}`}
                  meta={`Deleted • ${prod.deleted_at ? new Date(prod.deleted_at).toLocaleDateString("en-PH") : "N/A"}`}
                  icon={<Package size={18} />}
                  onRestore={() => restoreProduct(prod.product_id)}
                  restoring={restoring === prod.product_id}
                  color="#f59e0b"
                  bg="#fffbeb"
                  border="#fde68a"
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Services Tab */}
      {activeTab === "services" && (
        <div>
          {services.length === 0 ? (
            <EmptyState icon={<Printer size={40} />} label="No deleted services" />
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "16px" }}>
              {services.map((svc) => (
                <ArchiveCard
                  key={svc.id}
                  title={svc.name}
                  subtitle={`Price: ₱${svc.price} • Category: ${svc.category}`}
                  meta={`Deleted • ${svc.deleted_at ? new Date(svc.deleted_at).toLocaleDateString("en-PH") : "N/A"}`}
                  icon={<Printer size={18} />}
                  onRestore={() => restoreService(svc.id)}
                  restoring={restoring === svc.id}
                  color="#10b981"
                  bg="#ecfdf5"
                  border="#a7f3d0"
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Orders Tab */}
      {activeTab === "orders" && (
        <div>
          {orders.length === 0 ? (
            <EmptyState icon={<ShoppingBag size={40} />} label="No deleted orders" />
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "16px" }}>
              {orders.map((ord) => (
                <ArchiveCard
                  key={ord.order_id}
                  title={`Order #${ord.order_id.toString().slice(0, 8).toUpperCase()}`}
                  subtitle={`Customer: ${ord.users?.fullname || "Unknown"} • ₱${Number(ord.total_amount).toLocaleString("en-PH")}`}
                  meta={`Deleted • ${ord.deleted_at ? new Date(ord.deleted_at).toLocaleDateString("en-PH") : "N/A"}`}
                  icon={<ShoppingBag size={18} />}
                  onRestore={() => restoreOrder(ord.order_id)}
                  restoring={restoring === ord.order_id}
                  color="#3b82f6"
                  bg="#eff6ff"
                  border="#bfdbfe"
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Reservations Tab */}
      {activeTab === "reservations" && (
        <div>
          {reservations.length === 0 ? (
            <EmptyState icon={<CalendarCheck size={40} />} label="No deleted reservations" />
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "16px" }}>
              {reservations.map((res) => (
                <ArchiveCard
                  key={res.reservation_id}
                  title={res.products?.product_name || "Unknown Product"}
                  subtitle={`Quantity: ${res.quantity} ${res.products?.unit || "kg"}`}
                  meta={`Deleted • ${res.deleted_at ? new Date(res.deleted_at).toLocaleDateString("en-PH") : "N/A"}`}
                  icon={<CalendarCheck size={18} />}
                  onRestore={() => restoreReservation(res.reservation_id)}
                  restoring={restoring === res.reservation_id}
                  color="#ef4444"
                  bg="#fef2f2"
                  border="#fecaca"
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Reusable Archive Card Component
function ArchiveCard({ 
  title, subtitle, meta, icon, 
  onRestore, restoring, showRestore = true, 
  color = "#6366f1", bg = "#eef0ff", 
  border = "rgba(99,102,241,0.2)" 
}) {
  return (
    <div style={{
      background: "var(--color-surface)", borderRadius: "16px", padding: "20px",
      border: "1px solid #e8eaf2", boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
      display: "flex", flexDirection: "column", gap: "12px"
    }}>
      {/* Card Top — Icon and Title */}
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <div style={{ 
          background: bg, color, padding: "9px", 
          borderRadius: "10px", border: `1px solid ${border}` 
        }}>
          {icon}
        </div>
        <div style={{ flex: 1 }}>
          <h4 style={{ fontSize: "0.95rem", fontWeight: 800, color: "var(--color-text)", marginBottom: "3px" }}>
            {title}
          </h4>
          <p style={{ fontSize: "0.78rem", color: "var(--color-text-muted)", fontWeight: 500 }}>
            {subtitle}
          </p>
        </div>
      </div>

      {/* Deleted/Archived Date */}
      <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--color-text-muted)", fontSize: "0.75rem" }}>
        <Clock size={12} />
        <span>{meta}</span>
      </div>

      {/* Restore Button */}
      {showRestore && (
        <button
          onClick={onRestore}
          disabled={restoring}
          style={{
            display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
            padding: "9px", borderRadius: "10px", border: "1px solid #e8eaf2",
            background: restoring ? "var(--color-surface-muted)" : "var(--color-surface)",
            color: restoring ? "var(--color-text-muted)" : "#6366f1",
            fontWeight: 700, fontSize: "0.8rem", 
            cursor: restoring ? "not-allowed" : "pointer",
            transition: "all 0.2s"
          }}
        >
          <RotateCcw size={14} />
          {restoring ? "Restoring..." : "Restore"}
        </button>
      )}
    </div>
  );
}

// Empty State Component
function EmptyState({ icon, label }) {
  return (
    <div style={{
      textAlign: "center", padding: "60px 40px", background: "var(--color-surface)",
      borderRadius: "16px", border: "2px dashed #e8eaf2", color: "var(--color-text-muted)"
    }}>
      <div style={{ marginBottom: "12px", opacity: 0.5 }}>{icon}</div>
      <p style={{ fontSize: "0.9rem", fontWeight: 600, color: "var(--color-text-muted)" }}>{label}</p>
    </div>
  );
}
