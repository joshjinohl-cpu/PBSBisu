"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  Store, Lock, Bell, Download, Shield,
  Save, Eye, EyeOff, CheckCircle, AlertCircle,
  Database, FileText, RefreshCw, Mail,
  Phone, MapPin, Globe, User, Palette,
  X, Loader2, ChevronRight
} from "lucide-react";
import "./settings.styles.css";

// ─────────────────────────────────────────────────────────────────────────────
// Toast
// ─────────────────────────────────────────────────────────────────────────────
function Toast({ toast, onClose }) {
  if (!toast) return null;
  return (
    <div className={`ss-toast ss-toast-${toast.type}`}>
      {toast.type === "success" ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
      <span>{toast.message}</span>
      <button className="ss-toast-close" onClick={onClose}><X size={13} /></button>
    </div>
  );
}

function useToast() {
  const [toast, setToast] = useState(null);
  const show = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };
  return { toast, show, hide: () => setToast(null) };
}

// ─────────────────────────────────────────────────────────────────────────────
// Section wrapper
// ─────────────────────────────────────────────────────────────────────────────
function Section({ icon, title, description, children }) {
  return (
    <div className="ss-section">
      <div className="ss-section-header">
        <div className="ss-section-icon">{icon}</div>
        <div>
          <h3 className="ss-section-title">{title}</h3>
          <p className="ss-section-desc">{description}</p>
        </div>
      </div>
      <div className="ss-section-body">{children}</div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Toggle switch
// ─────────────────────────────────────────────────────────────────────────────
function Toggle({ checked, onChange, label, sublabel }) {
  return (
    <div className="ss-toggle-row">
      <div className="ss-toggle-labels">
        <span className="ss-toggle-label">{label}</span>
        {sublabel && <span className="ss-toggle-sublabel">{sublabel}</span>}
      </div>
      <button
        className={`ss-toggle ${checked ? "ss-toggle-on" : "ss-toggle-off"}`}
        onClick={() => onChange(!checked)}
        type="button"
        aria-pressed={checked}
      >
        <span className="ss-toggle-thumb" />
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Apply appearance to the whole page (CSS variables on :root)
// ─────────────────────────────────────────────────────────────────────────────
function applyAppearance(app) {
  const root = document.documentElement;

  // Accent color — updates CSS variable used everywhere
  root.style.setProperty("--accent", app.accent_color);
  root.style.setProperty("--accent-hover", app.accent_color + "cc");

  // Dark mode — adds/removes class on <html>
  if (app.theme === "dark") {
    root.classList.add("dashboard-dark");
  } else {
    root.classList.remove("dashboard-dark");
  }

  // Compact mode — adds/removes class on <html>
  if (app.compact_mode) {
    root.classList.add("dashboard-compact");
  } else {
    root.classList.remove("dashboard-compact");
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────
export default function SystemSettings() {
  const { toast, show, hide } = useToast();
  const [activeSection, setActiveSection] = useState("store");
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  // ── Store Info ─────────────────────────────────────────────────────────────
  const [store, setStore] = useState({
    store_name: "PBS BISU Candijay",
    tagline: "Production and Business Services",
    email: "pbs@bisu.edu.ph",
    phone: "+63 912 345 6789",
    address: "BISU Candijay Campus, Bohol",
    website: "https://bisu.edu.ph",
  });

  // ── Password ───────────────────────────────────────────────────────────────
  const [passwords, setPasswords] = useState({ current: "", newPass: "", confirm: "" });
  const [showPw, setShowPw] = useState({ current: false, newPass: false, confirm: false });
  const [pwStrength, setPwStrength] = useState(0);

  // ── Notifications ──────────────────────────────────────────────────────────
  const [notifs, setNotifs] = useState({
    new_order: true,
    low_stock: true,
    new_customer: false,
    daily_report: true,
    system_alerts: true,
    email_notifs: false,
  });

  // ── Appearance ────────────────────────────────────────────────────────────
  const [appearance, setAppearance] = useState({
    theme: "light",
    accent_color: "#2563eb",
    compact_mode: false,
  });

  // ── Load settings on mount ─────────────────────────────────────────────────
  useEffect(() => {
    loadSettings();
  }, []);

  // Apply appearance whenever it changes (live preview)
  useEffect(() => {
    applyAppearance(appearance);
  }, [appearance]);

  async function loadSettings() {
    try {
      const { data, error } = await supabase
        .from("settings")
        .select("*")
        .eq("id", 1)
        .single();

      if (error || !data) return;

      if (data.store_info)    setStore(prev => ({ ...prev, ...data.store_info }));
      if (data.notifications) setNotifs(prev => ({ ...prev, ...data.notifications }));
      if (data.appearance) {
        const loaded = { ...appearance, ...data.appearance };
        setAppearance(loaded);
        applyAppearance(loaded); // apply immediately on load
      }
    } catch (err) {
      console.warn("Settings load error:", err.message);
    }
  }

  async function saveSettings(section, payload) {
    setSaving(true);
    try {
      const { error } = await supabase
        .from("settings")
        .upsert({ id: 1, [section]: payload, updated_at: new Date().toISOString() });

      if (error) throw error;

      // If saving appearance, apply it immediately
      if (section === "appearance") applyAppearance(payload);

      show(`${sectionLabel(section)} saved!`, "success");
    } catch (err) {
      show("Error saving: " + err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  function sectionLabel(key) {
    const map = {
      store_info: "Store Info",
      notifications: "Notifications",
      appearance: "Appearance",
    };
    return map[key] || "Settings";
  }

  // ── Password strength ──────────────────────────────────────────────────────
  function checkStrength(val) {
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val)) score++;
    if (/[0-9]/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;
    setPwStrength(score);
  }

  // ── Change password — works with BOTH Supabase Auth and custom users table
  async function handleChangePassword(e) {
    e.preventDefault();

    if (!passwords.current) {
      show("Please enter your current password.", "error"); return;
    }
    if (passwords.newPass !== passwords.confirm) {
      show("New passwords do not match.", "error"); return;
    }
    if (passwords.newPass.length < 8) {
      show("Password must be at least 8 characters.", "error"); return;
    }

    setSaving(true);
    try {
      // Try Supabase Auth first
      const { data: sessionData } = await supabase.auth.getSession();

      if (sessionData?.session) {
        // ── Supabase Auth user ─────────────────────────────────────────────
        // Re-authenticate with current password first
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: sessionData.session.user.email,
          password: passwords.current,
        });

        if (signInError) {
          show("Current password is incorrect.", "error");
          setSaving(false);
          return;
        }

        const { error } = await supabase.auth.updateUser({ password: passwords.newPass });
        if (error) throw error;

      } else {
        // ── Custom users table (JWT stored in localStorage) ────────────────
        const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
        const userEmail = storedUser?.email;

        if (!userEmail) {
          show("Could not find user info. Please log in again.", "error");
          setSaving(false);
          return;
        }

        // Verify current password against users table
        const { data: userRow, error: fetchErr } = await supabase
          .from("users")
          .select("user_id, password")
          .eq("email", userEmail)
          .single();

        if (fetchErr || !userRow) {
          show("User not found.", "error");
          setSaving(false);
          return;
        }

        // Plain text password check (if you hash passwords, update this logic)
        if (userRow.password !== passwords.current) {
          show("Current password is incorrect.", "error");
          setSaving(false);
          return;
        }

        // Update password in users table
        const { error: updateErr } = await supabase
          .from("users")
          .update({ password: passwords.newPass })
          .eq("user_id", userRow.user_id);

        if (updateErr) throw updateErr;
      }

      setPasswords({ current: "", newPass: "", confirm: "" });
      setPwStrength(0);
      show("Password updated successfully!", "success");

    } catch (err) {
      show("Password error: " + err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  // ── Export JSON ────────────────────────────────────────────────────────────
  async function handleExport(table) {
    setExporting(true);
    try {
      const { data, error } = await supabase.from(table).select("*");
      if (error) throw error;
      if (!data?.length) { show(`No ${table} data to export.`, "error"); return; }

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pbs_${table}_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      show(`${table} exported as JSON!`, "success");
    } catch (err) {
      show("Export error: " + err.message, "error");
    } finally {
      setExporting(false);
    }
  }

  // ── Export CSV ─────────────────────────────────────────────────────────────
  async function handleExportCSV(table) {
    setExporting(true);
    try {
      const { data, error } = await supabase.from(table).select("*");
      if (error) throw error;
      if (!data?.length) { show(`No ${table} data to export.`, "error"); return; }

      const headers = Object.keys(data[0]).join(",");
      const rows = data.map(row =>
        Object.values(row).map(v =>
          typeof v === "string" ? `"${v.replace(/"/g, '""')}"` : (v ?? "")
        ).join(",")
      );
      const csv = [headers, ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pbs_${table}_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      show(`${table} exported as CSV!`, "success");
    } catch (err) {
      show("Export error: " + err.message, "error");
    } finally {
      setExporting(false);
    }
  }

  // ── Nav items ──────────────────────────────────────────────────────────────
  const navItems = [
    { key: "store",      icon: <Store size={17} />,    label: "Store Info" },
    { key: "password",   icon: <Lock size={17} />,     label: "Change Password" },
    { key: "notifs",     icon: <Bell size={17} />,     label: "Notifications" },
    { key: "appearance", icon: <Palette size={17} />,  label: "Appearance" },
    { key: "backup",     icon: <Download size={17} />, label: "Backup & Export" },
    { key: "system",     icon: <Shield size={17} />,   label: "System Info" },
  ];

  const strengthLabels = ["", "Weak", "Fair", "Good", "Strong"];
  const strengthColors = ["", "#ef4444", "#f59e0b", "#3b82f6", "#10b981"];

  return (
    <div className="ss-container">
      <Toast toast={toast} onClose={hide} />

      {/* ── Sidebar ─────────────────────────────────────────────────────── */}
      <aside className="ss-sidebar">
        <p className="ss-sidebar-heading">SETTINGS</p>
        {navItems.map(item => (
          <button
            key={item.key}
            className={`ss-nav-item ${activeSection === item.key ? "ss-nav-active" : ""}`}
            onClick={() => setActiveSection(item.key)}
          >
            <span className="ss-nav-icon">{item.icon}</span>
            <span>{item.label}</span>
            <ChevronRight size={14} className="ss-nav-arrow" />
          </button>
        ))}
      </aside>

      {/* ── Main Panel ──────────────────────────────────────────────────── */}
      <div className="ss-main">

        {/* STORE INFO */}
        {activeSection === "store" && (
          <Section icon={<Store size={20} />} title="Store Information" description="Basic details about your PBS branch shown on receipts and public pages.">
            <div className="ss-form-grid">
              {[
                { key: "store_name", label: "Store Name",    icon: <Store size={15} />,    placeholder: "Store name" },
                { key: "tagline",    label: "Tagline",        icon: <FileText size={15} />, placeholder: "Short description" },
                { key: "email",      label: "Email Address",  icon: <Mail size={15} />,     placeholder: "store@email.com", type: "email" },
                { key: "phone",      label: "Phone Number",   icon: <Phone size={15} />,    placeholder: "+63 9XX XXX XXXX" },
              ].map(({ key, label, icon, placeholder, type }) => (
                <div className="ss-field" key={key}>
                  <label>{label}</label>
                  <div className="ss-input-icon">
                    {icon}
                    <input
                      type={type || "text"}
                      value={store[key]}
                      onChange={e => setStore({ ...store, [key]: e.target.value })}
                      placeholder={placeholder}
                    />
                  </div>
                </div>
              ))}
              <div className="ss-field ss-field-full">
                <label>Address</label>
                <div className="ss-input-icon"><MapPin size={15} />
                  <input value={store.address} onChange={e => setStore({ ...store, address: e.target.value })} placeholder="Full address" />
                </div>
              </div>
              <div className="ss-field ss-field-full">
                <label>Website</label>
                <div className="ss-input-icon"><Globe size={15} />
                  <input value={store.website} onChange={e => setStore({ ...store, website: e.target.value })} placeholder="https://..." />
                </div>
              </div>
            </div>
            <div className="ss-actions">
              <button className="ss-btn-primary" onClick={() => saveSettings("store_info", store)} disabled={saving}>
                {saving ? <><Loader2 size={15} className="ss-spin" /> Saving...</> : <><Save size={15} /> Save Store Info</>}
              </button>
            </div>
          </Section>
        )}

        {/* CHANGE PASSWORD */}
        {activeSection === "password" && (
          <Section icon={<Lock size={20} />} title="Change Password" description="Update your admin account password. Works with both Supabase Auth and custom login.">
            <form onSubmit={handleChangePassword} className="ss-form-stack">
              {[
                { key: "current", label: "Current Password", placeholder: "Enter current password" },
                { key: "newPass", label: "New Password",     placeholder: "Enter new password" },
                { key: "confirm", label: "Confirm Password", placeholder: "Repeat new password" },
              ].map(({ key, label, placeholder }) => (
                <div className="ss-field" key={key}>
                  <label>{label}</label>
                  <div className="ss-input-icon ss-input-pw">
                    <Lock size={15} />
                    <input
                      type={showPw[key] ? "text" : "password"}
                      value={passwords[key]}
                      placeholder={placeholder}
                      onChange={e => {
                        setPasswords({ ...passwords, [key]: e.target.value });
                        if (key === "newPass") checkStrength(e.target.value);
                      }}
                    />
                    <button type="button" className="ss-pw-eye" onClick={() => setShowPw({ ...showPw, [key]: !showPw[key] })}>
                      {showPw[key] ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
              ))}

              {passwords.newPass && (
                <div className="ss-strength">
                  <div className="ss-strength-bars">
                    {[1, 2, 3, 4].map(i => (
                      <div key={i} className="ss-strength-bar"
                        style={{ background: i <= pwStrength ? strengthColors[pwStrength] : "#e2e8f0" }} />
                    ))}
                  </div>
                  <span style={{ color: strengthColors[pwStrength], fontSize: 12, fontWeight: 600 }}>
                    {strengthLabels[pwStrength]}
                  </span>
                </div>
              )}

              <div className="ss-pw-rules">
                {[
                  { ok: passwords.newPass.length >= 8,         label: "At least 8 characters" },
                  { ok: /[A-Z]/.test(passwords.newPass),       label: "One uppercase letter" },
                  { ok: /[0-9]/.test(passwords.newPass),       label: "One number" },
                  { ok: /[^A-Za-z0-9]/.test(passwords.newPass), label: "One special character" },
                ].map(({ ok, label }) => (
                  <div key={label} className={`ss-pw-rule ${ok ? "ss-rule-ok" : ""}`}>
                    <CheckCircle size={12} /><span>{label}</span>
                  </div>
                ))}
              </div>

              <div className="ss-actions">
                <button type="submit" className="ss-btn-primary" disabled={saving}>
                  {saving ? <><Loader2 size={15} className="ss-spin" /> Updating...</> : <><Lock size={15} /> Update Password</>}
                </button>
              </div>
            </form>
          </Section>
        )}

        {/* NOTIFICATIONS */}
        {activeSection === "notifs" && (
          <Section icon={<Bell size={20} />} title="Notification Preferences" description="Choose which alerts and updates you want to receive in the dashboard.">
            <div className="ss-toggles">
              <Toggle checked={notifs.new_order}     onChange={v => setNotifs({ ...notifs, new_order: v })}     label="New Order Alert"            sublabel="Play sound and show banner when a new order arrives" />
              <Toggle checked={notifs.low_stock}     onChange={v => setNotifs({ ...notifs, low_stock: v })}     label="Low Stock Warning"          sublabel="Alert when any product falls below 10 units" />
              <Toggle checked={notifs.new_customer}  onChange={v => setNotifs({ ...notifs, new_customer: v })}  label="New Customer Registration"  sublabel="Notify when a new user signs up" />
              <Toggle checked={notifs.daily_report}  onChange={v => setNotifs({ ...notifs, daily_report: v })}  label="Daily Summary Report"       sublabel="Show daily sales and activity digest" />
              <Toggle checked={notifs.system_alerts} onChange={v => setNotifs({ ...notifs, system_alerts: v })} label="System & Security Alerts"   sublabel="Critical system notifications and warnings" />
              <Toggle checked={notifs.email_notifs}  onChange={v => setNotifs({ ...notifs, email_notifs: v })}  label="Email Notifications"        sublabel="Send alerts to your store email address" />
            </div>
            <div className="ss-actions">
              <button className="ss-btn-primary" onClick={() => saveSettings("notifications", notifs)} disabled={saving}>
                {saving ? <><Loader2 size={15} className="ss-spin" /> Saving...</> : <><Save size={15} /> Save Preferences</>}
              </button>
            </div>
          </Section>
        )}

        {/* APPEARANCE — live preview as you change */}
        {activeSection === "appearance" && (
          <Section icon={<Palette size={20} />} title="Appearance" description="Changes apply live as you adjust. Click Save to keep them after reload.">
            <div className="ss-form-stack">
              <div className="ss-field">
                <label>Theme</label>
                <div className="ss-theme-picker">
                  {["light", "dark"].map(t => (
                    <button key={t} type="button"
                      className={`ss-theme-btn ${appearance.theme === t ? "ss-theme-active" : ""}`}
                      onClick={() => setAppearance({ ...appearance, theme: t })}
                    >
                      {t === "light" ? "☀️ Light" : "🌙 Dark"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="ss-field">
                <label>Accent Color</label>
                <div className="ss-color-row">
                  {["#2563eb", "#7c3aed", "#059669", "#dc2626", "#d97706", "#0891b2"].map(c => (
                    <button key={c} type="button"
                      className={`ss-color-dot ${appearance.accent_color === c ? "ss-color-active" : ""}`}
                      style={{ background: c }}
                      onClick={() => setAppearance({ ...appearance, accent_color: c })}
                    />
                  ))}
                  <input type="color" value={appearance.accent_color}
                    onChange={e => setAppearance({ ...appearance, accent_color: e.target.value })}
                    className="ss-color-input" title="Custom color"
                  />
                </div>
                <p className="ss-field-hint">Changes buttons, links, and active states across the dashboard.</p>
              </div>

              <Toggle
                checked={appearance.compact_mode}
                onChange={v => setAppearance({ ...appearance, compact_mode: v })}
                label="Compact Mode"
                sublabel="Reduce padding and spacing for a denser layout"
              />
            </div>

            <div className="ss-actions">
              <button className="ss-btn-primary" onClick={() => saveSettings("appearance", appearance)} disabled={saving}>
                {saving ? <><Loader2 size={15} className="ss-spin" /> Saving...</> : <><Save size={15} /> Save Appearance</>}
              </button>
              <button type="button" className="ss-btn-secondary" onClick={() => {
                const def = { theme: "light", accent_color: "#2563eb", compact_mode: false };
                setAppearance(def);
              }}>
                Reset to Default
              </button>
            </div>
          </Section>
        )}

        {/* BACKUP & EXPORT */}
        {activeSection === "backup" && (
          <Section icon={<Download size={20} />} title="Backup & Export Data" description="Download your data as JSON or CSV files for backup and reporting.">
            <div className="ss-export-grid">
              {[
                { table: "orders",    label: "Orders",    icon: <FileText size={18} />, color: "#2563eb" },
                { table: "products",  label: "Products",  icon: <Database size={18} />, color: "#059669" },
                { table: "customers", label: "Customers", icon: <User size={18} />,     color: "#7c3aed" },
                { table: "sales",     label: "Sales",     icon: <FileText size={18} />, color: "#d97706" },
              ].map(({ table, label, icon, color }) => (
                <div className="ss-export-card" key={table}>
                  <div className="ss-export-icon" style={{ background: color + "15", color }}>{icon}</div>
                  <div className="ss-export-info">
                    <span className="ss-export-label">{label}</span>
                    <span className="ss-export-sublabel">Export all {label.toLowerCase()} data</span>
                  </div>
                  <div className="ss-export-btns">
                    <button className="ss-btn-export" onClick={() => handleExport(table)} disabled={exporting}>
                      {exporting ? <Loader2 size={13} className="ss-spin" /> : <Download size={13} />} JSON
                    </button>
                    <button className="ss-btn-export ss-btn-export-csv" onClick={() => handleExportCSV(table)} disabled={exporting}>
                      {exporting ? <Loader2 size={13} className="ss-spin" /> : <FileText size={13} />} CSV
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="ss-backup-note">
              <Shield size={14} />
              <span>Exported files contain sensitive data. Store them securely.</span>
            </div>
          </Section>
        )}

        {/* SYSTEM INFO */}
        {activeSection === "system" && (
          <Section icon={<Shield size={20} />} title="System Information" description="Technical details about your PBS dashboard setup.">
            <div className="ss-sysinfo">
              {[
                { label: "Application",  value: "PBS BISU Dashboard" },
                { label: "Version",      value: "v1.0.0" },
                { label: "Framework",    value: "Next.js (App Router)" },
                { label: "Database",     value: "Supabase (PostgreSQL)" },
                { label: "Environment",  value: process.env.NODE_ENV || "production" },
                { label: "Branch",       value: "BISU Candijay" },
                { label: "Last Updated", value: new Date().toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric" }) },
              ].map(({ label, value }) => (
                <div className="ss-sysrow" key={label}>
                  <span className="ss-syslabel">{label}</span>
                  <span className="ss-sysvalue">{value}</span>
                </div>
              ))}
            </div>
            <div className="ss-actions" style={{ marginTop: 24 }}>
              <button className="ss-btn-secondary" onClick={loadSettings}>
                <RefreshCw size={15} /> Reload Settings
              </button>
            </div>
          </Section>
        )}

      </div>
    </div>
  );
}