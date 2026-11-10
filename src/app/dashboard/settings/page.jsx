"use client";
import { appFetch } from "@/lib/clientAuth";

import { useCallback, useEffect, useState } from "react";
import { useAppearance } from "@/context/AppearanceContext";
import { supabase } from "@/lib/supabase";
import { authHeaders } from "@/lib/clientAuth";
import {
  Store, Lock, Bell, Shield,
  Save, Eye, EyeOff, CheckCircle, AlertCircle,
  Building2, GraduationCap,
  FileText, RefreshCw, Mail,
  Phone, MapPin, Globe, Palette,
  X, Loader2, ChevronRight, User, Truck
} from "lucide-react";
import "./settings.styles.css";
import { settingsSection, settingsUpdate } from "@/lib/settingsFields.mjs";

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
  const show = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);
  return { toast, show, hide: () => setToast(null) };
}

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


export default function SystemSettings() {
  const { toast, show, hide } = useToast();
  const [activeSection, setActiveSection] = useState("store");
  const [saving, setSaving] = useState(false);
  const [showReservationSuccessModal, setShowReservationSuccessModal] = useState(false);
  const [reservationSuccessData, setReservationSuccessData] = useState(null);

  // ── Detect role ──────────────────────────────────────────────────────────
  const [currentUser, setCurrentUser] = useState(null);
  const [isCustomer, setIsCustomer] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (userStr) {
      try {
        const u = JSON.parse(userStr);
        setCurrentUser(u);
        const role = (u.role || "").toLowerCase();
        const customerRoles = ["student", "faculty", "external"];
        if (customerRoles.includes(role)) {
          setIsCustomer(true);
        }
        setActiveSection("profile"); // Everyone lands on profile first now
      } catch {}
    }
  }, []);

  // ── Profile (customer) ────────────────────────────────────────────────────
  const [profile, setProfile] = useState({
    email: "",
    contact_number: "",
    address: "",
    student_id_number: "",
    course_id: "",
    year_level_id: "",
    department: "",
    employee_id: "",
  });
  const [profileLoading, setProfileLoading] = useState(false);
  const [coursesList, setCoursesList] = useState([]);
  const [yearLevelsList, setYearLevelsList] = useState([]);
  const [departmentsList, setDepartmentsList] = useState([]);

  useEffect(() => {
    const role = (currentUser?.role || "").toLowerCase();
    if (!["student", "faculty"].includes(role)) return;

    async function fetchLookups() {
      if (role === "student") {
        const [coursesRes, yearLevelsRes] = await Promise.all([
          supabase.from("courses").select("course_id, course_name, college").order("college"),
          supabase.from("year_levels").select("year_level_id, level_name").order("year_level_id"),
        ]);
        if (coursesRes.data) setCoursesList(coursesRes.data);
        if (yearLevelsRes.data) setYearLevelsList(yearLevelsRes.data);
      } else {
        const { data } = await supabase
          .from("departments")
          .select("department_id, department_name")
          .order("department_name");
        if (data) setDepartmentsList(data);
      }
    }
    fetchLookups();
  }, [currentUser?.role]);

  useEffect(() => {
    if (!currentUser) return;

    async function loadProfile() {
      const userId = currentUser.user_id || currentUser.id;
      if (!userId) return;
      setProfileLoading(true);
      try {
        const role = (currentUser.role || "").toLowerCase();
        const profileFields = role === "student"
          ? "email, contact_number, address, student_profiles(student_id_number, course_id, year_level_id)"
          : role === "faculty"
            ? "email, contact_number, address, faculty_profiles(employee_id, departments(department_name))"
            : "email, contact_number, address";
        const { data, error } = await supabase
          .from("users")
          .select(profileFields)
          .eq("user_id", userId)
          .single();
        if (error) throw error;
        if (!data) throw new Error("Profile data was not returned.");

        const sp = Array.isArray(data.student_profiles) ? data.student_profiles[0] : data.student_profiles;
        const fp = Array.isArray(data.faculty_profiles) ? data.faculty_profiles[0] : data.faculty_profiles;

        setProfile({
          email: data.email || "",
          contact_number: data.contact_number || "",
          address: data.address || "",
          student_id_number: sp?.student_id_number || "",
          course_id: sp?.course_id || "",
          year_level_id: sp?.year_level_id || "",
          department: fp?.departments?.department_name || "",
          employee_id: fp?.employee_id || "",
        });
      } catch (error) {
        console.error("Profile load error:", error);
        show(`Unable to load profile: ${error.message}`, "error");
      } finally {
        setProfileLoading(false);
      }
    }

    loadProfile();
  }, [currentUser, show]);

  async function saveProfile() {
    const userId = currentUser?.user_id || currentUser?.id;
    if (!userId) { show("User not found. Please log in again.", "error"); return; }

    if (!profile.contact_number.trim()) {
      show("Please enter your contact number.", "error"); return;
    }
    if (!profile.address.trim()) {
      show("Please enter your complete address.", "error"); return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from("users")
        .update({
          contact_number: profile.contact_number.trim(),
          address: profile.address.trim(),
        })
        .eq("user_id", userId);

      if (error) throw error;

      // Update role-specific profile
      const role = (currentUser.role || "").toLowerCase();
      if (role === "student") {
        const { error } = await supabase
          .from("student_profiles")
          .upsert({ 
            user_id: userId, 
            student_id_number: profile.student_id_number.trim(),
            course_id: profile.course_id ? Number(profile.course_id) : null,
            year_level_id: profile.year_level_id ? Number(profile.year_level_id) : null
          }, { onConflict: 'user_id' });
        if (error) throw error;
      } else if (role === "faculty") {
        let deptId = null;
        if (profile.department) {
          const { data: deptData, error: deptError } = await supabase
            .from("departments")
            .select("department_id")
            .ilike("department_name", profile.department)
            .maybeSingle();
          if (deptError) throw deptError;
          if (deptData) {
            deptId = deptData.department_id;
          } else {
            const { data: newDept, error: newDeptError } = await supabase
              .from("departments")
              .insert([{ department_name: profile.department }])
              .select("department_id")
              .single();
            if (newDeptError) throw newDeptError;
            deptId = newDept.department_id;
          }
        }
        const { error } = await supabase
          .from("faculty_profiles")
          .upsert({
            user_id: userId,
            department_id: deptId,
            employee_id: profile.employee_id.trim()
          }, { onConflict: 'user_id' });
        if (error) throw error;
      }

      const updatedUser = {
        ...currentUser,
        contact_number: profile.contact_number.trim(),
        address: profile.address.trim(),
      };
      if (role === "external") {
        [
          "student_id",
          "student_id_number",
          "course_id",
          "year_level_id",
          "department",
          "employee_id",
          "student_profiles",
          "faculty_profiles",
        ].forEach((field) => delete updatedUser[field]);
      }
      localStorage.setItem("user", JSON.stringify(updatedUser));
      setCurrentUser(updatedUser);

      show("Profile updated successfully!", "success");

      // Check if there is a pending reservation to process now that profile is complete
      const pendingRes = localStorage.getItem("pending_reservation");
      if (pendingRes) {
        try {
          const resData = JSON.parse(pendingRes);
          const reservationPayload = {
            user_id: userId,
            product_id: resData.product_id,
            quantity: resData.quantity,
            pickup_date: resData.pickup_date,
          };
          
          const resReq = await appFetch("/api/reservations", {
            method: "POST",
            headers: authHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify(reservationPayload)
          });
          
          if (resReq.ok) {
            localStorage.removeItem("pending_reservation");
            setReservationSuccessData(resData);
            setShowReservationSuccessModal(true);
          }
        } catch(e) {}
      }

    } catch (err) {
      show("Error saving profile: " + err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  // ── Store Info ────────────────────────────────────────────────────────────
  const [store, setStore] = useState({
    store_name: "PBS BISU Candijay ",
    tagline: "Production and Business Services",
    email: "pbs@bisu.edu.ph",
    phone: "+63 912 345 6789",
    address: "BISU Candijay Campus, Bohol",
    website: "https://bisu.edu.ph",
  });

  const [passwords, setPasswords] = useState({ current: "", newPass: "", confirm: "" });
  const [showPw, setShowPw] = useState({ current: false, newPass: false, confirm: false });
  const [pwStrength, setPwStrength] = useState(0);

  const [notifs, setNotifs] = useState({
    new_order: true, low_stock: true, new_customer: false,
    daily_report: true, system_alerts: true, email_notifs: false,
  });

  const { appearance, setAppearance } = useAppearance();

  const [delivery, setDelivery] = useState({
    fee: 50,
    policy: "Free pickup is available. Delivery will incur a fixed fee. Delivery times depend on your location within campus vicinity.",
    enabled: false
  });

  const loadSettings = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("settings").select("*").eq("id", 1).single();
      if (error || !data) return;
      setStore(prev => ({ ...prev, ...settingsSection(data, "store_info") }));
      setNotifs(prev => ({ ...prev, ...settingsSection(data, "notifications") }));
      if (data.delivery) setDelivery(prev => ({ ...prev, ...data.delivery }));
    } catch (err) {
      console.warn("Settings load error:", err.message);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);


  async function saveSettings(section, payload) {
    setSaving(true);
    try {
      const { error } = await supabase
        .from("settings")
        .upsert({ id: 1, ...settingsUpdate(section, payload), updated_at: new Date().toISOString() });
      if (error) throw error;

      show(`${sectionLabel(section)} saved!`, "success");
    } catch (err) {
      show("Error saving: " + err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  function sectionLabel(key) {
    return { store_info: "Store Info", notifications: "Notifications", appearance: "Appearance", delivery: "Delivery Settings" }[key] || "Settings";
  }

  function checkStrength(val) {
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val)) score++;
    if (/[0-9]/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;
    setPwStrength(score);
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    if (!passwords.current) { show("Please enter your current password.", "error"); return; }
    if (passwords.newPass !== passwords.confirm) { show("New passwords do not match.", "error"); return; }
    if (passwords.newPass.length < 8) { show("Password must be at least 8 characters.", "error"); return; }

    setSaving(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session) {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: sessionData.session.user.email, password: passwords.current,
        });
        if (signInError) { show("Current password is incorrect.", "error"); setSaving(false); return; }
        const { error } = await supabase.auth.updateUser({ password: passwords.newPass });
        if (error) throw error;
      } else {
        const response = await appFetch('/api/account/password', {
          method: 'POST', headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ currentPassword: passwords.current, newPassword: passwords.newPass })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Password update failed.');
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

  // ── Nav — Everyone sees Profile + Password ──────────────────────────────
  const adminNavItems = [
    { key: "profile",    icon: <User size={17} />,    label: "My Profile" },
    { key: "store",      icon: <Store size={17} />,   label: "Store Info" },
    { key: "delivery",   icon: <Truck size={17} />,   label: "Delivery Settings" },
    { key: "password",   icon: <Lock size={17} />,    label: "Change Password" },
    { key: "notifs",     icon: <Bell size={17} />,    label: "Notifications" },
    { key: "appearance", icon: <Palette size={17} />, label: "Appearance" },
    { key: "system",     icon: <Shield size={17} />,  label: "System Info" },
  ];

  const customerNavItems = [
    { key: "profile",    icon: <User size={17} />,    label: "My Profile" },
    { key: "password",   icon: <Lock size={17} />,    label: "Change Password" },
    { key: "notifs",     icon: <Bell size={17} />,    label: "Notifications" },
    { key: "appearance", icon: <Palette size={17} />, label: "Appearance" },
    { key: "system",     icon: <Shield size={17} />,  label: "System Info" },
  ];

  const navItems = isCustomer ? customerNavItems : adminNavItems;
  const strengthLabels = ["", "Weak", "Fair", "Good", "Strong"];
  const strengthColors = ["", "#ef4444", "#f59e0b", "#3b82f6", "#10b981"];

  return (
    <div className="ss-container">
      <Toast toast={toast} onClose={hide} />

      {/* ── Sidebar ── */}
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

      {/* ── Main Panel ── */}
      <div className="ss-main">

        {/* MY PROFILE (customers only) */}
        {activeSection === "profile" && (
          <Section
            icon={<User size={20} />}
            title="My Profile"
            description="Keep your contact number and address updated so we can reach you and deliver your orders correctly."
          >
            {profileLoading ? (
              <div className="ss-profile-loading">
                <Loader2 size={20} className="ss-spin" />
                <span>Loading profile...</span>
              </div>
            ) : (
              <div className="ss-form-stack">
                {/* Profile completion status */}
                {(!profile.contact_number || !profile.address) && (
                  <div className="ss-profile-alert">
                    <AlertCircle size={16} />
                    <div>
                      <strong>Complete your profile to checkout.</strong>
                      <p>You need a contact number and address before placing orders.</p>
                    </div>
                  </div>
                )}

                {/* Account email */}
                <div className="ss-field">
                  <label>Account Email</label>
                  <div className="ss-input-icon">
                    <Mail size={15} />
                    <input
                      type="email"
                      value={profile.email}
                      readOnly
                      placeholder="No email on this account"
                      aria-describedby="ss-account-email-hint"
                    />
                  </div>
                  <p className="ss-field-hint" id="ss-account-email-hint">This is the email address used for your account and service notifications.</p>
                </div>

                {/* Contact Number */}
                <div className="ss-field">
                  <label>
                    Contact Number
                    <span className="ss-required">*</span>
                  </label>
                  <div className="ss-input-icon">
                    <Phone size={15} />
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={profile.contact_number}
                      onChange={e => setProfile({ ...profile, contact_number: e.target.value })}
                      placeholder="09XX XXX XXXX"
                      maxLength={11}
                    />
                  </div>
                  <p className="ss-field-hint">Used to contact you about your order.</p>
                </div>

                {/* Role-Specific Fields */}
                {currentUser?.role?.toLowerCase() === "student" && (
                  <>
                    <div className="ss-field">
                      <label>Student ID Number</label>
                      <div className="ss-input-icon">
                        <FileText size={15} />
                        <input
                          type="text"
                          value={profile.student_id_number}
                          onChange={e => setProfile({ ...profile, student_id_number: e.target.value })}
                          placeholder="6-digit ID"
                          maxLength={6}
                        />
                      </div>
                    </div>
                    <div className="ss-field">
                      <label>Course / Program</label>
                      <div className="ss-input-icon">
                        <GraduationCap size={15} />
                        <select
                          value={profile.course_id}
                          onChange={e => setProfile({ ...profile, course_id: e.target.value })}
                          style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--color-border)", borderRadius: "8px", fontSize: "0.9rem", background: "var(--color-surface)" }}
                        >
                          <option value="">— Select your course —</option>
                          {(() => {
                            const grouped = {};
                            coursesList.forEach(c => {
                              if (!grouped[c.college]) grouped[c.college] = [];
                              grouped[c.college].push(c);
                            });
                            return Object.entries(grouped).map(([college, courses]) => (
                              <optgroup key={college} label={college}>
                                {courses.map(c => (
                                  <option key={c.course_id} value={c.course_id}>{c.course_name}</option>
                                ))}
                              </optgroup>
                            ));
                          })()}
                        </select>
                      </div>
                    </div>
                    <div className="ss-field">
                      <label>Year Level</label>
                      <div className="ss-input-icon">
                        <GraduationCap size={15} />
                        <select
                          value={profile.year_level_id}
                          onChange={e => setProfile({ ...profile, year_level_id: e.target.value })}
                          style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--color-border)", borderRadius: "8px", fontSize: "0.9rem", background: "var(--color-surface)" }}
                        >
                          <option value="">— Select your year level —</option>
                          {yearLevelsList.map(level => (
                            <option key={level.year_level_id} value={level.year_level_id}>{level.level_name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {currentUser?.role?.toLowerCase() === "faculty" && (
                  <>
                    <div className="ss-field">
                      <label>Department / Office</label>
                      <div className="ss-input-icon">
                        <Building2 size={15} />
                        <select
                          value={profile.department}
                          onChange={e => setProfile({ ...profile, department: e.target.value })}
                          style={{ width: "100%", padding: "8px 10px", border: "1px solid var(--color-border)", borderRadius: "8px", fontSize: "0.9rem", background: "var(--color-surface)" }}
                        >
                          <option value="">— Select department —</option>
                          {departmentsList.map(d => (
                            <option key={d.department_id} value={d.department_name}>{d.department_name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="ss-field">
                      <label>Employee ID</label>
                      <div className="ss-input-icon">
                        <Shield size={15} />
                        <input
                          type="text"
                          value={profile.employee_id}
                          onChange={e => setProfile({ ...profile, employee_id: e.target.value })}
                          placeholder="Enter Employee ID"
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* Address */}
                <div className="ss-field">
                  <label>
                    Complete Address
                    <span className="ss-required">*</span>
                  </label>
                  <div className="ss-input-icon ss-input-textarea">
                    <MapPin size={15} className="ss-textarea-icon" />
                    <textarea
                      value={profile.address}
                      onChange={e => setProfile({ ...profile, address: e.target.value })}
                      placeholder="House No., Street, Barangay, Municipality, Province"
                      rows={3}
                    />
                  </div>
                  <p className="ss-field-hint">Provide your complete delivery address.</p>
                </div>

                {/* Completion indicator */}
                <div className="ss-profile-checklist">
                  <div className={`ss-profile-check ${profile.contact_number ? "check-done" : ""}`}>
                    <CheckCircle size={14} />
                    <span>Contact number {profile.contact_number ? "added ✓" : "missing"}</span>
                  </div>
                  <div className={`ss-profile-check ${profile.address ? "check-done" : ""}`}>
                    <CheckCircle size={14} />
                    <span>Address {profile.address ? "added ✓" : "missing"}</span>
                  </div>
                </div>

                <div className="ss-actions">
                  <button className="ss-btn-primary" onClick={saveProfile} disabled={saving}>
                    {saving
                      ? <><Loader2 size={15} className="ss-spin" /> Saving...</>
                      : <><Save size={15} /> Save Profile</>
                    }
                  </button>
                </div>
              </div>
            )}
          </Section>
        )}

        {/* STORE INFO (admin/staff only) */}
        {activeSection === "store" && (
          <Section icon={<Store size={20} />} title="Store Information" description="Basic details about your PBS branch shown on receipts and public pages.">
            <div className="ss-form-grid">
              {[
                { key: "store_name", label: "Store Name",   icon: <Store size={15} />,    placeholder: "Store name" },
                { key: "tagline",    label: "Tagline",       icon: <FileText size={15} />, placeholder: "Short description" },
                { key: "email",      label: "Email Address", icon: <Mail size={15} />,     placeholder: "store@email.com", type: "email" },
                { key: "phone",      label: "Phone Number",  icon: <Phone size={15} />,    placeholder: "+63 9XX XXX XXXX" },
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

        {/* DELIVERY SETTINGS */}
        {activeSection === "delivery" && (
          <Section icon={<Truck size={20} />} title="Delivery Settings" description="Configure the delivery fee and policy for the store.">
            <div className="ss-form-stack">
              <Toggle checked={delivery.enabled} onChange={v => setDelivery({ ...delivery, enabled: v })} label="Enable Delivery Service" sublabel="Allow customers to choose Delivery during checkout" />
              <div className="ss-field">
                <label>Fixed Delivery Fee (₱)</label>
                <div className="ss-input-icon">
                  <span style={{paddingLeft:10, opacity:0.6, position: 'absolute', top: 9}}>₱</span>
                  <input type="number" 
                    value={delivery.fee} 
                    onChange={e => setDelivery({ ...delivery, fee: parseFloat(e.target.value) || 0 })} 
                    style={{paddingLeft: 30}} 
                  />
                </div>
              </div>
              <div className="ss-field ss-field-full">
                <label>Delivery Policy</label>
                <div className="ss-input-icon ss-input-textarea">
                  <textarea rows={4} value={delivery.policy} onChange={e => setDelivery({ ...delivery, policy: e.target.value })} style={{width: '100%', padding: '10px 12px', borderRadius: 8, border: "1px solid var(--color-border)"}} />
                </div>
              </div>
            </div>
            <div className="ss-actions" style={{marginTop: 15}}>
              <button className="ss-btn-primary" onClick={() => saveSettings("delivery", delivery)} disabled={saving}>
                {saving ? <><Loader2 size={15} className="ss-spin" /> Saving...</> : <><Save size={15} /> Save Delivery Settings</>}
              </button>
            </div>
          </Section>
        )}

        {/* CHANGE PASSWORD */}
        {activeSection === "password" && (
          <Section icon={<Lock size={20} />} title="Change Password" description="Update your account password.">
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
                        style={{ background: i <= pwStrength ? strengthColors[pwStrength] : "var(--color-surface-muted)" }} />
                    ))}
                  </div>
                  <span style={{ color: strengthColors[pwStrength], fontSize: 12, fontWeight: 600 }}>
                    {strengthLabels[pwStrength]}
                  </span>
                </div>
              )}

              <div className="ss-pw-rules">
                {[
                  { ok: passwords.newPass.length >= 8,          label: "At least 8 characters" },
                  { ok: /[A-Z]/.test(passwords.newPass),        label: "One uppercase letter" },
                  { ok: /[0-9]/.test(passwords.newPass),        label: "One number" },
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
          <Section icon={<Bell size={20} />} title="Notification Preferences" description="Choose which alerts and updates you want to receive.">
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

        {/* APPEARANCE */}
        {activeSection === "appearance" && (
          <Section icon={<Palette size={20} />} title="Appearance" description="Changes apply live as you adjust.">
            <div className="ss-form-stack">
              <div className="ss-field">
                <label>Theme</label>
                <div className="ss-theme-picker">
                  {["light", "dark", "system"].map(t => (
                    <button key={t} type="button"
                      className={`ss-theme-btn ${appearance.theme === t ? "ss-theme-active" : ""}`}
                      aria-pressed={appearance.theme === t}
                      onClick={() => setAppearance({ ...appearance, theme: t })}
                    >
                      {t === "light" ? "Light" : t === "dark" ? "Dark" : "System"}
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
                      aria-label={`Accent ${c}`} aria-pressed={appearance.accent_color === c}
                      style={{ background: c }}
                      onClick={() => setAppearance({ ...appearance, accent_color: c })}
                    />
                  ))}
                  <input type="color" value={appearance.accent_color}
                    onChange={e => setAppearance({ ...appearance, accent_color: e.target.value })}
                    className="ss-color-input" title="Custom color"
                  />
                </div>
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
              }}>Reset to Default</button>
            </div>
          </Section>
        )}

        {/* SYSTEM INFO */}
        {activeSection === "system" && (
          <Section icon={<Shield size={20} />} title="System Information" description="Technical details about your PBS dashboard setup.">
            <div className="ss-sysinfo">
              {[
                { label: "Application",  value: "PBS BISU Candijay" },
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

      {/* Reservation Success Modal (Triggered automatically if profile completion was holding a reservation) */}
      {showReservationSuccessModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
          backgroundColor: 'rgba(0, 0, 0, 0.5)', backdropFilter: 'blur(4px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000,
          animation: 'fadeIn 0.3s ease-out'
        }}>
          <div style={{
            backgroundColor: "var(--color-surface)", padding: '2.5rem 2rem', borderRadius: '1rem',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            maxWidth: '400px', width: '90%', textAlign: 'center',
            transform: 'scale(1)', animation: 'slideUp 0.3s ease-out'
          }}>
            <div style={{
              width: '64px', height: '64px', borderRadius: '50%', backgroundColor: "var(--color-success-surface)",
              display: 'flex', justifyContent: 'center', alignItems: 'center', margin: '0 auto 1.5rem'
            }}>
              <svg width="32" height="32" fill="none" viewBox="0 0 24 24" stroke="var(--color-success)" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem', color: "var(--color-text)", fontWeight: 'bold' }}>
              Reservation Successful!
            </h3>
            <p style={{ color: "var(--color-text-muted)", lineHeight: '1.5', margin: '0 0 1.5rem', fontSize: '0.95rem' }}>
              Your profile is complete and your reservation for <strong>{reservationSuccessData?.title || 'the item'}</strong> has been automatically placed! Wait for it to be confirmed by the admin.
            </p>
            <button
              onClick={() => {
                setShowReservationSuccessModal(false);
                // Can trigger a refresh or simply stay on page or navigate to reservations
                // For a seamless feel, navigate them to their reservations tab
                window.location.href = "/dashboard?tab=Reservations";
              }}
              style={{
                width: '100%', padding: '0.75rem', backgroundColor: '#F59E0B', color: 'white',
                border: 'none', borderRadius: '0.5rem', fontSize: '1rem', fontWeight: 'bold',
                cursor: 'pointer', transition: 'background-color 0.2s', boxShadow: '0 4px 6px rgba(245, 158, 11, 0.2)'
              }}
              onMouseOver={(e) => e.target.style.backgroundColor = '#D97706'}
              onMouseOut={(e) => e.target.style.backgroundColor = '#F59E0B'}
            >
              Continue to Reservations
            </button>
          </div>
        </div>
      )}
      
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
      `}} />
    </div>
  );
}
