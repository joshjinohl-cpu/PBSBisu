"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { 
  ArrowLeft, Eye, EyeOff, Loader2, Mail, 
  Lock, User, UserPlus, CheckCircle2,
  Building2, BadgeCheck, GraduationCap
} from "lucide-react";
import "../globals.css";
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import { supabase } from "@/lib/supabase";

export default function SignUp() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    fname: "",
    mname: "",
    lname: "",
    ext: "",
    email: "",
    password: "",
    confirmPassword: "",
    userType: "student",
    studentId: "",
    courseId: "",
    department: "",
    employeeId: "",
  });
  const [coursesList, setCoursesList] = useState([]);
  const [departmentsList, setDepartmentsList] = useState([]);

  useEffect(() => {
    async function fetchLookups() {
      const [coursesRes, deptsRes] = await Promise.all([
        supabase.from("courses").select("course_id, course_name, college").order("college"),
        supabase.from("departments").select("department_id, department_name").order("department_name"),
      ]);
      if (coursesRes.data) setCoursesList(coursesRes.data);
      if (deptsRes.data) setDepartmentsList(deptsRes.data);
    }
    fetchLookups();
  }, []);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError("");
    if (success) setSuccess(false);
  };

  const handleGoogleSignIn = async () => {
    try {
      setLoading(true);
      setError("");
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`
        }
      });
      if (error) throw error;
    } catch (err) {
      setError(err.message || "Failed to initialize Google login.");
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess(false);

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    // Validate student ID format (6 digits)
    if (formData.userType === "student") {
      if (!formData.studentId) {
        setError("Student ID number is required");
        return;
      }
      if (!/^\d{6}$/.test(formData.studentId)) {
        setError("Student ID must be exactly 6 digits (e.g. 637212)");
        return;
      }
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fname: formData.fname,
          mname: formData.mname,
          lname: formData.lname,
          ext: formData.ext,
          email: formData.email,
          password: formData.password,
          userType: formData.userType,
          ...(formData.userType === "student" && { 
            studentId: formData.studentId,
            courseId: formData.courseId ? Number(formData.courseId) : null
          }),
          ...(formData.userType === "faculty" && { 
            department: formData.department,
            employeeId: formData.employeeId 
          }),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "Sign up failed");
        return;
      }

      setSuccess(true);
      localStorage.setItem("token", data.token);
      localStorage.setItem("userRole", data?.user?.role || "student");
      localStorage.setItem("user_id", data?.user?.id || "");
      localStorage.setItem("user", JSON.stringify({
        user_id:    data?.user?.id,
        id:         data?.user?.id,
        name:       [data?.user?.fname, data?.user?.mname, data?.user?.lname, data?.user?.ext].filter(Boolean).join(" ") || [formData.fname, formData.mname, formData.lname, formData.ext].filter(Boolean).join(" "),
        email:      data?.user?.email || formData.email,
        role:       data?.user?.role || formData.userType,
        student_id: data?.user?.student_id || formData.studentId || null,
      }));

      setTimeout(() => {
        router.push("/dashboard?tab=Home");
      }, 1500);

    } catch (err) {
      setError("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-card">
            <div className="auth-card-accent"></div>

            <div className="auth-header">
              <h1>Create Account</h1>
              <p>Join the PBS system today</p>
            </div>

            <form onSubmit={handleSubmit} className="auth-form">
              {error && (
                <div className="error-message">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path d="M10 0C4.48 0 0 4.48 0 10C0 15.52 4.48 20 10 20C15.52 20 20 15.52 20 10C20 4.48 15.52 0 10 0ZM11 15H9V13H11V15ZM11 11H9V5H11V11Z" fill="#EF4444" />
                  </svg>
                  {error}
                </div>
              )}

              {success && (
                <div className="success-message">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path d="M10 0C4.48 0 0 4.48 0 10C0 15.52 4.48 20 10 20C15.52 20 20 15.52 20 10C20 4.48 15.52 0 10 0ZM8 15L3 10L4.41 8.59L8 12.17L15.59 4.58L17 6L8 15Z" fill="#10B981" />
                  </svg>
                  Account created! Redirecting...
                </div>
              )}

              <div className="form-group" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '12px' }}>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <label htmlFor="fname">First Name</label>
                  <input
                    type="text" id="fname" name="fname"
                    value={formData.fname} onChange={handleChange}
                    placeholder="Juan" required disabled={loading} style={{ width: '100%' }}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <label htmlFor="lname">Last Name</label>
                  <input
                    type="text" id="lname" name="lname"
                    value={formData.lname} onChange={handleChange}
                    placeholder="Dela Cruz" required disabled={loading} style={{ width: '100%' }}
                  />
                </div>
              </div>

              <div className="form-group" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '12px' }}>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <label htmlFor="mname">Middle Name (Optional)</label>
                  <input
                    type="text" id="mname" name="mname"
                    value={formData.mname} onChange={handleChange}
                    placeholder="Rizal" disabled={loading} style={{ width: '100%' }}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <label htmlFor="ext">Extension (Optional)</label>
                  <input
                    type="text" id="ext" name="ext"
                    value={formData.ext} onChange={handleChange}
                    placeholder="Jr., Sr., III" disabled={loading} style={{ width: '100%' }}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="email">Email Address</label>
                <input
                  type="email" id="email" name="email"
                  value={formData.email} onChange={handleChange}
                  placeholder="juan@bisu.edu.ph" required disabled={loading}
                />
              </div>

              <div className="form-group">
                <label htmlFor="password">Password</label>
                <div style={{ position: "relative" }}>
                  <input
                    type={showPassword ? "text" : "password"}
                    id="password" name="password"
                    value={formData.password} onChange={handleChange}
                    placeholder="••••••••" required minLength="6"
                    disabled={loading} style={{ width: "100%", paddingRight: "45px" }}
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: "#64748b", cursor: "pointer", display: "flex", alignItems: "center" }}>
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="confirmPassword">Confirm Password</label>
                <div style={{ position: "relative" }}>
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    id="confirmPassword" name="confirmPassword"
                    value={formData.confirmPassword} onChange={handleChange}
                    placeholder="••••••••" required minLength="6"
                    disabled={loading} style={{ width: "100%", paddingRight: "45px" }}
                  />
                  <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: "#64748b", cursor: "pointer", display: "flex", alignItems: "center" }}>
                    {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="userType">Account Type</label>
                <select
                  id="userType" name="userType"
                  value={formData.userType} onChange={handleChange}
                  required disabled={loading}
                >
                  <option value="student">Student</option>
                  <option value="external">External Customer</option>
                  <option value="faculty">Faculty</option>
                </select>
              </div>

              {/* Conditional Student ID field */}
              {formData.userType === "student" && (
                <div
                  className="form-group"
                  style={{
                    background: "linear-gradient(135deg, #eff6ff 0%, #eef2ff 100%)",
                    border: "1.5px solid #bfdbfe",
                    borderRadius: "12px",
                    padding: "16px",
                    marginTop: "-4px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px"
                  }}
                >
                  <div>
                    <label
                      htmlFor="studentId"
                      style={{ display: "flex", alignItems: "center", gap: "6px", color: "#1e40af", fontWeight: "600" }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1e40af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="5" width="20" height="14" rx="2"/>
                        <line x1="2" y1="10" x2="22" y2="10"/>
                      </svg>
                      Student ID Number
                      <span style={{ color: "#ef4444", marginLeft: "2px" }}>*</span>
                    </label>
                    <input
                      type="text"
                      id="studentId"
                      name="studentId"
                      value={formData.studentId}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                        setFormData({ ...formData, studentId: val });
                        if (error) setError("");
                      }}
                      placeholder="e.g. 637212"
                      required={formData.userType === "student"}
                      disabled={loading}
                      maxLength={6}
                      inputMode="numeric"
                      style={{
                        letterSpacing: "0.15em",
                        fontWeight: "600",
                        fontSize: "1.05rem",
                        color: "#1e3a8a",
                        background: "#fff",
                        border: "1.5px solid #93c5fd",
                      }}
                    />
                    <p style={{ margin: "6px 0 0", fontSize: "0.78rem", color: "#6b7280", display: "flex", alignItems: "center", gap: "4px" }}>
                      <svg width="13" height="13" viewBox="0 0 20 20" fill="#9ca3af">
                        <path d="M10 0C4.48 0 0 4.48 0 10s4.48 10 10 10 10-4.48 10-10S15.52 0 10 0zm1 15H9v-2h2v2zm0-4H9V5h2v6z"/>
                      </svg>
                      Enter your 6-digit BISU student ID number
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="courseId"
                      style={{ display: "flex", alignItems: "center", gap: "6px", color: "#1e40af", fontWeight: "600" }}
                    >
                      <GraduationCap size={16} color="#1e40af" />
                      Course / Program
                      <span style={{ color: "#ef4444", marginLeft: "2px" }}>*</span>
                    </label>
                    <select
                      id="courseId"
                      name="courseId"
                      value={formData.courseId}
                      onChange={handleChange}
                      required={formData.userType === "student"}
                      disabled={loading}
                      style={{
                        background: "#fff",
                        border: "1.5px solid #93c5fd",
                        width: "100%",
                        padding: "10px 12px",
                        borderRadius: "8px",
                        fontSize: "0.95rem",
                        color: "#1e3a8a",
                      }}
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
              )}

              {/* Conditional Faculty fields */}
              {formData.userType === "faculty" && (
                <div
                  className="form-group"
                  style={{
                    background: "linear-gradient(135deg, #f0fdf4 0%, #f0fdfa 100%)",
                    border: "1.5px solid #bbf7d0",
                    borderRadius: "12px",
                    padding: "16px",
                    marginTop: "-4px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px"
                  }}
                >
                  <div>
                    <label
                      htmlFor="department"
                      style={{ display: "flex", alignItems: "center", gap: "6px", color: "#166534", fontWeight: "600" }}
                    >
                      <Building2 size={16} color="#166534" />
                      Department / Office
                      <span style={{ color: "#ef4444", marginLeft: "2px" }}>*</span>
                    </label>
                    <select
                      id="department"
                      name="department"
                      value={formData.department}
                      onChange={handleChange}
                      required={formData.userType === "faculty"}
                      disabled={loading}
                      style={{ background: "#fff", border: "1.5px solid #86efac", width: "100%", padding: "10px 12px", borderRadius: "8px", fontSize: "0.95rem" }}
                    >
                      <option value="">— Select department —</option>
                      {departmentsList.map(d => (
                        <option key={d.department_id} value={d.department_name}>{d.department_name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="employeeId"
                      style={{ display: "flex", alignItems: "center", gap: "6px", color: "#166534", fontWeight: "600" }}
                    >
                      <BadgeCheck size={16} color="#166534" />
                      Employee ID
                      <span style={{ color: "#ef4444", marginLeft: "2px" }}>*</span>
                    </label>
                    <input
                      type="text"
                      id="employeeId"
                      name="employeeId"
                      value={formData.employeeId}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "");
                        setFormData({ ...formData, employeeId: val });
                      }}
                      placeholder="Enter Employee ID"
                      required={formData.userType === "faculty"}
                      disabled={loading}
                      style={{ background: "#fff", border: "1.5px solid #86efac" }}
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                className={`auth-button ${loading ? "loading" : ""}`}
                disabled={loading}
              >
                {loading ? "Creating account..." : "Register"}
              </button>

              <div className="auth-divider">
                <span>OR</span>
              </div>

              <button
                type="button"
                className="auth-button google-button"
                disabled={loading}
                onClick={handleGoogleSignIn}
              >
                <svg width="20" height="20" viewBox="0 0 48 48" fill="none">
                  <path fill="#4285F4" d="M47.532 24.5528C47.532 22.9214 47.3997 21.2811 47.1175 19.6761H24.48V28.5181H37.4434C36.9055 31.8988 34.917 34.5356 32.0106 36.6112V42.2977H39.7584C44.2981 38.16 47.532 31.9566 47.532 24.5528Z" />
                  <path fill="#34A853" d="M24.48 48.0016C30.9529 48.0016 36.4116 45.8764 40.488 42.2977L32.7402 36.6112C30.4357 38.2515 27.5684 39.1171 24.48 39.1171C18.6653 39.1171 13.7388 35.1583 11.9029 29.8391H4.15515V35.617C8.01633 43.1497 15.7766 48.0016 24.48 48.0016Z" />
                  <path fill="#FBBC05" d="M11.9029 29.8391C10.963 27.0267 10.963 23.9765 11.9029 21.1641V15.3862H4.15515C-0.384566 24.321 -0.384566 32.6823 4.15515 41.6171L11.9029 29.8391Z" />
                  <path fill="#EA4335" d="M24.48 9.8845C27.9157 9.7997 31.2582 11.0854 33.7431 13.4353L40.7525 6.4258C36.3117 2.2285 30.4746 -0.1345 24.48 0.00160003C15.7766 0.00160003 8.01633 4.8535 4.15515 12.3862L11.9029 18.1641C13.7388 12.8449 18.6653 8.8861 24.48 9.8845Z" />
                </svg>
                {loading ? "Please wait..." : "Continue with Google"}
              </button>

              <div className="auth-footer">
                <p>
                  Already have an account?{" "}
                  <Link href="/signin" className="toggle-link">Sign In</Link>
                </p>
              </div>
            </form>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
}