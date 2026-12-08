"use client";
import { appFetch } from "@/lib/clientAuth";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useCredits } from "@/hooks/useCredits";
import { useCreditCustomers } from "@/hooks/useCustomers";
import { useCreditProducts } from "@/hooks/useProducts";
import { useSchoolYears } from "@/hooks/useSchoolYears";
import { useCreditOrders } from "@/hooks/useOrders";
import { useResourceMutation } from "@/hooks/useResourceQuery";
import { queryKeys } from "@/lib/queryKeys";
import {
  Edit, Trash2, CheckCircle, AlertCircle, Search,
  DollarSign, Users, TrendingDown, BadgeCheck, Banknote, X
} from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import "./credits.styles.css";

export default function CreditsPage() {
  const queryClient = useQueryClient();
  const { data = [], isLoading: loading, error, refetch } = useCredits();
  const { data: customers = [] } = useCreditCustomers();
  const { data: products = [] } = useCreditProducts();
  const { data: schoolYears = [] } = useSchoolYears();
  const { data: orders = [] } = useCreditOrders();
  const [modalOpen, setModalOpen] = useState(false);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [payingItem, setPayingItem] = useState(null);
  const [payAmount, setPayAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterSY, setFilterSY] = useState("all");
  const [form, setForm] = useState({
    user_id: "", credit_date: "", product_id: "", quantity: "", unit: "kg",
    unit_price: "", total_amount: "", notes: "", school_year_id: "", order_id: ""
  });

  const normalizeProductName = (name) => String(name || "")
    .trim()
    .replace(/\s+x\s*\d+(?:\.\d+)?$/i, "")
    .trim()
    .toLowerCase();
  const getProductForCredit = (item) => products.find(product =>
    item.product_id && String(product.product_id) === String(item.product_id)
  ) || products.find(product =>
    normalizeProductName(product.product_name) === normalizeProductName(item.product_name)
  );
  const getCreditPrice = (item) => item.unit_price ?? getProductForCredit(item)?.price ?? null;

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const autoFillFromOrder = async (orderId) => {
    if (!orderId) return;
    try {
      const { supabase } = await import("@/lib/supabase");
      const { data: order } = await supabase
        .from("orders")
        .select("order_id, user_id, total_amount, created_at")
        .eq("order_id", parseInt(orderId))
        .single();
      if (!order) return;

      // Fetch order items
      const { data: items } = await supabase
        .from("orders_details")
        .select("product_id, quantity, unit_price, sub_total, products(product_name, price, unit)")
        .eq("order_id", parseInt(orderId));

      const firstProductId = items?.[0]?.product_id || "";
      const totalQty = (items || []).reduce((s, i) => s + Number(i.quantity || 0), 0);
      const firstPrice = items?.[0]?.unit_price ?? items?.[0]?.products?.price ?? "";

      setForm(prev => ({
        ...prev,
        user_id: order.user_id || prev.user_id,
        credit_date: order.created_at ? order.created_at.split("T")[0] : prev.credit_date,
        product_id: firstProductId || prev.product_id,
        quantity: totalQty || prev.quantity,
        unit_price: items?.length === 1 ? firstPrice : "",
        unit: items?.length === 1 ? (items[0]?.products?.unit || prev.unit) : prev.unit,
        total_amount: order.total_amount || prev.total_amount,
        order_id: orderId
      }));
    } catch (e) { console.error(e); }
  };

  // Auto-compute total when qty/price change
  const updateComputed = (updates) => {
    const newForm = { ...form, ...updates };
    const qty = parseFloat(newForm.quantity) || 0;
    const price = parseFloat(newForm.unit_price) || 0;
    if (qty > 0 && price > 0) newForm.total_amount = (qty * price).toFixed(2);
    setForm(newForm);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/credits/${editing.id}` : "/api/credits";
      const method = editing ? "PATCH" : "POST";
      const res = await appFetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      if (!res.ok) { const err = await res.json(); throw new Error(err.error || "Failed"); }
      showToast(editing ? "Credit updated!" : "Credit recorded!");
      setModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: queryKeys.credits });
    } catch (err) { showToast(err.message, "error"); }
    setSaving(false);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      user_id: item.user_id || "",
      credit_date: item.credit_date || "",
      product_id: item.product_id || "",
      quantity: item.quantity || "",
      unit: item.unit || "kg",
      unit_price: getCreditPrice(item) ?? "",
      total_amount: item.total_amount || "",
      notes: item.notes || "",
      school_year_id: item.school_year_id || "",
      order_id: item.order_id || ""
    });
    setModalOpen(true);
  };

  const openPay = (item) => {
    setPayingItem(item);
    const balance = Number(item.total_amount || 0) - Number(item.amount_paid || 0);
    setPayAmount(balance.toFixed(2));
    setPayModalOpen(true);
  };

  const handlePay = async () => {
    if (!payingItem) return;
    setSaving(true);
    try {
      const newPaid = Number(payingItem.amount_paid || 0) + Number(payAmount || 0);
      const isPaid = newPaid >= Number(payingItem.total_amount);
      const res = await appFetch(`/api/credits/${payingItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount_paid: newPaid,
          total_amount: payingItem.total_amount,
          is_paid: isPaid,
          paid_date: isPaid ? new Date().toISOString().split("T")[0] : null
        })
      });
      if (!res.ok) throw new Error("Failed to process payment");
      showToast(isPaid ? "Fully paid! ✅" : "Partial payment recorded!");
      setPayModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: queryKeys.credits });
    } catch (err) { showToast(err.message, "error"); }
    setSaving(false);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this credit record?")) return;
    try {
      const res = await appFetch(`/api/credits/${id}`, { method: "DELETE" });
      if (res.ok) { showToast("Credit deleted!"); await queryClient.invalidateQueries({ queryKey: queryKeys.credits }); }
    } catch (e) {}
  };

  // Summaries
  const totalOwed = data.filter(d => !d.is_paid).reduce((s, d) => s + (Number(d.total_amount || 0) - Number(d.amount_paid || 0)), 0);
  const totalPaid = data.filter(d => d.is_paid).reduce((s, d) => s + Number(d.total_amount || 0), 0);
  const unpaidCount = data.filter(d => !d.is_paid).length;
  const paidCount = data.filter(d => d.is_paid).length;
  const uniqueDebtors = new Set(data.filter(d => !d.is_paid).map(d => d.user_id)).size;

  const getPayStatus = (item) => {
    if (item.is_paid) return "paid";
    if (Number(item.amount_paid || 0) > 0) return "partial";
    return "unpaid";
  };

  const filtered = data.filter(d => {
    const status = getPayStatus(d);
    if (filterStatus === "paid" && status !== "paid") return false;
    if (filterStatus === "unpaid" && status === "paid") return false;
    if (filterSY !== "all" && String(d.school_year_id) !== filterSY) return false;
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      return (d.customer_name || "").toLowerCase().includes(s) ||
             (d.product_name || "").toLowerCase().includes(s);
    }
    return true;
  });

  return (
    <div className="cr-container">
      {toast && (
        <div style={{ position: "fixed", top: 20, right: 20, zIndex: 10000, background: toast.type === "success" ? "var(--color-success-surface)" : "var(--color-danger-surface)", color: toast.type === "success" ? "var(--color-success)" : "var(--color-danger)", padding: "12px 20px", borderRadius: 12, fontWeight: 700, fontSize: "0.85rem", display: "flex", alignItems: "center", gap: 8, boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}>
          {toast.type === "success" ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
          {toast.msg}
        </div>
      )}

      <div className="cr-header">
        <div>
          <h2>Credits</h2>
          <p>Track customer credits, payments, and outstanding balances</p>
        </div>
      </div>

      <div className="cr-summary-row">
        <div className="cr-summary-card">
          <span className="cr-summary-val" style={{ color: "var(--color-danger)" }}>₱{totalOwed.toLocaleString()}</span>
          <span className="cr-summary-label"><TrendingDown size={13} /> Total Owed</span>
        </div>
        <div className="cr-summary-card">
          <span className="cr-summary-val" style={{ color: "var(--color-success)" }}>₱{totalPaid.toLocaleString()}</span>
          <span className="cr-summary-label"><BadgeCheck size={13} /> Total Paid</span>
        </div>
        <div className="cr-summary-card">
          <span className="cr-summary-val" style={{ color: "var(--color-warning)" }}>{unpaidCount}</span>
          <span className="cr-summary-label"><DollarSign size={13} /> Unpaid Credits</span>
        </div>
        <div className="cr-summary-card">
          <span className="cr-summary-val" style={{ color: "var(--color-purple)" }}>{uniqueDebtors}</span>
          <span className="cr-summary-label"><Users size={13} /> People with Credits</span>
        </div>
      </div>

      {/* Charts Row */}
      <div style={{ display: "flex", gap: 20, marginBottom: 24, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 260, background: "var(--color-surface)", borderRadius: 14, padding: 20, boxShadow: "0 1px 6px rgba(0,0,0,0.06)" }}>
          <h3 style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--color-text)", marginBottom: 12 }}>Payment Status</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={[
                  { name: "Paid", value: paidCount },
                  { name: "Unpaid", value: unpaidCount },
                ].filter(d => d.value > 0)}
                cx="50%" cy="50%" innerRadius={45} outerRadius={75}
                paddingAngle={4} dataKey="value"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                <Cell fill="var(--color-success)" />
                <Cell fill="var(--color-danger)" />
              </Pie>
              <Tooltip contentStyle={{ background: 'var(--color-surface-raised)', border: '1px solid var(--color-border)', color: 'var(--color-text)' }} itemStyle={{ color: 'var(--color-text)' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div style={{ flex: 1, minWidth: 260, background: "var(--color-surface)", borderRadius: 14, padding: 20, boxShadow: "0 1px 6px rgba(0,0,0,0.06)" }}>
          <h3 style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--color-text)", marginBottom: 12 }}>Amounts: Owed vs Paid</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={[{ name: "Credits", Owed: totalOwed, Paid: totalPaid }]}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} stroke="var(--color-border)" />
              <YAxis tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} stroke="var(--color-border)" />
              <Tooltip contentStyle={{ background: 'var(--color-surface-raised)', border: '1px solid var(--color-border)', color: 'var(--color-text)' }} labelStyle={{ color: 'var(--color-text)' }} cursor={{ fill: 'var(--color-hover)' }} formatter={(v) => `₱${Number(v).toLocaleString()}`} />
              <Bar dataKey="Owed" fill="var(--color-danger)" radius={[6,6,0,0]} />
              <Bar dataKey="Paid" fill="var(--color-success)" radius={[6,6,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="cr-controls">
        <input className="cr-search" type="text" placeholder="Search customer or product..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
        <select className="cr-filter" value={filterSY} onChange={e => setFilterSY(e.target.value)}>
          <option value="all">All School Years</option>
          {schoolYears.map(sy => <option key={sy.school_year_id} value={sy.school_year_id}>{sy.year_label}</option>)}
        </select>
      </div>

      <div style={{ display: 'flex', gap: '8px', padding: '0 0 16px' }}>
        {[
          { value: "all", label: "All", icon: null },
          { value: "paid", label: "Paid", icon: <CheckCircle size={13} /> },
          { value: "unpaid", label: "Unpaid", icon: <AlertCircle size={13} /> },
        ].map(f => (
          <button
            key={f.value}
            onClick={() => setFilterStatus(f.value)}
            style={{
              padding: '8px 20px',
              borderRadius: '10px',
              border: filterStatus === f.value ? 'none' : "1px solid var(--color-border)",
              background: filterStatus === f.value 
                ? (f.value === 'paid' ? '#16a34a' : f.value === 'unpaid' ? '#ef4444' : '#1e293b') 
                : "var(--color-surface)",
              color: filterStatus === f.value ? 'white' : "var(--color-text-muted)",
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              transition: 'all 0.2s',
              fontFamily: 'inherit',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            {f.icon} {f.label}
          </button>
        ))}
      </div>

      <div className="cr-table-card">
        <table className="cr-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Date</th>
              <th>Product</th>
              <th>Qty</th>
              <th>Unit</th>
              <th>Price</th>
              <th>Total</th>
              <th>Paid</th>
              <th>Balance</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="11" style={{ textAlign: "center", padding: "40px" }}>Loading...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan="11" style={{ textAlign: "center", padding: "40px", color: "var(--color-text-muted)" }}>No credit records found.</td></tr>
            ) : filtered.map(item => {
              const balance = Number(item.total_amount || 0) - Number(item.amount_paid || 0);
              const status = getPayStatus(item);
              return (
                <tr 
                  key={item.id}
                  onClick={() => setViewing(item)}
                  style={{ cursor: 'pointer', transition: 'background-color 0.2s' }}
                  title="Click to view details"
                >
                  <td style={{ fontWeight: 700 }}>{item.customer_name || "—"}</td>
                  <td>{new Date(item.credit_date).toLocaleDateString()}</td>
                  <td>{item.product_name || "—"}</td>
                  <td>{item.quantity ?? "—"}</td>
                  <td>{item.unit || getProductForCredit(item)?.unit || "—"}</td>
                  <td>{getCreditPrice(item) != null ? `₱${Number(getCreditPrice(item)).toLocaleString()}` : "—"}</td>
                  <td style={{ fontWeight: 800 }}>₱{Number(item.total_amount).toLocaleString()}</td>
                  <td style={{ color: "var(--color-success)", fontWeight: 700 }}>₱{Number(item.amount_paid || 0).toLocaleString()}</td>
                  <td style={{ color: balance > 0 ? "var(--color-danger)" : "var(--color-success)", fontWeight: 800 }}>₱{balance.toLocaleString()}</td>
                  <td><span className={`cr-badge ${status}`}>{status}</span></td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="cr-actions">
                      {!item.is_paid && <button className="pay" onClick={() => openPay(item)} title="Record Payment"><Banknote size={14} /></button>}
                      <button onClick={() => openEdit(item)} title="Edit"><Edit size={14} /></button>
                      <button className="delete" onClick={() => handleDelete(item.id)} title="Delete"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="cr-modal-overlay" onClick={e => e.target === e.currentTarget && setModalOpen(false)}>
          <div className="cr-modal">
            <h3 style={{ fontWeight: 800, marginBottom: 4 }}>{editing ? "Edit Credit" : "Record New Credit"}</h3>
             <p style={{ fontSize: "0.82rem", color: "var(--color-text-muted)", marginBottom: 8 }}>Track a customer&apos;s credit purchase</p>
            <form onSubmit={handleSubmit} className="cr-form-grid">
              <div className="cr-field full">
                <label>Customer *</label>
                <select required value={form.user_id} onChange={e => setForm({ ...form, user_id: e.target.value, order_id: "" })}>
                  <option value="">— Select Customer —</option>
                  {customers.map(c => <option key={c.user_id} value={c.user_id}>{c.name}</option>)}
                </select>
              </div>
              {!editing && (
                <div className="cr-field full">
                  <label>Auto-fill from Order (Optional)</label>
                  <select 
                    onChange={e => autoFillFromOrder(e.target.value)} 
                    value={form.order_id || ""}
                  >
                    {!form.user_id ? (
                      <option value="">— Select a customer first —</option>
                    ) : (
                      <>
                        <option value="">— Select an Order to auto-fill —</option>
                        {orders.filter(o => String(o.user_id) === String(form.user_id)).length === 0 ? (
                          <option value="" disabled>No order found</option>
                        ) : (
                          orders
                            .filter(o => String(o.user_id) === String(form.user_id))
                            .map(o => (
                              <option key={o.order_id} value={o.order_id}>
                                Order #{o.order_id} — ₱{Number(o.total_amount || 0).toLocaleString()} ({new Date(o.created_at).toLocaleDateString()})
                              </option>
                            ))
                        )}
                      </>
                    )}
                  </select>
                </div>
              )}
              <div className="cr-field">
                <label>Date of Credit *</label>
                <input type="date" required value={form.credit_date} onChange={e => setForm({ ...form, credit_date: e.target.value })} />
              </div>
              <div className="cr-field">
                <label>Product Purchased</label>
                <select
                  value={form.product_id}
                  onChange={e => {
                    const productId = e.target.value;
                    const product = products.find(item => String(item.product_id) === productId);
                    const unitPrice = product?.price == null ? "" : String(product.price);
                    setForm(current => {
                      const quantity = Number(current.quantity) || 0;
                      const price = Number(unitPrice) || 0;
                      return {
                        ...current,
                        product_id: productId,
                        unit: product?.unit || current.unit,
                        unit_price: unitPrice,
                        total_amount: quantity > 0 && unitPrice !== "" ? (quantity * price).toFixed(2) : current.total_amount,
                      };
                    });
                  }}
                >
                  <option value="">— Select Product —</option>
                  {products.map(p => <option key={p.product_id} value={p.product_id}>{p.product_name}</option>)}
                </select>
              </div>
              <div className="cr-field">
                <label>Quantity</label>
                <input type="number" step="0.01" placeholder="e.g., 2.5" value={form.quantity} onChange={e => updateComputed({ quantity: e.target.value })} />
              </div>
              <div className="cr-field">
                <label>Unit</label>
                <select value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })}>
                  <option value="kg">kg</option>
                  <option value="pcs">pcs</option>
                  <option value="pack">pack</option>
                </select>
              </div>
              <div className="cr-field">
                <label>Price (₱)</label>
                <input type="number" step="0.01" placeholder="Price per unit" value={form.unit_price} onChange={e => updateComputed({ unit_price: e.target.value })} />
              </div>
              <div className="cr-field">
                <label>Total Amount (₱) *</label>
                <input type="number" step="0.01" required value={form.total_amount} onChange={e => setForm({ ...form, total_amount: e.target.value })} />
              </div>
              <div className="cr-field">
                <label>School Year</label>
                <select value={form.school_year_id} onChange={e => setForm({ ...form, school_year_id: e.target.value })}>
                  <option value="">— None —</option>
                  {schoolYears.map(sy => <option key={sy.school_year_id} value={sy.school_year_id}>{sy.year_label}</option>)}
                </select>
              </div>
              <div className="cr-field full">
                <label>Notes</label>
                <textarea rows="2" placeholder="e.g., Subject to Salary Deduction" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
              </div>
              <div className="cr-modal-footer full">
                <button type="button" className="cr-btn-cancel" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="cr-btn-save" disabled={saving}>{saving ? "Saving..." : "Save Credit"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {payModalOpen && payingItem && (
        <div className="cr-modal-overlay" onClick={e => e.target === e.currentTarget && setPayModalOpen(false)}>
          <div className="cr-modal" style={{ maxWidth: 420 }}>
            <h3 style={{ fontWeight: 800, marginBottom: 4 }}>Record Payment</h3>
             <p style={{ fontSize: "0.82rem", color: "var(--color-text-muted)" }}>Process payment for {payingItem.customer_name}&apos;s credit</p>
            <div className="cr-pay-info">
              <div className="cr-pay-row"><span>Total Credit:</span><strong>₱{Number(payingItem.total_amount).toLocaleString()}</strong></div>
              <div className="cr-pay-row"><span>Already Paid:</span><strong style={{ color: "var(--color-success)" }}>₱{Number(payingItem.amount_paid || 0).toLocaleString()}</strong></div>
              <div className="cr-pay-row"><span>Balance:</span><strong style={{ color: "var(--color-danger)" }}>₱{(Number(payingItem.total_amount) - Number(payingItem.amount_paid || 0)).toLocaleString()}</strong></div>
            </div>
            <div className="cr-field" style={{ marginBottom: 8 }}>
              <label>Payment Amount (₱)</label>
              <input type="number" step="0.01" min="0.01" max={Number(payingItem.total_amount) - Number(payingItem.amount_paid || 0)} value={payAmount} onChange={e => setPayAmount(e.target.value)} />
            </div>
            <div className="cr-modal-footer">
              <button className="cr-btn-cancel" onClick={() => setPayModalOpen(false)}>Cancel</button>
              <button className="cr-btn-pay" onClick={handlePay} disabled={saving || !payAmount}>{saving ? "Processing..." : "Confirm Payment"}</button>
            </div>
          </div>
        </div>
      )}
      {/* --- Read-only View Modal for Credits --- */}
      {viewing && (() => {
        const vBalance = Number(viewing.total_amount || 0) - Number(viewing.amount_paid || 0);
        const vStatus = getPayStatus(viewing);
        const syLabel = schoolYears.find(sy => String(sy.school_year_id) === String(viewing.school_year_id))?.year_label;
        return (
          <div className="cr-modal-overlay" onClick={e => e.target === e.currentTarget && setViewing(null)}>
            <div className="cr-modal" style={{ maxWidth: '520px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: "1px solid var(--color-border)", paddingBottom: '12px', marginBottom: '20px' }}>
                <h3 style={{ fontWeight: 800, margin: 0, color: "var(--color-text)" }}>Credit Details</h3>
                <button onClick={() => setViewing(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: "var(--color-text-muted)" }}>
                  <X size={20} />
                </button>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* Status + Amount Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px', background: vStatus === 'paid' ? "var(--color-success-surface)" : "var(--color-danger-surface)", borderRadius: '10px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)", textTransform: 'uppercase', letterSpacing: '1px' }}>Status</span>
                    <span className={`cr-badge ${vStatus}`} style={{ fontSize: '0.85rem' }}>{vStatus}</span>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)", display: 'block', textTransform: 'uppercase', letterSpacing: '1px' }}>Total Amount</span>
                    <span style={{ fontWeight: 800, fontSize: '1.2rem', color: "var(--color-text)" }}>₱{Number(viewing.total_amount).toLocaleString()}</span>
                  </div>
                </div>

                {/* Detail Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)" }}>Customer</span>
                    <span style={{ fontWeight: 600, color: "var(--color-text)" }}>{viewing.customer_name || '—'}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)" }}>Date of Credit</span>
                    <span style={{ fontWeight: 600, color: "var(--color-text)" }}>{new Date(viewing.credit_date).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)" }}>Product</span>
                    <span style={{ fontWeight: 600, color: "var(--color-text)" }}>{viewing.product_name || '—'}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)" }}>Quantity</span>
                    <span style={{ fontWeight: 600, color: "var(--color-text)" }}>{viewing.quantity ? `${viewing.quantity} ${viewing.unit || 'kg'}` : '—'}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)" }}>Price</span>
                    <span style={{ fontWeight: 600, color: "var(--color-text)" }}>{getCreditPrice(viewing) != null ? `₱${Number(getCreditPrice(viewing)).toLocaleString()}` : '—'}</span>
                  </div>
                  {viewing.order_id && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)" }}>Order ID</span>
                      <span style={{ fontWeight: 600, color: "var(--color-text)" }}>#{viewing.order_id}</span>
                    </div>
                  )}
                  {syLabel && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)" }}>School Year</span>
                      <span style={{ fontWeight: 600, color: "var(--color-text)" }}>{syLabel}</span>
                    </div>
                  )}
                </div>

                {/* Payment Summary */}
                <div style={{ borderTop: "1px solid var(--color-border)", paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.85rem', color: "var(--color-text-muted)" }}>Amount Paid</span>
                    <span style={{ fontWeight: 700, color: "var(--color-success)" }}>₱{Number(viewing.amount_paid || 0).toLocaleString()}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.85rem', color: "var(--color-text-muted)" }}>Remaining Balance</span>
                    <span style={{ fontWeight: 800, color: vBalance > 0 ? "var(--color-danger)" : "var(--color-success)" }}>₱{vBalance.toLocaleString()}</span>
                  </div>
                  {viewing.paid_date && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.85rem', color: "var(--color-text-muted)" }}>Paid Date</span>
                      <span style={{ fontWeight: 600, color: "var(--color-text)" }}>{new Date(viewing.paid_date).toLocaleDateString()}</span>
                    </div>
                  )}
                </div>

                {viewing.notes && (
                  <div style={{ borderTop: "1px solid var(--color-border)", paddingTop: '16px' }}>
                    <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)", fontWeight: 600 }}>Notes</span>
                    <div style={{ fontSize: '0.85rem', color: "var(--color-text-muted)", marginTop: '4px', fontStyle: 'italic' }}>{viewing.notes}</div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px', paddingTop: '16px', borderTop: "1px solid var(--color-border)" }}>
                <button 
                  onClick={() => setViewing(null)} 
                  style={{ padding: '8px 16px', borderRadius: '6px', border: "1px solid var(--color-border)", background: "var(--color-surface)", color: "var(--color-text-muted)", fontWeight: '600', cursor: 'pointer' }}
                >
                  Close
                </button>
                {!viewing.is_paid && (
                  <button 
                    onClick={() => { const item = viewing; setViewing(null); openPay(item); }} 
                    style={{ padding: '8px 16px', borderRadius: '6px', border: 'none', background: '#16a34a', color: 'white', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Banknote size={16} /> Record Payment
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
