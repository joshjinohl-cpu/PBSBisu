"use client";
import { appFetch } from "@/lib/clientAuth";

import { useEffect, useState, useRef } from "react";
import { authHeaders } from "@/lib/clientAuth";
import { Plus, Edit, Trash2, Receipt, TrendingUp, Hash, CheckCircle, AlertCircle, Search, Printer, ChevronDown, X } from "lucide-react";
import { printHeaderCSS, printHeaderHTML } from "@/lib/printHeader";
import "./receipts.styles.css";

export default function ReceiptsPage() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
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
      const response = await appFetch("/api/admin/receipts/options", {
        headers: authHeaders(),
      });
      if (!response.ok) throw new Error("Failed to load receipt options");
      const { users: uData = [], orders: oData = [] } = await response.json();
      
      let uMap = {};
      if (uData) {
        uMap = Object.fromEntries(uData.map(u => [u.user_id, [u.fname, u.lname].filter(Boolean).join(" ")]));
        setCustomersList(uData.map(u => ({
          id: u.user_id,
          name: uMap[u.user_id]
        })));
      }

      setOrdersList(oData.map(o => ({
        id: o.order_id,
        amount: o.total_amount,
        shipping_fee: o.shipping_fee || 0,
        customer: uMap[o.user_id] || "Guest"
      })));
    } catch (e) {
      console.error("Error fetching autocomplete data:", e);
    }
  };

  const handleSelectOrder = (order) => {
    let newItemsSummary = "";
    if (order.shipping_fee > 0) {
      newItemsSummary = `Delivery Fee: ₱${Number(order.shipping_fee).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;
    }
    
    setForm(prev => ({
      ...prev,
      order_id: order.id,
      customer_name: order.customer,
      amount: order.amount,
      items_summary: newItemsSummary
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
      const response = await appFetch("/api/receipts", { headers: authHeaders() });
      if (!response.ok) throw new Error("Failed to load receipts");
      const data = await response.json();

      // Extract details through joins
      const PM_MAP = { 1: "COD", 2: "Cash", 3: "GCASH", 4: "Maya", 5: "Credit" };
      const enriched = data.map(item => {
        const orderInfo = item.orders;
        const user = orderInfo?.users;
        return {
          id: item.id,
          receipt_number: item.receipt_number,
          amount: item.amount,
          notes: item.notes,
          issued_date: item.issued_date,
          order_id: item.order_id,
          payment_method: item.payment_method || PM_MAP[orderInfo?.payment_method_id] || "Cash",
          customer_name: item.customer_name || (user ? `${user.fname || ''} ${user.lname || ''}`.trim() : "Unknown"),
        };
      });
      setData(enriched || []);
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
      
      const payload = { ...form };

      const res = await appFetch(url, {
        method, 
        headers: authHeaders({ "Content-Type": "application/json" }),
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
      const res = await appFetch(`/api/receipts/${id}`, { method: "DELETE", headers: authHeaders() });
      if (res.ok) { showToast("Receipt deleted!"); fetchData(); }
    } catch (e) {}
  };

  const printReceipt = (item) => {
    // Generate barcode-like SVG from receipt number
    const barcodeStr = (item.receipt_number || "PBS-0000").replace(/[^A-Z0-9]/gi, "");
    let barcodeBars = "";
    for (let i = 0; i < barcodeStr.length; i++) {
      const code = barcodeStr.charCodeAt(i);
      // Generate 4 bars per character with varying widths
      for (let j = 0; j < 4; j++) {
        const w = ((code * (j + 1) * 7) % 3) + 1;
        const gap = ((code * (j + 1) * 13) % 2) + 1;
        barcodeBars += `<rect x="${i * 12 + j * 3}" y="0" width="${w}" height="40" fill="#1a1a1a"/>`;
      }
    }
    const barcodeWidth = barcodeStr.length * 12;

    // Format date more naturally
    const d = new Date(item.issued_date);
    const dateStr = d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
    const timeStr = d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });

    // Build items list
    const itemLines = (item.items_summary || "").split(/[,\n]/).filter(Boolean).map(s => s.trim());

    const iframe = document.createElement('iframe');
    iframe.style.position = 'absolute';
    iframe.style.top = '-10000px';
    iframe.style.width = '0px';
    iframe.style.height = '0px';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow ? iframe.contentWindow.document : iframe.contentDocument;
    
    doc.open();
    doc.write(`
      <html>
      <head>
        <title>Receipt - ${item.receipt_number}</title>
        <base href="${typeof window !== 'undefined' ? window.location.origin : ''}/">
        <style>
          @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&display=swap');

          * { margin: 0; padding: 0; box-sizing: border-box; }
          ${printHeaderCSS}

          html, body {
            width: 100%;
            height: 100%;
            background: #e8e4de;
            display: flex;
            justify-content: center;
            padding: 20px 0;
          }

          .receipt-wrapper {
            width: 320px;
            position: relative;
          }

          /* Torn edge top */
          .torn-edge-top {
            width: 100%;
            height: 20px;
            background: #faf8f4;
            mask-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 320 20' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 20 L0 12 Q4 8 8 12 Q12 16 16 10 Q20 4 24 10 Q28 15 32 8 Q36 2 40 9 Q44 14 48 7 Q52 1 56 8 Q60 13 64 6 Q68 0 72 7 Q76 12 80 5 Q84 0 88 6 Q92 11 96 4 Q100 0 104 5 Q108 10 112 3 Q116 0 120 6 Q124 11 128 4 Q132 0 136 7 Q140 13 144 6 Q148 0 152 8 Q156 14 160 7 Q164 1 168 9 Q172 15 176 8 Q180 2 184 10 Q188 16 192 9 Q196 3 200 11 Q204 17 208 10 Q212 4 216 12 Q220 18 224 11 Q228 5 232 9 Q236 13 240 6 Q244 0 248 7 Q252 12 256 5 Q260 0 264 8 Q268 14 272 7 Q276 1 280 9 Q284 15 288 8 Q292 2 296 10 Q300 16 304 9 Q308 3 312 11 Q316 17 320 10 L320 20 Z' fill='white'/%3E%3C/svg%3E");
            -webkit-mask-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 320 20' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 20 L0 12 Q4 8 8 12 Q12 16 16 10 Q20 4 24 10 Q28 15 32 8 Q36 2 40 9 Q44 14 48 7 Q52 1 56 8 Q60 13 64 6 Q68 0 72 7 Q76 12 80 5 Q84 0 88 6 Q92 11 96 4 Q100 0 104 5 Q108 10 112 3 Q116 0 120 6 Q124 11 128 4 Q132 0 136 7 Q140 13 144 6 Q148 0 152 8 Q156 14 160 7 Q164 1 168 9 Q172 15 176 8 Q180 2 184 10 Q188 16 192 9 Q196 3 200 11 Q204 17 208 10 Q212 4 216 12 Q220 18 224 11 Q228 5 232 9 Q236 13 240 6 Q244 0 248 7 Q252 12 256 5 Q260 0 264 8 Q268 14 272 7 Q276 1 280 9 Q284 15 288 8 Q292 2 296 10 Q300 16 304 9 Q308 3 312 11 Q316 17 320 10 L320 20 Z' fill='white'/%3E%3C/svg%3E");
            mask-size: 100% 100%;
            -webkit-mask-size: 100% 100%;
          }

          /* Main receipt body */
          .receipt {
            width: 320px;
            background: #faf8f4;
            padding: 8px 28px 20px;
            font-family: 'IBM Plex Mono', 'Courier New', monospace;
            color: #1a1a1a;
            position: relative;
            box-shadow: 0 2px 20px rgba(0,0,0,0.12);
          }

          /* Subtle thermal paper texture */
          .receipt::before {
            content: '';
            position: absolute;
            inset: 0;
            background-image: url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100' height='100' filter='url(%23n)' opacity='0.03'/%3E%3C/svg%3E");
            pointer-events: none;
            z-index: 1;
          }

          .receipt > * { position: relative; z-index: 2; }

          /* Torn edge bottom */
          .torn-edge-bottom {
            width: 100%;
            height: 20px;
            background: #faf8f4;
            mask-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 320 20' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 0 L0 8 Q4 12 8 8 Q12 4 16 10 Q20 16 24 10 Q28 5 32 12 Q36 18 40 11 Q44 6 48 13 Q52 19 56 12 Q60 7 64 14 Q68 20 72 13 Q76 8 80 15 Q84 20 88 14 Q92 9 96 16 Q100 20 104 15 Q108 10 112 17 Q116 20 120 14 Q124 9 128 16 Q132 20 136 13 Q140 7 144 14 Q148 20 152 12 Q156 6 160 13 Q164 19 168 11 Q172 5 176 12 Q180 18 184 10 Q188 4 192 11 Q196 17 200 9 Q204 3 208 10 Q212 16 216 8 Q220 2 224 9 Q228 15 232 11 Q236 7 240 14 Q244 20 248 13 Q252 8 256 15 Q260 20 264 12 Q268 6 272 13 Q276 19 280 11 Q284 5 288 12 Q292 18 296 10 Q300 4 304 11 Q308 17 312 9 Q316 3 320 10 L320 0 Z' fill='white'/%3E%3C/svg%3E");
            -webkit-mask-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 320 20' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 0 L0 8 Q4 12 8 8 Q12 4 16 10 Q20 16 24 10 Q28 5 32 12 Q36 18 40 11 Q44 6 48 13 Q52 19 56 12 Q60 7 64 14 Q68 20 72 13 Q76 8 80 15 Q84 20 88 14 Q92 9 96 16 Q100 20 104 15 Q108 10 112 17 Q116 20 120 14 Q124 9 128 16 Q132 20 136 13 Q140 7 144 14 Q148 20 152 12 Q156 6 160 13 Q164 19 168 11 Q172 5 176 12 Q180 18 184 10 Q188 4 192 11 Q196 17 200 9 Q204 3 208 10 Q212 16 216 8 Q220 2 224 9 Q228 15 232 11 Q236 7 240 14 Q244 20 248 13 Q252 8 256 15 Q260 20 264 12 Q268 6 272 13 Q276 19 280 11 Q284 5 288 12 Q292 18 296 10 Q300 4 304 11 Q308 17 312 9 Q316 3 320 10 L320 0 Z' fill='white'/%3E%3C/svg%3E");
            mask-size: 100% 100%;
            -webkit-mask-size: 100% 100%;
            box-shadow: 0 4px 16px rgba(0,0,0,0.08);
          }

          /* Typography */
          .store-name {
            text-align: center;
            font-size: 1.4rem;
            font-weight: 700;
            letter-spacing: 4px;
            text-transform: uppercase;
            margin-bottom: 2px;
          }

          .store-sub {
            text-align: center;
            font-size: 0.6rem;
            letter-spacing: 2px;
            text-transform: uppercase;
            color: #555;
            margin-bottom: 2px;
          }

          .store-addr {
            text-align: center;
            font-size: 0.55rem;
            color: #888;
            letter-spacing: 0.5px;
          }

          /* Dashed separators — mimics dot-matrix / thermal */
          .sep {
            border: none;
            border-top: 1.5px dashed #aaa;
            margin: 10px 0;
          }

          .sep-double {
            border: none;
            height: 0;
            border-top: 1.5px dashed #888;
            border-bottom: 1.5px dashed #888;
            margin: 10px 0;
            padding-top: 3px;
          }

          /* OR Number */
          .or-number {
            text-align: center;
            font-size: 0.82rem;
            font-weight: 700;
            letter-spacing: 1.5px;
            padding: 6px 0;
          }

          .or-label {
            font-size: 0.6rem;
            color: #777;
            letter-spacing: 1px;
            display: block;
            margin-bottom: 2px;
          }

          /* Detail rows */
          .detail-row {
            display: flex;
            justify-content: space-between;
            font-size: 0.72rem;
            padding: 3px 0;
            line-height: 1.5;
          }

          .detail-row .lbl {
            color: #666;
            text-transform: uppercase;
            font-size: 0.62rem;
            letter-spacing: 0.5px;
          }

          .detail-row .val {
            font-weight: 600;
            text-align: right;
            max-width: 55%;
            word-break: break-word;
          }

          /* Items section */
          .items-section {
            padding: 6px 0;
          }

          .items-header {
            font-size: 0.62rem;
            text-transform: uppercase;
            letter-spacing: 1px;
            color: #777;
            margin-bottom: 6px;
          }

          .item-line {
            font-size: 0.7rem;
            padding: 2px 0 2px 8px;
            position: relative;
            line-height: 1.6;
          }

          .item-line::before {
            content: '•';
            position: absolute;
            left: 0;
            color: #999;
          }

          /* Total */
          .total-section {
            text-align: center;
            padding: 10px 0 4px;
          }

          .total-label {
            font-size: 0.6rem;
            text-transform: uppercase;
            letter-spacing: 2px;
            color: #777;
            margin-bottom: 4px;
          }

          .total-amount {
            font-size: 1.6rem;
            font-weight: 700;
            letter-spacing: 2px;
          }

          .total-words {
            font-size: 0.55rem;
            color: #999;
            margin-top: 2px;
            letter-spacing: 0.5px;
          }

          /* Notes */
          .notes-section {
            font-size: 0.62rem;
            color: #666;
            padding: 4px 0;
            line-height: 1.5;
          }

          .notes-section strong {
            text-transform: uppercase;
            letter-spacing: 0.5px;
            font-size: 0.58rem;
          }

          /* Footer */
          .receipt-footer {
            text-align: center;
            padding-top: 8px;
          }

          .footer-msg {
            font-size: 0.65rem;
            font-weight: 600;
            letter-spacing: 1px;
            margin-bottom: 2px;
          }

          .footer-sub {
            font-size: 0.52rem;
            color: #999;
            letter-spacing: 0.5px;
          }

          /* Barcode */
          .barcode-area {
            text-align: center;
            padding: 12px 0 4px;
          }

          .barcode-area svg {
            display: inline-block;
          }

          .barcode-num {
            font-size: 0.52rem;
            letter-spacing: 2px;
            color: #555;
            margin-top: 4px;
          }

          /* Stars decoration */
          .stars {
            text-align: center;
            font-size: 0.5rem;
            letter-spacing: 6px;
            color: #bbb;
            padding: 4px 0;
          }

          /* Print overrides */
          @media print {
            html, body {
              background: none !important;
              padding: 0 !important;
            }
            .receipt-wrapper {
              box-shadow: none !important;
            }
            .torn-edge-top, .torn-edge-bottom {
              display: none !important;
            }
            .receipt {
              box-shadow: none !important;
              padding: 4px 16px 12px !important;
              width: 100% !important;
            }
          }
        </style>
      </head>
      <body>
        <div class="receipt-wrapper">
          <div class="torn-edge-top"></div>
          <div class="receipt">

            ${printHeaderHTML({ variant: 'receipt' })}

            <div class="sep-double"></div>

            <div class="or-number">
              <span class="or-label">OFFICIAL RECEIPT</span>
              ${item.receipt_number}
            </div>

            <div class="sep"></div>

            <div class="detail-row">
              <span class="lbl">Date</span>
              <span class="val">${dateStr}</span>
            </div>
            <div class="detail-row">
              <span class="lbl">Time</span>
              <span class="val">${timeStr}</span>
            </div>
            <div class="detail-row">
              <span class="lbl">Customer</span>
              <span class="val">${item.customer_name || 'Walk-in Customer'}</span>
            </div>
            ${item.order_id ? `
            <div class="detail-row">
              <span class="lbl">Order ID</span>
              <span class="val">#${item.order_id}</span>
            </div>` : ''}
            <div class="detail-row">
              <span class="lbl">Payment</span>
              <span class="val">${item.payment_method || 'Cash'}</span>
            </div>

            ${itemLines.length > 0 ? `
            <div class="sep"></div>
            <div class="items-section">
              <div class="items-header">Items Purchased</div>
              ${itemLines.map(il => `<div class="item-line">${il}</div>`).join('')}
            </div>` : ''}

            <div class="sep-double"></div>

            <div class="total-section">
              <div class="total-label">Total Amount</div>
              <div class="total-amount">₱${Number(item.amount).toLocaleString("en-PH", { minimumFractionDigits: 2 })}</div>
            </div>

            <div class="sep"></div>

            ${item.notes ? `
            <div class="notes-section">
              <strong>Notes:</strong> ${item.notes}
            </div>
            <div class="sep"></div>` : ''}

            <div class="receipt-footer">
              <div class="footer-msg">Thank you for your purchase!</div>
              <div class="footer-sub">This serves as your Official Receipt</div>
            </div>

            <div class="stars">★ ★ ★ ★ ★</div>

            <div class="barcode-area">
              <svg viewBox="0 0 ${barcodeWidth} 40" width="${Math.min(barcodeWidth, 200)}" height="36">
                ${barcodeBars}
              </svg>
              <div class="barcode-num">${item.receipt_number}</div>
            </div>

          </div>
          <div class="torn-edge-bottom"></div>
        </div>
      </body>
      </html>
    `);
    doc.close();

    // Wait a bit for the font to load, then print
    setTimeout(() => { 
      if (iframe.contentWindow) {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      }
      // Remove iframe after a delay so print dialog can finish
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 10000);
    }, 500);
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
        <div style={{ position: "fixed", top: 20, right: 20, zIndex: 10000, background: toast.type === "success" ? "var(--color-success-surface)" : "var(--color-danger-surface)", color: toast.type === "success" ? "var(--color-success)" : "var(--color-danger)", padding: "12px 20px", borderRadius: 12, fontWeight: 700, fontSize: "0.85rem", display: "flex", alignItems: "center", gap: 8, boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}>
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
        <div 
          className="rc-summary-card clickable-card"
          onClick={() => setFilterPM("all")}
          style={{ cursor: 'pointer', transition: 'transform 0.2s' }}
        >
          <span className="rc-summary-val" style={{ color: "var(--color-success)" }}>₱{totalAmount.toLocaleString()}</span>
          <span className="rc-summary-label"><TrendingUp size={13} /> Total Receipted</span>
        </div>
        <div 
          className="rc-summary-card clickable-card"
          onClick={() => setFilterPM("all")}
          style={{ cursor: 'pointer', transition: 'transform 0.2s' }}
        >
          <span className="rc-summary-val" style={{ color: "var(--color-purple)" }}>{data.length}</span>
          <span className="rc-summary-label"><Hash size={13} /> Total Receipts</span>
        </div>
        <div 
          className="rc-summary-card clickable-card"
          onClick={() => setFilterPM("GCash")}
          style={{ cursor: 'pointer', transition: 'transform 0.2s' }}
        >
          <span className="rc-summary-val" style={{ color: "var(--color-warning)" }}>{data.filter(d => (d.payment_method||"").toLowerCase() === "gcash").length}</span>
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
              <tr><td colSpan="7" style={{ textAlign: "center", padding: "40px", color: "var(--color-text-muted)" }}>No receipts found.</td></tr>
            ) : filtered.map(item => (
              <tr 
                key={item.id} 
                onClick={() => setViewing(item)} 
                style={{ cursor: "pointer", transition: "background-color 0.2s" }}
                className="clickable-row"
                title="Click anywhere to view receipt"
              >
                <td>
                  <span className="rc-receipt-num" style={{ color: "var(--color-info)", fontWeight: "600" }}>
                    {item.receipt_number}
                  </span>
                </td>
                <td style={{ fontWeight: 600 }}>{item.customer_name || "—"}</td>
                <td>{item.order_id ? `#${item.order_id}` : "—"}</td>
                <td style={{ fontWeight: 800, color: "var(--color-success)" }}>₱{Number(item.amount).toLocaleString()}</td>
                <td><span className={`rc-pay-badge ${payBadgeClass(item.payment_method)}`}>{item.payment_method || "—"}</span></td>
                <td>{new Date(item.issued_date).toLocaleDateString()}</td>
                <td onClick={(e) => e.stopPropagation()}>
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
            <p style={{ fontSize: "0.82rem", color: "var(--color-text-muted)", marginBottom: 16 }}>Record a payment receipt for an order</p>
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

      {/* --- Read-only View Modal --- */}
      {viewing && (
        <div className="rc-modal-overlay" onClick={e => e.target === e.currentTarget && setViewing(null)}>
          <div className="rc-modal" style={{ maxWidth: '500px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: "1px solid var(--color-border)", paddingBottom: '12px', marginBottom: '20px' }}>
              <h3 style={{ fontWeight: 800, margin: 0, color: "var(--color-text)" }}>Receipt Details</h3>
              <button onClick={() => setViewing(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: "var(--color-text-muted)" }}>
                <X size={20} />
              </button>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px', background: "var(--color-surface-muted)", borderRadius: '8px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)", textTransform: 'uppercase', letterSpacing: '1px' }}>OR Number</span>
                  <span style={{ fontWeight: 700, color: "var(--color-text)" }}>{viewing.receipt_number}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', textAlign: 'right' }}>
                  <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)", textTransform: 'uppercase', letterSpacing: '1px' }}>Amount</span>
                  <span style={{ fontWeight: 800, color: "var(--color-success)", fontSize: '1.1rem' }}>₱{Number(viewing.amount).toLocaleString()}</span>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)" }}>Customer</span>
                  <span style={{ fontWeight: 600, color: "var(--color-text)" }}>{viewing.customer_name || '—'}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)" }}>Order ID</span>
                  <span style={{ fontWeight: 600, color: "var(--color-text)" }}>{viewing.order_id ? `#${viewing.order_id}` : 'N/A'}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)" }}>Payment Method</span>
                  <span style={{ fontWeight: 600, color: "var(--color-text)" }}>{viewing.payment_method || '—'}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)" }}>Issued Date</span>
                  <span style={{ fontWeight: 600, color: "var(--color-text)" }}>{new Date(viewing.issued_date).toLocaleDateString()} {new Date(viewing.issued_date).toLocaleTimeString()}</span>
                </div>
              </div>

              {viewing.items_summary && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '8px', paddingTop: '16px', borderTop: "1px solid var(--color-border)" }}>
                  <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)", fontWeight: '600' }}>Items Summary</span>
                  <div style={{ fontSize: '0.85rem', color: "var(--color-text)", lineHeight: '1.6', background: "var(--color-surface-muted)", padding: '12px', borderRadius: '6px', whiteSpace: 'pre-wrap' }}>
                    {viewing.items_summary}
                  </div>
                </div>
              )}

              {viewing.notes && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '8px' }}>
                  <span style={{ fontSize: '0.75rem', color: "var(--color-text-muted)", fontWeight: '600' }}>Notes</span>
                  <div style={{ fontSize: '0.85rem', color: "var(--color-text-muted)", fontStyle: 'italic' }}>
                    {viewing.notes}
                  </div>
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
              <button 
                onClick={() => { setViewing(null); printReceipt(viewing); }} 
                style={{ padding: '8px 16px', borderRadius: '6px', border: 'none', background: '#3b82f6', color: 'white', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Printer size={16} /> Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
