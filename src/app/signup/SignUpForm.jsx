"use client";
import { appFetch } from "@/lib/clientAuth";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronDown, Mail } from "lucide-react";
import "../globals.css";
import { supabase } from "@/lib/supabase";
import { FormField, OptionalNameFields, PasswordInput } from "./SignupFormFields";
import "./signup.styles.css";

export default function SignUp({ externalOnly = false, onSwitchPage, onEmailChange, switchEmail = "" }) {
  const router = useRouter();
  const [formData, setFormData] = useState({
    fname: "",
    mname: "",
    lname: "",
    ext: "",
    email: "",
    username: "",
    password: "",
    userType: externalOnly ? "external" : "student",
    studentId: "",
    courseId: "",
    department: "",
    employeeId: "",
  });
  const [coursesList, setCoursesList] = useState([]);
  const [departmentsList, setDepartmentsList] = useState([]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const email = params.get("email");
    if (email) {
      setFormData((current) => ({ ...current, email }));
      onEmailChange?.(email);
    }
    if (params.get("notice") === "no-account") {
      setError("No account found. Please register first.");
    }
  }, [onEmailChange]);

  useEffect(() => {
    if (switchEmail) {
      setFormData((current) => ({ ...current, email: switchEmail }));
    }
  }, [switchEmail]);

  useEffect(() => {
    if (externalOnly) return;
    async function fetchLookups() {
      const [coursesRes, deptsRes] = await Promise.all([
        supabase.from("courses").select("course_id, course_name, college").order("college"),
        supabase.from("departments").select("department_id, department_name").order("department_name"),
      ]);
      if (coursesRes.data) setCoursesList(coursesRes.data);
      if (deptsRes.data) setDepartmentsList(deptsRes.data);
    }
    fetchLookups();
  }, [externalOnly]);

  const [error, setError] = useState("");
  const [focusedField, setFocusedField] = useState("");
  const [loading, setLoading] = useState(false);
  const [bisuEmailModalOpen, setBisuEmailModalOpen] = useState(false);

  // Verification state
  const [verificationMode, setVerificationMode] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationToken, setVerificationToken] = useState("");

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (e.target.name === "email") onEmailChange?.(e.target.value);
    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (
      !externalOnly &&
      ["student", "faculty"].includes(formData.userType) &&
      !/^[^@\s]+@bisu\.edu\.ph$/i.test(formData.email.trim())
    ) {
      setBisuEmailModalOpen(true);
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
      const res = await appFetch(`/api/auth/signup/${formData.userType}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fname: formData.fname,
          mname: formData.mname,
          lname: formData.lname,
          ext: formData.ext,
          email: formData.email,
          password: formData.password,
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
          <div className="auth-card compact-signup-card">
            <div className="auth-card-accent"></div>

            {!verificationMode ? (
              <>
                <div className="auth-header compact-signup-header">
                  <h1>{externalOnly ? "Create an account" : "Create your BISU account"}</h1>
                  <p>{externalOnly ? "We'll send a code to verify your email." : "You'll log in with your student ID."}</p>
                </div>

                <form onSubmit={handleSubmit} className="auth-form compact-signup-form">
                  {error && (
                    <div className="error-message" role="alert">
                      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                        <path d="M10 0C4.48 0 0 4.48 0 10C0 15.52 4.48 20 10 20ZM11 15H9V13H11V15ZM11 11H9V5H11V11Z" fill="var(--color-danger)" />
                      </svg>
                      {error}
                    </div>
                  )}

                  {!externalOnly && (
                    <div className="signup-account-type" role="group" aria-label="BISU account type">
                      {['student', 'faculty'].map((type) => (
                        <button
                          key={type}
                          type="button"
                          className={formData.userType === type ? "is-active" : ""}
                          aria-pressed={formData.userType === type}
                          onClick={() => {
                            setFormData((current) => ({ ...current, userType: type }));
                            setError("");
                          }}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  )}

                  {!externalOnly && formData.userType === "student" && (
                    <div className="signup-field-pair signup-student-row">
                      <FormField
                        id="studentId"
                        label="Student ID"
                        helper="6-digit ID number"
                        error={error.includes("Student ID") ? error : ""}
                        focused={focusedField === "studentId"}
                        onFocus={() => setFocusedField("studentId")}
                        onBlur={() => setFocusedField((current) => current === "studentId" ? "" : current)}
                      >
                        <input
                          id="studentId"
                          name="studentId"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={formData.studentId}
                          onChange={(event) => {
                            const studentId = event.target.value.replace(/\D/g, "").slice(0, 6);
                            setFormData((current) => ({ ...current, studentId }));
                            if (error) setError("");
                          }}
                          placeholder="637212"
                          className="signup-student-id"
                          required
                          disabled={loading}
                        />
                      </FormField>

                      <div className="signup-select-wrap">
                        <FormField
                          id="courseId"
                          label="Course / Program"
                          focused={focusedField === "courseId"}
                          onFocus={() => setFocusedField("courseId")}
                          onBlur={() => setFocusedField((current) => current === "courseId" ? "" : current)}
                        >
                          <select
                            id="courseId"
                            name="courseId"
                            value={formData.courseId}
                            onChange={handleChange}
                            required
                            disabled={loading}
                            className="signup-select"
                          >
                            <option value="">Select course</option>
                            {(() => {
                              const grouped = {};
                              coursesList.forEach((course) => {
                                if (!grouped[course.college]) grouped[course.college] = [];
                                grouped[course.college].push(course);
                              });
                              return Object.entries(grouped).map(([college, courses]) => (
                                <optgroup key={college} label={college}>
                                  {courses.map((course) => (
                                    <option key={course.course_id} value={course.course_id}>{course.course_name}</option>
                                  ))}
                                </optgroup>
                              ));
                            })()}
                          </select>
                        </FormField>
                        <ChevronDown className="signup-select-chevron" size={16} aria-hidden="true" />
                      </div>
                    </div>
                  )}

                  <div className="signup-field-pair">
                    <FormField id="fname" label="First name">
                      <input id="fname" name="fname" value={formData.fname} onChange={handleChange} placeholder="Juan" required disabled={loading} />
                    </FormField>
                    <FormField id="lname" label="Last name">
                      <input id="lname" name="lname" value={formData.lname} onChange={handleChange} placeholder="Dela Cruz" required disabled={loading} />
                    </FormField>
                  </div>

                  <OptionalNameFields
                    formData={formData}
                    onChange={handleChange}
                    disabled={loading}
                    focusedField={focusedField}
                    onFocus={setFocusedField}
                    onBlur={(name) => setFocusedField((current) => current === name ? "" : current)}
                  />

                  {!externalOnly && formData.userType === "faculty" && (
                    <div className="signup-field-pair">
                      <FormField id="department" label="Department / Office">
                        <select id="department" name="department" value={formData.department} onChange={handleChange} required disabled={loading} className="signup-select">
                          <option value="">Select department</option>
                          {departmentsList.map((department) => (
                            <option key={department.department_id} value={department.department_name}>{department.department_name}</option>
                          ))}
                        </select>
                      </FormField>
                      <FormField
                        id="employeeId"
                        label="Employee ID"
                        helper="6-digit employee ID"
                        error={error.includes("Employee ID") ? error : ""}
                        focused={focusedField === "employeeId"}
                        onFocus={() => setFocusedField("employeeId")}
                        onBlur={() => setFocusedField((current) => current === "employeeId" ? "" : current)}
                      >
                        <input
                          id="employeeId"
                          name="employeeId"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={formData.employeeId}
                          onChange={(event) => {
                            const employeeId = event.target.value.replace(/\D/g, "").slice(0, 6);
                            setFormData((current) => ({ ...current, employeeId }));
                            if (error) setError("");
                          }}
                          placeholder="123456"
                          required
                          disabled={loading}
                        />
                      </FormField>
                    </div>
                  )}

                  <FormField
                    id="email"
                    label="Email"
                    helper="Use an email you can access; we'll send a verification code."
                    error={error.toLowerCase().includes("email") ? error : ""}
                    focused={focusedField === "email"}
                    onFocus={() => setFocusedField("email")}
                    onBlur={() => setFocusedField((current) => current === "email" ? "" : current)}
                  >
                    <input id="email" name="email" type="email" value={formData.email} onChange={handleChange} placeholder="you@example.com" required disabled={loading} />
                  </FormField>

                  {externalOnly && (
                    <FormField
                      id="username"
                      label="Username"
                      helper="At least 4 letters or numbers. You will use this to log in."
                      error={error.includes("Username") ? error : ""}
                      focused={focusedField === "username"}
                      onFocus={() => setFocusedField("username")}
                      onBlur={() => setFocusedField((current) => current === "username" ? "" : current)}
                    >
                      <input id="username" name="username" value={formData.username} onChange={handleChange} placeholder="Choose a username" required disabled={loading} />
                    </FormField>
                  )}

                  <PasswordInput
                    value={formData.password}
                    onChange={handleChange}
                    disabled={loading}
                    focused={focusedField === "password"}
                    onFocus={() => setFocusedField("password")}
                    onBlur={() => setFocusedField((current) => current === "password" ? "" : current)}
                    error={error.toLowerCase().includes("password") ? error : ""}
                  />

                  <button type="submit" className={`auth-button compact-signup-submit ${loading ? "loading" : ""}`} disabled={loading}>
                    {loading ? "Creating account..." : "Create account"}
                  </button>

                  <div className="auth-footer compact-signup-footer">
                    <p>Already have an account? <Link href="/signin" className="toggle-link">Sign in</Link></p>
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
      {bisuEmailModalOpen && (
        <div
          role="presentation"
          onClick={() => setBisuEmailModalOpen(false)}
          style={{
            position: "fixed", inset: 0, zIndex: 2000, display: "grid",
            placeItems: "center", padding: 20, background: "rgba(0,0,0,.55)",
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="bisu-email-modal-title"
            onClick={(event) => event.stopPropagation()}
            style={{
              width: "min(100%, 420px)", padding: 24, borderRadius: 12,
              background: "var(--color-surface)", color: "var(--color-text)",
              boxShadow: "0 20px 50px rgba(0,0,0,.25)",
            }}
          >
            <h2 id="bisu-email-modal-title" style={{ marginTop: 0 }}>BISU email required</h2>
            <p>If you are an external customer, click the External button.</p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button type="button" className="auth-button" onClick={() => setBisuEmailModalOpen(false)}>
                Close
              </button>
              <button
                type="button"
                className="auth-button"
                onClick={() => {
                  setBisuEmailModalOpen(false);
                  onSwitchPage?.("external", formData.email);
                }}
              >
                External
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
