"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import {
  FileDown, X, FileText, FileSpreadsheet, File,
  TrendingUp, Package, Users, ShoppingCart, CheckCircle2,
  Calendar, ChevronDown, Wallet, HandCoins, Eye, Printer
} from "lucide-react";
import { printHeaderCSS, printHeaderHTML } from "@/lib/printHeader";
import "../dashboard.styles.css";
import "./reports.styles.css";

// ── No JSX at module level — icons rendered inline in component ────────────
const REPORT_TYPES = [
  { value: "sales", label: "Sales Report", iconName: "trending" },
  { value: "inventory", label: "Inventory Report", iconName: "package" },
  { value: "customers", label: "Customer Report", iconName: "users" },
  { value: "orders", label: "Orders Report", iconName: "cart" },
  { value: "credits", label: "Credits Report", iconName: "credits" },
];

const DATE_RANGES = [
  { value: "today", label: "Today" },
  { value: "this_week", label: "This Week" },
  { value: "this_month", label: "This Month" },
  { value: "this_year", label: "This Year" },
  { value: "all_time", label: "All Time" },
];

const EXPORT_FORMATS = [
  { value: "csv", label: "CSV (Comma Separated)", iconName: "filetext" },
  { value: "excel", label: "Excel (.xlsx)", iconName: "filexlsx" },
  { value: "pdf", label: "PDF Document", iconName: "filepdf" },
];

function ReportIcon({ name, size = 15 }) {
  if (name === "trending") return <TrendingUp size={size} />;
  if (name === "package") return <Package size={size} />;
  if (name === "users") return <Users size={size} />;
  if (name === "cart") return <ShoppingCart size={size} />;
  if (name === "credits") return <HandCoins size={size} />;
  if (name === "filetext") return <FileText size={size} />;
  if (name === "filexlsx") return <FileSpreadsheet size={size} />;
  if (name === "filepdf") return <File size={size} />;
  return null;
}

export default function ReportsPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [reportType, setReportType] = useState("sales");
  const [dateRange, setDateRange] = useState("this_month");
  const [exportFormat, setExportFormat] = useState("csv");
  const [exporting, setExporting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [previewData, setPreviewData] = useState([]);
  const [previewHeaders, setPreviewHeaders] = useState([]);
  const [stats, setStats] = useState({
    totalRevenue: 0, totalOrders: 0, totalProducts: 0, totalCustomers: 0,
  });

  useEffect(() => { fetchStats(); }, []);

  async function fetchStats() {
    try {
      const [{ data: orders }, { data: products }, { count: customers }] = await Promise.all([
        supabase.from("orders").select("total_amount"),
        supabase.from("products").select("product_name"),
        supabase.from("users").select("*", { count: "exact", head: true }),
      ]);
      setStats({
        totalRevenue: orders?.reduce((s, o) => s + Number(o.total_amount || 0), 0) || 0,
        totalOrders: orders?.length || 0,
        totalProducts: products?.length || 0,
        totalCustomers: customers || 0,
      });
    } catch (e) { console.error(e); }
  }

  const getDateFilter = () => {
    const now = new Date();
    switch (dateRange) {
      case "today":
        return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      case "this_week": {
        const d = new Date(now);
        d.setDate(d.getDate() - d.getDay());
        return d.toISOString();
      }
      case "this_month":
        return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      case "this_year":
        return new Date(now.getFullYear(), 0, 1).toISOString();
      default: return null;
    }
  };

  const downloadCSV = (rows, filename) => {
    if (!rows?.length) return alert("No data found for this range.");
    const headers = Object.keys(rows[0]).join(",");
    const body = rows.map(r =>
      Object.values(r).map(v =>
        typeof v === "string" ? `"${v.replace(/"/g, '""')}"` : (v ?? "")
      ).join(",")
    ).join("\n");
    const blob = new Blob([headers + "\n" + body], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename + ".csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPDF = async (rows, filename, reportTitle) => {
    if (!rows?.length) return alert("No data found for this range.");

    try {
      const jsPDF = (await import("jspdf")).default;
      const autoTable = (await import("jspdf-autotable")).default;

      const doc = new jsPDF();

      // Load BISU Logo
      const img = new Image();
      img.src = '/logo.png';
      await new Promise(resolve => {
        img.onload = resolve;
        img.onerror = resolve; // Continue even if logo fails
      });

      if (img.complete && img.naturalWidth > 0) {
        doc.addImage(img, 'PNG', 14, 8, 22, 22); // x, y, width, height
      }

      // Official BISU Letterhead
      doc.setFont("times", "italic");
      doc.setFontSize(8);
      doc.setTextColor(60, 60, 60);
      doc.text("Republic of the Philippines", 105, 12, { align: "center" });

      doc.setFont("times", "bold");
      doc.setFontSize(14);
      doc.setTextColor(26, 58, 107);
      doc.text("BOHOL ISLAND STATE UNIVERSITY", 105, 18, { align: "center" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(80, 80, 80);
      doc.text("Cogtong, Candijay, Bohol, 6312 Philippines", 105, 23, { align: "center" });
      doc.text("Office of the Campus Director", 105, 27, { align: "center" });

      doc.setFont("times", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(26, 58, 107);
      doc.text("Balance | Integrity | Stewardship | Uprightness", 105, 31, { align: "center" });

      // Dividing Line
      doc.setDrawColor(26, 58, 107);
      doc.setLineWidth(0.8);
      doc.line(14, 35, 196, 35);

      // Report Title
      doc.setFont("helvetica", "bold");
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(12);
      doc.text(reportTitle, 14, 43);

      // Prepare table data
      const headers = Object.keys(rows[0]).map(k => k.replace(/_/g, ' ').toUpperCase());
      const body = rows.map(r => Object.values(r).map(v => {
        if (v instanceof Date) return v.toLocaleDateString();
        return v?.toString() || "";
      }));

      // Calculate total for amount columns
      const amountColIndices = Object.keys(rows[0]).reduce((arr, key, i) => {
        if (key.toLowerCase().includes('amount') || key.toLowerCase().includes('total') || key.toLowerCase().includes('price')) arr.push(i);
        return arr;
      }, []);

      // Build total footer row
      let footerRow = null;
      if (amountColIndices.length > 0) {
        footerRow = Object.keys(rows[0]).map((key, i) => {
          if (amountColIndices.includes(i)) {
            const sum = rows.reduce((s, r) => s + Number(Object.values(r)[i] || 0), 0);
            return `PHP ${sum.toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
          }
          return i === 0 ? 'TOTAL' : '';
        });
      }

      const tableBody = footerRow ? [...body, footerRow] : body;

      autoTable(doc, {
        startY: 47,
        head: [headers],
        body: tableBody,
        theme: 'grid',
        headStyles: { fillColor: [26, 58, 107] },
        styles: { fontSize: 8 },
        didParseCell: function (data) {
          // Style the total row
          if (footerRow && data.section === 'body' && data.row.index === body.length) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.fillColor = [235, 245, 255];
          }
        }
      });

      doc.save(filename + ".pdf");
    } catch (e) {
      console.error("PDF generation failed:", e);
      alert("Failed to generate PDF. Please ensure dependencies are installed.");
    }
  };

  const fetchReportData = async () => {
    const since = getDateFilter();
    const typeMeta = REPORT_TYPES.find(r => r.value === reportType);
    const rangeMeta = DATE_RANGES.find(r => r.value === dateRange);
    const filename = `${typeMeta.label.replace(/ /g, "_")}_${rangeMeta.label.replace(/ /g, "_")}`;
    const reportTitle = `${typeMeta.label} - ${rangeMeta.label}`;
    const STATUS_MAP = { 1: "pending", 2: "processing", 3: "cancelled", 4: "ready", 5: "paid", 6: "accepted", 12: "checking", 13: "confirmed", 14: "paid", 15: "paid" };
    let query;
    if (reportType === "sales") {
      query = supabase.from("orders").select("order_id,user_id,total_amount,created_at,status_type_id").eq('is_deleted', false);
      if (since) query = query.gte("created_at", since);
    } else if (reportType === "inventory") {
      query = supabase.from("products").select("product_id,product_name,stock_quantity,price,product_category(category_name)").eq("is_deleted", false).order("product_name", { ascending: true });
    } else if (reportType === "customers") {
      query = supabase.from("users").select(`
        id:user_id,
        fname, mname, lname, ext,
        email,
        created_at,
        user_roles(role_name)
      `);
      if (since) query = query.gte("created_at", since);
    } else if (reportType === "credits") {
      query = supabase.from("credits").select("credit_date,product_name,quantity,unit,unit_price,total_amount,amount_paid,is_paid,user_id,users(fname,lname)");
      if (since) query = query.gte("credit_date", since);
    } else {
      query = supabase.from("orders").select("order_id,user_id,total_amount,status_type_id,created_at").eq('is_deleted', false);
      if (since) query = query.gte("created_at", since);
    }

    const { data, error } = await query;
    if (error) throw error;

    let finalData = data || [];
    if (reportType === "customers") {
      finalData = data.map(u => ({
        id: u.id,
        fullname: [u.fname, u.mname, u.lname, u.ext].filter(Boolean).join(" "),
        email: u.email || "-",
        created_at: new Date(u.created_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
        role: u.user_roles?.role_name || "Customer"
      }));
    } else if (reportType === "inventory") {
      finalData = data.map(p => {
        let cat = p.product_category?.category_name || "Uncategorized";
        if (cat === "Fresh Fish") cat = "Fish Product";
        const stock = p.stock_quantity ?? 0;
        let status = "In Stock";
        if (stock <= 0) status = "Out of Stock";
        else if (stock < 10) status = "Low Stock";

        return {
          product_id: p.product_id,
          product_name: p.product_name,
          category: cat,
          stock_quantity: stock,
          unit_price: Number(p.price || 0).toFixed(2),
          status: status
        };
      });
    } else if (reportType === "credits") {
      finalData = data.map(c => {
        const custName = c.users ? [c.users.fname, c.users.lname].filter(Boolean).join(" ") : "Customer";
        return {
          date: c.credit_date ? new Date(c.credit_date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "-",
          customer: custName,
          product: c.product_name || "-",
          quantity: `${c.quantity || 1} ${c.unit || ''}`.trim(),
          unit_price: Number(c.unit_price || 0).toFixed(2),
          total_amount: Number(c.total_amount || 0).toFixed(2),
          amount_paid: Number(c.amount_paid || 0).toFixed(2),
          balance: (Number(c.total_amount || 0) - Number(c.amount_paid || 0)).toFixed(2),
          status: c.is_paid ? "Paid" : "Unpaid"
        };
      });
    } else if (reportType === "orders" || reportType === "sales") {
      // Fetch product names for each order
      const orderIds = data.map(o => o.order_id);
      let orderItemsMap = {};
      if (orderIds.length > 0) {
        const { data: details } = await supabase
          .from('orders_details')
          .select('order_id, quantity, products(product_name)')
          .in('order_id', orderIds);
        if (details) {
          details.forEach(d => {
            const name = d.products?.product_name;
            if (!name) return;
            if (!orderItemsMap[d.order_id]) orderItemsMap[d.order_id] = [];
            orderItemsMap[d.order_id].push(`${name} (x${d.quantity || 1})`);
          });
        }
      }

      // Fetch customer names
      const userIds = [...new Set(data.map(o => o.user_id).filter(Boolean))];
      let usersMap = {};
      if (userIds.length > 0) {
        const { data: usersData } = await supabase
          .from('users').select('user_id, fname, lname').in('user_id', userIds);
        if (usersData) usersMap = Object.fromEntries(usersData.map(u => [u.user_id, [u.fname, u.lname].filter(Boolean).join(" ")]));
      }

      finalData = data.map(o => ({
        order_id: o.order_id,
        customer: usersMap[o.user_id] || "Guest",
        items: orderItemsMap[o.order_id]?.join(", ") || "-",
        total_amount: Number(o.total_amount || 0).toFixed(2),
        date: new Date(o.created_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
        status: STATUS_MAP[o.status_type_id] || "pending"
      }));
    }

    return { finalData, filename, reportTitle };
  };

  const handlePreview = async () => {
    setPreviewing(true);
    try {
      const { finalData } = await fetchReportData();
      if (!finalData || finalData.length === 0) {
        alert("No data found for this range.");
        setPreviewing(false);
        return;
      }
      setPreviewHeaders(Object.keys(finalData[0]));
      setPreviewData(finalData);
      setPreviewOpen(true);
    } catch (e) {
      alert("Preview failed: " + e.message);
    } finally {
      setPreviewing(false);
    }
  };

  const handlePrintReport = () => {
    if (!previewData || previewData.length === 0) return;
    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) {
      alert("Please allow popups to print the report.");
      return;
    }
    
    const typeMeta = REPORT_TYPES.find(r => r.value === reportType);
    const rangeMeta = DATE_RANGES.find(r => r.value === dateRange);
    const reportTitle = `${typeMeta?.label || 'Report'} - ${rangeMeta?.label || ''}`;

    const headersHtml = previewHeaders.map(h => 
      `<th style="background: #f1f5f9; padding: 10px 8px; border: 1px solid #cbd5e1; text-align: left; font-size: 11px; text-transform: uppercase;">${h.replace(/_/g, ' ')}</th>`
    ).join('');

    const rowsHtml = previewData.map(row => 
      `<tr>${previewHeaders.map(h => 
        `<td style="padding: 8px; border: 1px solid #e2e8f0; font-size: 11px;">${row[h] !== null && row[h] !== undefined ? row[h].toString() : '-'}</td>`
      ).join('')}</tr>`
    ).join('');

    const origin = typeof window !== 'undefined' && window.location.origin ? window.location.origin : '';
    const html = `<!DOCTYPE html>
      <html>
      <head>
        <title>${reportTitle}</title>
        ${origin ? `<base href="${origin}/">` : ''}
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 30px; color: #111; }
          ${printHeaderCSS}
          .rpt-title { text-align: center; margin-bottom: 20px; }
          .rpt-title h2 { margin: 0 0 4px 0; font-size: 18px; color: #1a3a6b; font-family: 'Times New Roman', Times, serif; }
          .rpt-title p { margin: 0; font-size: 12px; color: #64748b; }
          table { width: 100%; border-collapse: collapse; margin-top: 15px; margin-bottom: 30px; }
          .sig-block { margin-top: 40px; display: flex; justify-content: space-between; page-break-inside: avoid; }
          .sig-line { width: 180px; border-top: 1px solid #111; padding-top: 4px; text-align: center; font-size: 12px; font-weight: 600; }
          @media print {
            .no-print { display: none !important; }
            body { padding: 10px 0; }
          }
        </style>
      </head>
      <body>
        <div class="no-print" style="margin-bottom: 20px; text-align: right;">
          <button onclick="window.print()" style="padding: 8px 16px; background: #2563eb; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 14px; font-weight: bold;">Print Report</button>
        </div>
        ${printHeaderHTML()}
        <div class="rpt-title">
          <h2>${reportTitle}</h2>
          <p>Generated on ${new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
        </div>
        <table>
          <thead><tr>${headersHtml}</tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <div class="sig-block">
          <div><div class="sig-line"></div>Prepared by</div>
          <div><div class="sig-line"></div>Verified by</div>
          <div><div class="sig-line"></div>Approved by</div>
        </div>
      </body>
      </html>`;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleExport = async (isFromPreview = false) => {
    setExporting(true);
    try {
      let finalData, filename, reportTitle;
      
      if (isFromPreview && previewData.length > 0) {
        finalData = previewData;
        const typeMeta = REPORT_TYPES.find(r => r.value === reportType);
        const rangeMeta = DATE_RANGES.find(r => r.value === dateRange);
        filename = `${typeMeta.label.replace(/ /g, "_")}_${rangeMeta.label.replace(/ /g, "_")}`;
        reportTitle = `${typeMeta.label} - ${rangeMeta.label}`;
      } else {
        const result = await fetchReportData();
        finalData = result.finalData;
        filename = result.filename;
        reportTitle = result.reportTitle;
      }

      if (exportFormat === "pdf") {
        await downloadPDF(finalData, filename, reportTitle);
      } else {
        // Fallback for CSV and Excel for now
        downloadCSV(finalData, filename);
      }

      setSuccess(true);
      setTimeout(() => { 
        setSuccess(false); 
        setModalOpen(false); 
        if(isFromPreview) setPreviewOpen(false);
      }, 2000);
    } catch (e) {
      alert("Export failed: " + e.message);
    } finally {
      setExporting(false);
    }
  };

  const selectedType = REPORT_TYPES.find(r => r.value === reportType);
  const selectedRange = DATE_RANGES.find(r => r.value === dateRange);
  const selectedFormat = EXPORT_FORMATS.find(r => r.value === exportFormat);
  const summaryText = `${selectedType?.label} for ${selectedRange?.label.toLowerCase()} in ${selectedFormat?.label} format`;

  return (
    <div className="reports-container" onClick={() => setOpenDropdown(null)}>

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="reports-header">
        <div>
          <h2 className="reports-title">Reports & Analytics</h2>
          <p className="reports-subtitle">Download reports by type, date range, and format</p>
        </div>
        <button className="btn-primary rpt-export-btn" onClick={() => setModalOpen(true)}>
          <FileDown size={16} /> Export Report
        </button>
      </div>

      {/* ── Stats Row ───────────────────────────────────────────────────── */}
      <div className="reports-stat-row">
        {[
          { label: "Total Revenue", val: `₱${stats.totalRevenue.toLocaleString()}`, color: "#16a34a" },
          { label: "Total Orders", val: stats.totalOrders, color: "#2563eb" },
          { label: "Products Listed", val: stats.totalProducts, color: "#ea580c" },
          { label: "Customers", val: stats.totalCustomers, color: "#9333ea" },
        ].map((s, i) => (
          <div key={i} className="reports-stat-card">
            <span className="reports-stat-val" style={{ color: s.color }}>{s.val}</span>
            <span className="reports-stat-label">{s.label}</span>
          </div>
        ))}
      </div>

      {/* ── Quick Export Cards ───────────────────────────────────────────── */}
      <div className="rpt-quick-grid">
        {REPORT_TYPES.map(r => (
          <div key={r.value} className="rpt-quick-card"
            onClick={() => { setReportType(r.value); setModalOpen(true); }}>
            <div className="rpt-quick-icon">
              <ReportIcon name={r.iconName} size={15} />
            </div>
            <div className="rpt-quick-text">
              <p className="rpt-quick-title">{r.label}</p>
              <p className="rpt-quick-sub">Click to export</p>
            </div>
            <FileDown size={14} className="rpt-quick-arrow" />
          </div>
        ))}
      </div>

      {/* ── Export Modal ─────────────────────────────────────────────────── */}
      {modalOpen && (
        <div className="rpt-modal-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}>
          <div className="rpt-modal" onClick={e => e.stopPropagation()}>

            {/* Header */}
            <div className="rpt-modal-header">
              <div className="rpt-modal-title">
                <div className="rpt-title-icon"><FileDown size={18} /></div>
                <div>
                  <h3>Export Report</h3>
                  <p>Generate and download reports in your preferred format</p>
                </div>
              </div>
              <button className="rpt-close-btn" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="rpt-modal-body">

              {/* Report Type */}
              <div className="rpt-field">
                <label className="rpt-label">Report Type</label>
                <div className="rpt-select-wrapper"
                  onClick={e => { e.stopPropagation(); setOpenDropdown(openDropdown === "type" ? null : "type"); }}>
                  <div className="rpt-select-trigger">
                    <span className="rpt-select-icon">
                      <ReportIcon name={selectedType?.iconName} size={15} />
                    </span>
                    <span>{selectedType?.label}</span>
                    <ChevronDown size={16} className={`rpt-chevron ${openDropdown === "type" ? "open" : ""}`} />
                  </div>
                  {openDropdown === "type" && (
                    <div className="rpt-dropdown">
                      {REPORT_TYPES.map(r => (
                        <div key={r.value}
                          className={`rpt-option ${r.value === reportType ? "selected" : ""}`}
                          onClick={() => { setReportType(r.value); setOpenDropdown(null); }}>
                          <span className="rpt-option-icon"><ReportIcon name={r.iconName} size={14} /></span>
                          <span>{r.label}</span>
                          {r.value === reportType && <CheckCircle2 size={14} className="rpt-check" />}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Date Range */}
              <div className="rpt-field">
                <label className="rpt-label">Date Range</label>
                <div className="rpt-select-wrapper"
                  onClick={e => { e.stopPropagation(); setOpenDropdown(openDropdown === "range" ? null : "range"); }}>
                  <div className="rpt-select-trigger">
                    <span className="rpt-select-icon"><Calendar size={15} /></span>
                    <span>{selectedRange?.label}</span>
                    <ChevronDown size={16} className={`rpt-chevron ${openDropdown === "range" ? "open" : ""}`} />
                  </div>
                  {openDropdown === "range" && (
                    <div className="rpt-dropdown">
                      {DATE_RANGES.map(r => (
                        <div key={r.value}
                          className={`rpt-option ${r.value === dateRange ? "selected" : ""}`}
                          onClick={() => { setDateRange(r.value); setOpenDropdown(null); }}>
                          <span>{r.label}</span>
                          {r.value === dateRange && <CheckCircle2 size={14} className="rpt-check" />}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Export Format */}
              <div className="rpt-field">
                <label className="rpt-label">Export Format</label>
                <div className="rpt-select-wrapper"
                  onClick={e => { e.stopPropagation(); setOpenDropdown(openDropdown === "format" ? null : "format"); }}>
                  <div className="rpt-select-trigger">
                    <span className="rpt-select-icon">
                      <ReportIcon name={selectedFormat?.iconName} size={14} />
                    </span>
                    <span>{selectedFormat?.label}</span>
                    <ChevronDown size={16} className={`rpt-chevron ${openDropdown === "format" ? "open" : ""}`} />
                  </div>
                  {openDropdown === "format" && (
                    <div className="rpt-dropdown">
                      {EXPORT_FORMATS.map(r => (
                        <div key={r.value}
                          className={`rpt-option ${r.value === exportFormat ? "selected" : ""}`}
                          onClick={() => { setExportFormat(r.value); setOpenDropdown(null); }}>
                          <span className="rpt-option-icon"><ReportIcon name={r.iconName} size={14} /></span>
                          <span>{r.label}</span>
                          {r.value === exportFormat && <CheckCircle2 size={14} className="rpt-check" />}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Summary */}
              <div className="rpt-summary">
                <span className="rpt-summary-bold">Selected:</span>
                <span className="rpt-summary-text">{summaryText}</span>
              </div>
            </div>

            {/* Footer */}
            <div className="rpt-modal-footer">
              <button className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button className="btn-secondary rpt-preview-btn"
                  onClick={handlePreview} disabled={previewing || exporting || success}>
                    {previewing ? <><span className="rpt-spinner" /> Loading...</> :
                      <><Eye size={16} /> Preview</>}
                </button>
                <button className="btn-primary rpt-export-submit"
                  onClick={() => handleExport(false)} disabled={exporting || success || previewing}>
                  {success ? <><CheckCircle2 size={16} /> Exported!</> :
                    exporting ? <><span className="rpt-spinner" /> Exporting...</> :
                      <><FileDown size={16} /> Export Report</>}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ── Preview Modal ─────────────────────────────────────────────────── */}
      {previewOpen && (
        <div className="rpt-modal-overlay rpt-preview-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) setPreviewOpen(false); }}>
          <div className="rpt-modal rpt-preview-modal" onClick={e => e.stopPropagation()}>
            <div className="rpt-modal-header">
              <div className="rpt-modal-title">
                <div className="rpt-title-icon"><Eye size={18} /></div>
                <div>
                  <h3>Report Preview</h3>
                  <p>{summaryText}</p>
                </div>
              </div>
              <button className="rpt-close-btn" onClick={() => setPreviewOpen(false)}>
                <X size={18} />
              </button>
            </div>
            
            <div className="rpt-modal-body rpt-preview-body">
              <style dangerouslySetInnerHTML={{ __html: printHeaderCSS }} />
              <div className="rpt-preview-letterhead" dangerouslySetInnerHTML={{ __html: printHeaderHTML() }} />
              <div className="rpt-table-container">
                <table className="rpt-preview-table">
                  <thead>
                    <tr>
                      {previewHeaders.map((header) => (
                        <th key={header}>{header.replace(/_/g, ' ').toUpperCase()}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewData.map((row, i) => (
                      <tr key={i}>
                        {previewHeaders.map((header) => {
                          const val = row[header];
                          return <td key={header}>{val !== null && val !== undefined ? val.toString() : "-"}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            
            <div className="rpt-modal-footer">
              <button className="btn-secondary" onClick={() => setPreviewOpen(false)}>Close Preview</button>
              <button className="btn-secondary rpt-print-report-btn"
                onClick={handlePrintReport} style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <Printer size={16} /> Print Report
              </button>
              <button className="btn-primary rpt-export-submit"
                onClick={() => handleExport(true)} disabled={exporting || success}>
                {success ? <><CheckCircle2 size={16} /> Exported!</> :
                  exporting ? <><span className="rpt-spinner" /> Exporting...</> :
                    <><FileDown size={16} /> Export Selected ({selectedFormat?.label})</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}