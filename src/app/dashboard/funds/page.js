"use client";

import { useEffect, useState } from "react";
import { Plus, Edit, Trash2, X, Save, CheckCircle, AlertCircle, Wallet, TrendingUp, TrendingDown, PiggyBank } from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from "recharts";
import "./funds.styles.css";

export default function FundsPage() {
  const [funds, setFunds] = useState([]);
  const [schoolYears, setSchoolYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [filterType, setFilterType] = useState("all");
  const [filterSY, setFilterSY] = useState("all");
  const [form, setForm] = useState({
    fund_name: "", description: "", type: "income", amount: "", date: "", school_year_id: "", notes: ""
  });

  useEffect(() => { fetchData(); fetchSchoolYears(); }, []);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/funds");
      const json = await res.json();
      if (res.ok) {
        // Map database columns to match frontend form state
        const mappedData = json.map(item => ({
          ...item,
          id: item.fund_id,
          type: item.fund_type,
          date: item.transaction_date,
          // If description is null, attempt to use notes if it exists in data
          description: item.description || item.notes || ""
        }));
        setFunds(mappedData);
      }
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const fetchSchoolYears = async () => {
    try {
      const res = await fetch("/api/school-years");
      const data = await res.json();
      if (res.ok) setSchoolYears(data);
    } catch (e) {}
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ fund_name: "", description: "", type: "income", amount: "", date: "", school_year_id: "", notes: "" });
    setModalOpen(true);
  };

  const openEdit = (f) => {
    setEditing(f);
    setForm({
      fund_name: f.fund_name || "",
      description: f.description || "",
      type: f.type || "income",
      amount: f.amount || "",
      date: f.date || "",
      school_year_id: f.school_year_id || "",
      notes: f.notes || ""
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/funds/${editing.fund_id}` : "/api/funds";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed");
      }
      showToast(editing ? "Fund updated!" : "Fund added!");
      setModalOpen(false);
      fetchData();
    } catch (err) {
      showToast(err.message, "error");
    }
    setSaving(false);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this fund entry?")) return;
    try {
      const res = await fetch(`/api/funds/${id}`, { method: "DELETE" });
      if (res.ok) { showToast("Fund deleted!"); fetchData(); }
    } catch (err) { showToast("Delete failed", "error"); }
  };

  // Compute summaries
  const totalIncome = funds.filter(f => f.type === "income").reduce((s, f) => s + Number(f.amount || 0), 0);
  const totalExpense = funds.filter(f => f.type === "expense").reduce((s, f) => s + Number(f.amount || 0), 0);
  const totalSavings = funds.filter(f => f.type === "savings").reduce((s, f) => s + Number(f.amount || 0), 0);

  // Filter
  const filtered = funds.filter(f => {
    if (filterType !== "all" && f.type !== filterType) return false;
    if (filterSY !== "all" && String(f.school_year_id) !== filterSY) return false;
    return true;
  });

  return (
    <div className="fn-container">
      {toast && (
        <div className={`fn-toast ${toast.type}`}>
          {toast.type === "success" ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
          {toast.msg}
        </div>
      )}

      <div className="fn-header">
        <div>
          <h2>Fund & Savings Management</h2>
          <p>Track income, expenses, and savings across school years</p>
        </div>
        <button className="fn-add-btn" onClick={openAdd}>
          <Plus size={16} /> Add Fund Entry
        </button>
      </div>

      {/* Summary Cards */}
      <div className="fn-summary-row">
        <div className="fn-summary-card">
          <span className="fn-summary-val" style={{ color: "#16a34a" }}>₱{totalIncome.toLocaleString()}</span>
          <span className="fn-summary-label"><TrendingUp size={13} style={{marginRight:4}} />Total Income</span>
        </div>
        <div className="fn-summary-card">
          <span className="fn-summary-val" style={{ color: "#ef4444" }}>₱{totalExpense.toLocaleString()}</span>
          <span className="fn-summary-label"><TrendingDown size={13} style={{marginRight:4}} />Total Expenses</span>
        </div>
        <div className="fn-summary-card">
          <span className="fn-summary-val" style={{ color: "#2563eb" }}>₱{totalSavings.toLocaleString()}</span>
          <span className="fn-summary-label"><PiggyBank size={13} style={{marginRight:4}} />Total Savings</span>
        </div>
        <div className="fn-summary-card">
          <span className="fn-summary-val" style={{ color: "#6366f1" }}>₱{(totalIncome - totalExpense + totalSavings).toLocaleString()}</span>
          <span className="fn-summary-label">Net Balance</span>
        </div>
      </div>

      {/* Charts Row */}
      <div style={{ display: "flex", gap: 20, marginBottom: 24, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 280, background: "#fff", borderRadius: 14, padding: 20, boxShadow: "0 1px 6px rgba(0,0,0,0.06)" }}>
          <h3 style={{ fontSize: "0.9rem", fontWeight: 700, color: "#334155", marginBottom: 12 }}>Fund Distribution</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={[
                  { name: "Income", value: totalIncome },
                  { name: "Expense", value: totalExpense },
                  { name: "Savings", value: totalSavings },
                ].filter(d => d.value > 0)}
                cx="50%" cy="50%" innerRadius={50} outerRadius={80}
                paddingAngle={4} dataKey="value"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                <Cell fill="#16a34a" />
                <Cell fill="#ef4444" />
                <Cell fill="#2563eb" />
              </Pie>
              <Tooltip formatter={(v) => `₱${Number(v).toLocaleString()}`} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div style={{ flex: 1, minWidth: 280, background: "#fff", borderRadius: 14, padding: 20, boxShadow: "0 1px 6px rgba(0,0,0,0.06)" }}>
          <h3 style={{ fontSize: "0.9rem", fontWeight: 700, color: "#334155", marginBottom: 12 }}>By School Year</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={schoolYears.map(sy => {
              const syFunds = funds.filter(f => f.school_year_id === sy.school_year_id);
              return {
                name: sy.year_label,
                Income: syFunds.filter(f => f.type === "income").reduce((s, f) => s + Number(f.amount || 0), 0),
                Expense: syFunds.filter(f => f.type === "expense").reduce((s, f) => s + Number(f.amount || 0), 0),
                Savings: syFunds.filter(f => f.type === "savings").reduce((s, f) => s + Number(f.amount || 0), 0),
              };
            }).filter(d => d.Income > 0 || d.Expense > 0 || d.Savings > 0)}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => `₱${Number(v).toLocaleString()}`} />
              <Legend />
              <Bar dataKey="Income" fill="#16a34a" radius={[4,4,0,0]} />
              <Bar dataKey="Expense" fill="#ef4444" radius={[4,4,0,0]} />
              <Bar dataKey="Savings" fill="#2563eb" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Filters */}
      <div className="fn-controls">
        <select className="fn-filter" value={filterType} onChange={e => setFilterType(e.target.value)}>
          <option value="all">All Types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
          <option value="savings">Savings</option>
        </select>
        <select className="fn-filter" value={filterSY} onChange={e => setFilterSY(e.target.value)}>
          <option value="all">All School Years</option>
          {schoolYears.map(sy => (
            <option key={sy.school_year_id} value={String(sy.school_year_id)}>{sy.year_label}</option>
          ))}
        </select>
      </div>

      <div className="fn-table-card">
        <table className="fn-table">
          <thead>
            <tr>
              <th>Fund Name</th>
              <th>Type</th>
              <th>Amount</th>
              <th>School Year</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="6" className="fn-empty">Loading...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan="6" className="fn-empty">
                <Wallet size={40} style={{ opacity: 0.3, marginBottom: 8 }} />
                <p>No fund entries found.</p>
              </td></tr>
            ) : filtered.map(f => (
              <tr key={f.id}>
                <td>
                  <div style={{ fontWeight: 700 }}>{f.fund_name}</div>
                  {f.description && <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: 2 }}>{f.description}</div>}
                </td>
                <td>
                  <span className={`fn-type-badge ${f.type}`}>{f.type}</span>
                </td>
                <td>
                  <span className={`fn-amount ${f.type}`}>
                    {f.type === "expense" ? "-" : "+"}₱{Number(f.amount || 0).toLocaleString()}
                  </span>
                </td>
                <td>{f.school_years?.year_label || "—"}</td>
                <td>{f.date ? new Date(f.date).toLocaleDateString() : "—"}</td>
                <td>
                  <div className="fn-actions">
                    <button onClick={() => openEdit(f)} title="Edit"><Edit size={15} /></button>
                    <button className="delete" onClick={() => handleDelete(f.id)} title="Delete"><Trash2 size={15} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fn-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}>
          <div className="fn-modal" onClick={e => e.stopPropagation()}>
            <div className="fn-modal-header">
              <h3>{editing ? "Edit Fund Entry" : "Add Fund Entry"}</h3>
              <button className="fn-modal-close" onClick={() => setModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="fn-modal-body">
                <div className="fn-field">
                  <label>Fund Name <span style={{color:"#ef4444"}}>*</span></label>
                  <input type="text" required placeholder="e.g., Fishpond Revenue" value={form.fund_name} onChange={e => setForm({...form, fund_name: e.target.value})} />
                </div>
                <div className="fn-form-row">
                  <div className="fn-field">
                    <label>Type <span style={{color:"#ef4444"}}>*</span></label>
                    <select value={form.type} onChange={e => setForm({...form, type: e.target.value})}>
                      <option value="income">Income</option>
                      <option value="expense">Expense</option>
                      <option value="savings">Savings</option>
                    </select>
                  </div>
                  <div className="fn-field">
                    <label>Amount <span style={{color:"#ef4444"}}>*</span></label>
                    <input type="number" step="0.01" min="0" required placeholder="0.00" value={form.amount} onChange={e => setForm({...form, amount: e.target.value})} />
                  </div>
                </div>
                <div className="fn-form-row">
                  <div className="fn-field">
                    <label>Date</label>
                    <input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} />
                  </div>
                  <div className="fn-field">
                    <label>School Year</label>
                    <select value={form.school_year_id} onChange={e => setForm({...form, school_year_id: e.target.value})}>
                      <option value="">— None —</option>
                      {schoolYears.map(sy => (
                        <option key={sy.school_year_id} value={sy.school_year_id}>{sy.year_label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="fn-field">
                  <label>Description</label>
                  <input type="text" placeholder="Brief description..." value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
                </div>
                <div className="fn-field">
                  <label>Notes</label>
                  <textarea placeholder="Additional notes..." value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} />
                </div>
              </div>
              <div className="fn-modal-footer">
                <button type="button" className="fn-btn-cancel" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="fn-btn-save" disabled={saving}>
                  <Save size={15} /> {saving ? "Saving..." : editing ? "Update" : "Add Entry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
