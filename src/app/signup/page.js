"use client";
import { appFetch } from "@/lib/clientAuth";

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
    username: "",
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
  const [loading, setLoading] = useState(false);

  // Verification state
  const [verificationMode, setVerificationMode] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationToken, setVerificationToken] = useState("");

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError("");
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

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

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

    if (formData.userType === "faculty") {
      if (!formData.employeeId) {
        setError("Employee ID is required");
        return;
      }
      if (!/^\d{6}$/.test(formData.employeeId)) {
        setError("Employee ID must be exactly 6 digits (e.g. 123456)");
        return;
      }
    }

    if (formData.userType === "external") {
      if (!formData.username || formData.username.length < 4) {
        setError("Username must be at least 4 characters long");
        return;
      }
      if (!/^[a-zA-Z0-9]+$/.test(formData.username)) {
        setError("Username can only contain letters and numbers");
        return;
      }
    }

    setLoading(true);

    try {
      const res = await appFetch("/api/auth/signup", {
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
          username: formData.userType === "external" ? formData.username : undefined,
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

      if (data.requiresVerification) {
        setVerificationToken(data.verificationToken);
        setVerificationMode(true);
      } else {
        // Fallback if verification isn't required (shouldn't happen with new flow)
        router.push("/signin");
      }

    } catch (err) {
      setError("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await appFetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          verificationToken,
          code: verificationCode
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "Verification failed");
        return;
      }

      router.push("/signin?pending=true");

    } catch (err) {
      setError("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    setError("");
    setLoading(true);

    try {
      const res = await appFetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.email }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "Failed to resend code");
        return;
      }

      setVerificationToken(data.verificationToken);
      alert("A new verification code has been sent to your email.");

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

            {!verificationMode ? (
              <>
                <div className="auth-header">
                  <h1>Create Account</h1>
                  <p>Join the PBS system today</p>
                </div>

                <form onSubmit={handleSubmit} className="auth-form">
                  {error && (
                    <div className="error-message">
                      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                        <path d="M10 0C4.48 0 0 4.48 0 10C0 15.52 4.48 20 10 20C15.52 20 20 15.52 20 10C20 4.48 15.52 0 10 0ZM11 15H9V13H11V15ZM11 11H9V5H11V11Z" fill="var(--color-danger)" />
                      </svg>
                      {error}
                    </div>
                  )}

                  <div className="form-group">
                    <label htmlFor="userType">Account Type</label>
                    <div style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
                      {['student', 'faculty', 'external'].map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, userType: type });
                            setError("");
                          }}
                          style={{
                            flex: 1,
                            padding: '10px',
                            border: `2px solid ${formData.userType === type ? '#3b82f6' : "var(--color-border)"}`,
                            background: formData.userType === type ? "var(--color-info-surface)" : "var(--color-surface)",
                            color: formData.userType === type ? "var(--color-info)" : "var(--color-text-muted)",
                            borderRadius: '8px',
                            fontWeight: '600',
                            cursor: 'pointer',
                            textTransform: 'capitalize'
                          }}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>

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
                    <label htmlFor="email">Email Address <span style={{fontSize: '0.8em', color: "var(--color-text-muted)", fontWeight: 'normal'}}>(Must be your real Gmail)</span></label>
                    <input
                      type="email" id="email" name="email"
                      value={formData.email} onChange={handleChange}
                      placeholder="juan@bisu.edu.ph" required disabled={loading}
                    />
                  </div>

                  {formData.userType === "external" && (
                    <div className="form-group">
                      <label htmlFor="username">Username</label>
                      <input
                        type="text" id="username" name="username"
                        value={formData.username} onChange={handleChange}
                        placeholder="e.g. juandelacruz" required disabled={loading}
                      />
                      <p style={{ margin: "4px 0 0", fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
                        Minimum 4 characters, letters and numbers only. You will use this to log in.
                      </p>
                    </div>
                  )}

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
                        style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: "var(--color-text-muted)", cursor: "pointer", display: "flex", alignItems: "center" }}>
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
                        style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: "var(--color-text-muted)", cursor: "pointer", display: "flex", alignItems: "center" }}>
                        {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                      </button>
                    </div>
                  </div>

                  {/* Conditional Student ID field */}
                  {formData.userType === "student" && (
                    <div
                      className="form-group"
                      style={{
                        background: "linear-gradient(135deg, var(--color-info-surface) 0%, var(--color-info-surface) 100%)",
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
                          style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--color-info)", fontWeight: "600" }}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-info)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="2" y="5" width="20" height="14" rx="2"/>
                            <line x1="2" y1="10" x2="22" y2="10"/>
                          </svg>
                          Student ID Number
                          <span style={{ color: "var(--color-danger)", marginLeft: "2px" }}>*</span>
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
                            color: "var(--color-info)",
                            background: "var(--color-surface)",
                            border: "1.5px solid #93c5fd",
                          }}
                        />
                        <p style={{ margin: "6px 0 0", fontSize: "0.78rem", color: "var(--color-text-muted)", display: "flex", alignItems: "center", gap: "4px" }}>
                          <svg width="13" height="13" viewBox="0 0 20 20" fill="var(--color-text-muted)">
                            <path d="M10 0C4.48 0 0 4.48 0 10s4.48 10 10 10 10-4.48 10-10S15.52 0 10 0zm1 15H9v-2h2v2zm0-4H9V5h2v6z"/>
                          </svg>
                          Enter your 6-digit BISU student ID number. You will use this to log in.
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="courseId"
                          style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--color-info)", fontWeight: "600" }}
                        >
                          <GraduationCap size={16} color="#1e40af" />
                          Course / Program
                          <span style={{ color: "var(--color-danger)", marginLeft: "2px" }}>*</span>
                        </label>
                        <select
                          id="courseId"
                          name="courseId"
                          value={formData.courseId}
                          onChange={handleChange}
                          required={formData.userType === "student"}
                          disabled={loading}
                          style={{
                            background: "var(--color-surface)",
                            border: "1.5px solid #93c5fd",
                            width: "100%",
                            padding: "10px 12px",
                            borderRadius: "8px",
                            fontSize: "0.95rem",
                            color: "var(--color-info)",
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
                        background: "linear-gradient(135deg, var(--color-success-surface) 0%, #f0fdfa 100%)",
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
                          style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--color-success)", fontWeight: "600" }}
                        >
                          <Building2 size={16} color="#166534" />
                          Department / Office
                          <span style={{ color: "var(--color-danger)", marginLeft: "2px" }}>*</span>
                        </label>
                        <select
                          id="department"
                          name="department"
                          value={formData.department}
                          onChange={handleChange}
                          required={formData.userType === "faculty"}
                          disabled={loading}
                          style={{ background: "var(--color-surface)", border: "1.5px solid #86efac", width: "100%", padding: "10px 12px", borderRadius: "8px", fontSize: "0.95rem" }}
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
                          style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--color-success)", fontWeight: "600" }}
                        >
                          <BadgeCheck size={16} color="#166534" />
                          Employee ID
                          <span style={{ color: "var(--color-danger)", marginLeft: "2px" }}>*</span>
                        </label>
                        <input
                          type="text"
                          id="employeeId"
                          name="employeeId"
                          value={formData.employeeId}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                            setFormData({ ...formData, employeeId: val });
                          }}
                          placeholder="e.g. 123456"
                          required={formData.userType === "faculty"}
                          disabled={loading}
                          maxLength={6}
                          style={{ background: "var(--color-surface)", border: "1.5px solid #86efac", letterSpacing: "0.15em", fontWeight: "600" }}
                        />
                         <p style={{ margin: "6px 0 0", fontSize: "0.78rem", color: "var(--color-success)", display: "flex", alignItems: "center", gap: "4px" }}>
                          <svg width="13" height="13" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M10 0C4.48 0 0 4.48 0 10s4.48 10 10 10 10-4.48 10-10S15.52 0 10 0zm1 15H9v-2h2v2zm0-4H9V5h2v6z"/>
                          </svg>
                          Enter your 6-digit Employee ID. You will use this to log in.
                        </p>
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
              </>
            ) : (
              // Verification View
              <>
                <div className="auth-header">
                  <h1>Verify Email</h1>
                  <p>Check your inbox for the verification code</p>
                </div>

                <form onSubmit={handleVerifyEmail} className="auth-form">
                  {error && (
                    <div className="error-message">
                      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                        <path d="M10 0C4.48 0 0 4.48 0 10C0 15.52 4.48 20 10 20C15.52 20 20 15.52 20 10C20 4.48 15.52 0 10 0ZM11 15H9V13H11V15ZM11 11H9V5H11V11Z" fill="var(--color-danger)" />
                      </svg>
                      {error}
                    </div>
                  )}

                  <div className="form-group" style={{ textAlign: 'center' }}>
                    <div style={{
                      backgroundColor: "var(--color-info-surface)",
                      padding: '16px', 
                      borderRadius: '8px', 
                      marginBottom: '24px'
                    }}>
                      <Mail size={32} color="#3b82f6" style={{ margin: '0 auto 12px' }} />
                      <p style={{ margin: 0, color: "var(--color-info)", fontSize: '0.95rem' }}>
                        We sent a 6-digit code to:<br/>
                        <strong>{formData.email}</strong>
                      </p>
                    </div>

                    <label htmlFor="verificationCode" style={{ textAlign: 'left' }}>Verification Code</label>
                    <input
                      type="text" 
                      id="verificationCode" 
                      value={verificationCode} 
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                        setVerificationCode(val);
                        if (error) setError("");
                      }}
                      placeholder="Enter 6-digit code" 
                      required 
                      disabled={loading}
                      maxLength={6}
                      style={{ 
                        textAlign: 'center', 
                        letterSpacing: '0.5em', 
                        fontSize: '1.2rem', 
                        fontWeight: 'bold' 
                      }}
                    />
                  </div>

                  <button
                    type="submit"
                    className={`auth-button ${loading ? "loading" : ""}`}
                    disabled={loading || verificationCode.length !== 6}
                  >
                    {loading ? "Verifying..." : "Verify & Continue"}
                  </button>

                  <div className="auth-footer" style={{ marginTop: '20px' }}>
                    <p>
                       Didn&apos;t receive the code?{" "}
                      <button 
                        type="button" 
                        onClick={handleResendCode}
                        disabled={loading}
                        className="toggle-link"
                        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                      >
                        Resend Code
                      </button>
                    </p>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
}
