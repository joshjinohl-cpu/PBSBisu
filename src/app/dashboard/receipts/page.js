"use client";

import { useEffect, useState } from "react";
import { Plus, Edit, Trash2, Receipt, TrendingUp, Hash, CheckCircle, AlertCircle, Search } from "lucide-react";
import "./receipts.styles.css";

export default function ReceiptsPage() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterPM, setFilterPM] = useState("all");
  const [form, setForm] = useState({
    order_id: "", receipt_number: "", amount: "", payment_method: "Cash", customer_name: "", items_summary: "", notes: ""
  });

  useEffect(() => { fetchData(); }, []);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/receipts");
      const json = await res.json();
      if (res.ok) setData(json);
    } catch (e) {}
    setLoading(false);
  };

  // Auto-generate receipt number
  const generateReceiptNumber = () => {
    const d = new Date();
    const prefix = "PBS";
    const dateStr = `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,"0")}${String(d.getDate()).padStart(2,"0")}`;
    const rand = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
    return `${prefix}-${dateStr}-${rand}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/receipts/${editing.id}` : "/api/receipts";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      if (!res.ok) { const err = await res.json(); throw new Error(err.error || "Failed to save"); }
      showToast(editing ? "Receipt updated!" : "Receipt created!");
      setModalOpen(false);
      fetchData();
    } catch (err) { showToast(err.message, "error"); }
    setSaving(false);
  };

  const openAdd = () => {
    setEditing(null);
    setForm({
      order_id: "", receipt_number: generateReceiptNumber(), amount: "",
      payment_method: "Cash", customer_name: "", items_summary: "", notes: ""
    });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      order_id: item.order_id || "",
      receipt_number: item.receipt_number || "",
      amount: item.amount || "",
      payment_method: item.payment_method || "Cash",
      customer_name: item.customer_name || "",
      items_summary: item.items_summary || "",
      notes: item.notes || ""
    });
    setModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this receipt?")) return;
    try {
      const res = await fetch(`/api/receipts/${id}`, { method: "DELETE" });
      if (res.ok) { showToast("Receipt deleted!"); fetchData(); }
    } catch (e) {}
  };

  const totalAmount = data.reduce((s, d) => s + Number(d.amount || 0), 0);
  const payBadgeClass = (pm) => {
    const p = (pm || "").toLowerCase();
    if (p === "cod") return "cod";
    if (p === "cash") return "cash";
    if (p === "gcash") return "gcash";
    return "other";
  };

  const filtered = data.filter(d => {
    if (filterPM !== "all" && (d.payment_method || "").toLowerCase() !== filterPM.toLowerCase()) return false;
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      return (d.receipt_number || "").toLowerCase().includes(s) ||
             (d.customer_name || "").toLowerCase().includes(s) ||
             String(d.order_id || "").includes(s);
    }
    return true;
  });

  return (
    <div className="rc-container">
      {toast && (
        <div style={{ position: "fixed", top: 20, right: 20, zIndex: 10000, background: toast.type === "success" ? "#ecfdf5" : "#fef2f2", color: toast.type === "success" ? "#059669" : "#dc2626", padding: "12px 20px", borderRadius: 12, fontWeight: 700, fontSize: "0.85rem", display: "flex", alignItems: "center", gap: 8, boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}>
          {toast.type === "success" ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
          {toast.msg}
        </div>
      )}

      <div className="rc-header">
        <div>
          <h2>Receipts</h2>
          <p>View and manage payment receipts for orders</p>
        </div>
        <button className="rc-add-btn" onClick={openAdd}>
          <Plus size={16} /> Issue Receipt
        </button>
      </div>

      <div className="rc-summary-row">
        <div className="rc-summary-card">
          <span className="rc-summary-val" style={{ color: "#10b981" }}>₱{totalAmount.toLocaleString()}</span>
          <span className="rc-summary-label"><TrendingUp size={13} /> Total Receipted</span>
        </div>
        <div className="rc-summary-card">
          <span className="rc-summary-val" style={{ color: "#6366f1" }}>{data.length}</span>
          <span className="rc-summary-label"><Hash size={13} /> Total Receipts</span>
        </div>
        <div className="rc-summary-card">
          <span className="rc-summary-val" style={{ color: "#f59e0b" }}>{data.filter(d => (d.payment_method||"").toLowerCase() === "gcash").length}</span>
          <span className="rc-summary-label"><Receipt size={13} /> GCash Payments</span>
        </div>
      </div>

      <div className="rc-controls">
        <input className="rc-search" type="text" placeholder="Search receipt #, customer..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
        <select className="rc-filter" value={filterPM} onChange={e => setFilterPM(e.target.value)}>
          <option value="all">All Methods</option>
          <option value="Cash">Cash</option>
          <option value="COD">COD</option>
          <option value="GCash">GCash</option>
        </select>
      </div>

      <div className="rc-table-card">
        <table className="rc-table">
          <thead>
            <tr>
              <th>Receipt #</th>
              <th>Customer</th>
              <th>Order ID</th>
              <th>Amount</th>
              <th>Payment</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="7" style={{ textAlign: "center", padding: "40px" }}>Loading...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan="7" style={{ textAlign: "center", padding: "40px", color: "#94a3b8" }}>No receipts found.</td></tr>
            ) : filtered.map(item => (
              <tr key={item.id}>
                <td><span className="rc-receipt-num">{item.receipt_number}</span></td>
                <td style={{ fontWeight: 600 }}>{item.customer_name || "—"}</td>
                <td>{item.order_id ? `#${item.order_id}` : "—"}</td>
                <td style={{ fontWeight: 800, color: "#059669" }}>₱{Number(item.amount).toLocaleString()}</td>
                <td><span className={`rc-pay-badge ${payBadgeClass(item.payment_method)}`}>{item.payment_method || "—"}</span></td>
                <td>{new Date(item.issued_date).toLocaleDateString()}</td>
                <td>
                  <div className="rc-actions">
                    <button onClick={() => openEdit(item)} title="Edit"><Edit size={14} /></button>
                    <button className="delete" onClick={() => handleDelete(item.id)} title="Delete"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="rc-modal-overlay" onClick={e => e.target === e.currentTarget && setModalOpen(false)}>
          <div className="rc-modal">
            <h3 style={{ fontWeight: 800, marginBottom: 4 }}>{editing ? "Edit Receipt" : "Issue New Receipt"}</h3>
            <p style={{ fontSize: "0.82rem", color: "#64748b", marginBottom: 16 }}>Record a payment receipt for an order</p>
            <form onSubmit={handleSubmit} className="rc-form-grid">
              <div className="rc-field">
                <label>Receipt Number *</label>
                <input type="text" required value={form.receipt_number} onChange={e => setForm({ ...form, receipt_number: e.target.value })} />
              </div>
              <div className="rc-field">
                <label>Order ID</label>
                <input type="number" placeholder="(Optional)" value={form.order_id} onChange={e => setForm({ ...form, order_id: e.target.value })} />
              </div>
              <div className="rc-field">
                <label>Customer Name</label>
                <input type="text" placeholder="Customer name" value={form.customer_name} onChange={e => setForm({ ...form, customer_name: e.target.value })} />
              </div>
              <div className="rc-field">
                <label>Amount (₱) *</label>
                <input type="number" step="0.01" required value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
              </div>
              <div className="rc-field">
                <label>Payment Method</label>
                <select value={form.payment_method} onChange={e => setForm({ ...form, payment_method: e.target.value })}>
                  <option value="Cash">Cash</option>
                  <option value="COD">COD</option>
                  <option value="GCash">GCash</option>
                </select>
              </div>
              <div className="rc-field full">
                <label>Items Summary</label>
                <textarea rows="2" placeholder="List of items purchased..." value={form.items_summary} onChange={e => setForm({ ...form, items_summary: e.target.value })} />
              </div>
              <div className="rc-field full">
                <label>Notes</label>
                <textarea rows="2" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
              </div>
              <div className="rc-modal-footer full">
                <button type="button" className="rc-btn-cancel" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="rc-btn-save" disabled={saving}>{saving ? "Saving..." : "Save Receipt"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
