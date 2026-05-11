"use client";

import { useEffect, useState, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { Plus, Edit, Trash2, Receipt, TrendingUp, Hash, CheckCircle, AlertCircle, Search, Printer, ChevronDown } from "lucide-react";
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

  // Autocomplete states
  const [ordersList, setOrdersList] = useState([]);
  const [customersList, setCustomersList] = useState([]);
  const [showOrderSuggestions, setShowOrderSuggestions] = useState(false);
  const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false);
  const orderRef = useRef(null);
  const customerRef = useRef(null);

  useEffect(() => { 
    fetchData(); 
    fetchAutocompleteData();
    
    const handleClickOutside = (e) => {
      if (orderRef.current && !orderRef.current.contains(e.target)) setShowOrderSuggestions(false);
      if (customerRef.current && !customerRef.current.contains(e.target)) setShowCustomerSuggestions(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchAutocompleteData = async () => {
    try {
      // Fetch all registered users
      const { data: uData } = await supabase
        .from('users')
        .select('user_id, fname, lname')
        .order('fname', { ascending: true });
      
      let uMap = {};
      if (uData) {
        uMap = Object.fromEntries(uData.map(u => [u.user_id, [u.fname, u.lname].filter(Boolean).join(" ")]));
        setCustomersList(uData.map(u => ({
          id: u.user_id,
          name: uMap[u.user_id]
        })));
      }

      // Fetch active orders
      const { data: oData } = await supabase
        .from('orders')
        .select('order_id, total_amount, user_id')
        .eq('is_deleted', false)
        .order('order_date', { ascending: false });
      
      if (oData) {
        setOrdersList(oData.map(o => ({
          id: o.order_id,
          amount: o.total_amount,
          customer: uMap[o.user_id] || "Guest"
        })));
      }
    } catch (e) {
      console.error("Error fetching autocomplete data:", e);
    }
  };

  const handleSelectOrder = (order) => {
    setForm(prev => ({
      ...prev,
      order_id: order.id,
      customer_name: order.customer,
      amount: order.amount
    }));
    setShowOrderSuggestions(false);
  };

  const handleSelectCustomer = (customer) => {
    setForm(prev => ({ ...prev, customer_name: customer.name }));
    setShowCustomerSuggestions(false);
  };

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
      
      const payload = {
        ...form,
        issued_by: localStorage.getItem("user_id")
      };

      const res = await fetch(url, { 
        method, 
        headers: { "Content-Type": "application/json" }, 
        body: JSON.stringify(payload) 
      });
      
      if (!res.ok) { 
        const err = await res.json(); 
        console.error("Save error details:", err);
        throw new Error(err.error || "Failed to save"); 
      }
      
      showToast(editing ? "Receipt updated!" : "Receipt created!");
      setModalOpen(false);
      fetchData();
      fetchAutocompleteData(); // Refresh lists
    } catch (err) { 
      showToast(err.message, "error"); 
    }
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

  const printReceipt = (item) => {
    const win = window.open("", "_blank", "width=400,height=600");
    win.document.write(`
      <html>
      <head>
        <title>Receipt - ${item.receipt_number}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Segoe UI', Arial, sans-serif; padding: 24px; max-width: 380px; margin: 0 auto; }
          .header { text-align: center; border-bottom: 2px dashed #ccc; padding-bottom: 16px; margin-bottom: 16px; }
          .header h1 { font-size: 1.2rem; font-weight: 800; }
          .header p { font-size: 0.8rem; color: #666; margin-top: 4px; }
          .or-no { font-size: 1.1rem; font-weight: 800; color: #333; text-align: center; margin: 12px 0; }
          .row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 0.88rem; }
          .row .label { color: #666; }
          .row .value { font-weight: 700; }
          .total-row { border-top: 2px dashed #ccc; margin-top: 12px; padding-top: 12px; }
          .total-row .value { font-size: 1.2rem; color: #16a34a; }
          .items { margin: 12px 0; padding: 12px; background: #f8f8f8; border-radius: 8px; font-size: 0.82rem; }
          .items-label { font-weight: 700; margin-bottom: 6px; }
          .footer { text-align: center; margin-top: 24px; padding-top: 16px; border-top: 2px dashed #ccc; font-size: 0.75rem; color: #999; }
          @media print { body { padding: 12px; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>PBS BISU</h1>
          <p>Production Business Services</p>
        </div>
        <div class="or-no">OR No. ${item.receipt_number}</div>
        <div class="row"><span class="label">Date:</span><span class="value">${new Date(item.issued_date).toLocaleDateString()}</span></div>
        <div class="row"><span class="label">Customer:</span><span class="value">${item.customer_name || 'Walk-in'}</span></div>
        ${item.order_id ? `<div class="row"><span class="label">Order ID:</span><span class="value">#${item.order_id}</span></div>` : ''}
        <div class="row"><span class="label">Payment:</span><span class="value">${item.payment_method || 'Cash'}</span></div>
        ${item.items_summary ? `<div class="items"><div class="items-label">Items:</div>${item.items_summary}</div>` : ''}
        <div class="row total-row"><span class="label">TOTAL AMOUNT:</span><span class="value">₱${Number(item.amount).toLocaleString()}</span></div>
        ${item.notes ? `<div style="margin-top:12px;font-size:0.8rem;color:#666"><b>Notes:</b> ${item.notes}</div>` : ''}
        <div class="footer">Thank you for your purchase!<br>This serves as your official receipt.</div>
      </body>
      </html>
    `);
    win.document.close();
    setTimeout(() => { win.print(); }, 300);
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
        <input className="rc-search" type="text" placeholder="Search OR No., customer..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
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
              <th>OR No.</th>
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
                    <button onClick={() => printReceipt(item)} title="Print Receipt"><Printer size={14} /></button>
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
                <label>OR No. (Official Receipt) *</label>
                <input type="text" required value={form.receipt_number} onChange={e => setForm({ ...form, receipt_number: e.target.value })} />
              </div>
              
              <div className="rc-field" style={{ position: 'relative' }} ref={orderRef}>
                <label>Order ID</label>
                <div className="rc-input-wrap">
                  <input 
                    type="text" 
                    placeholder="Search Order ID..." 
                    value={form.order_id} 
                    onFocus={() => setShowOrderSuggestions(true)}
                    onChange={e => {
                      setForm({ ...form, order_id: e.target.value });
                      setShowOrderSuggestions(true);
                    }} 
                  />
                  <ChevronDown size={14} className="rc-input-icon" />
                </div>
                {showOrderSuggestions && (
                  <div className="rc-suggestions">
                    {ordersList
                      .filter(o => {
                        const matchesId = o.id.toString().includes(form.order_id);
                        const matchesCustomer = !form.customer_name || o.customer.toLowerCase().includes(form.customer_name.toLowerCase());
                        return matchesId && matchesCustomer;
                      })
                      .slice(0, 5)
                      .map(o => (
                        <div key={o.id} className="rc-suggestion-item" onClick={() => handleSelectOrder(o)}>
                          <div>
                            <strong>#{o.id}</strong>
                            <span className="rc-suggest-sub">{o.customer}</span>
                          </div>
                          <span className="rc-suggest-price">₱{Number(o.amount).toLocaleString()}</span>
                        </div>
                      ))}
                    {ordersList.filter(o => {
                      const matchesId = o.id.toString().includes(form.order_id);
                      const matchesCustomer = !form.customer_name || o.customer.toLowerCase().includes(form.customer_name.toLowerCase());
                      return matchesId && matchesCustomer;
                    }).length === 0 && (
                      <div className="rc-suggestion-empty">No orders found</div>
                    )}
                  </div>
                )}
              </div>

              <div className="rc-field" style={{ position: 'relative' }} ref={customerRef}>
                <label>Customer Name</label>
                <div className="rc-input-wrap">
                  <input 
                    type="text" 
                    placeholder="Search customer..." 
                    value={form.customer_name} 
                    onFocus={() => setShowCustomerSuggestions(true)}
                    onChange={e => {
                      setForm({ ...form, customer_name: e.target.value });
                      setShowCustomerSuggestions(true);
                    }} 
                  />
                  <ChevronDown size={14} className="rc-input-icon" />
                </div>
                {showCustomerSuggestions && (
                  <div className="rc-suggestions">
                    {customersList
                      .filter(c => c.name.toLowerCase().includes(form.customer_name.toLowerCase()))
                      .slice(0, 5)
                      .map(c => (
                        <div key={c.id} className="rc-suggestion-item" onClick={() => handleSelectCustomer(c)}>
                          {c.name}
                        </div>
                      ))}
                  </div>
                )}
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
