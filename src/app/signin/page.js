"use client";
import { appFetch } from "@/lib/clientAuth";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import CartSidebar from "@/components/cart-sidebar";
import { supabase } from "@/lib/supabase";
import { authHeaders } from "@/lib/clientAuth";
import { Eye, EyeOff } from "lucide-react";
import "../globals.css";

function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const verifiedParam = searchParams.get("verified");
  const pendingParam = searchParams.get("pending");

  const [activeTab, setActiveTab] = useState("campus"); // "campus" | "external"
  const [formData, setFormData] = useState({ identifier: "", password: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(
    pendingParam
      ? "Registration complete! Your account is pending administrator approval. You will receive an email notification once your account has been approved."
      : verifiedParam
        ? "Email verified successfully! You can now sign in."
        : ""
  );
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [view, setView] = useState("signin"); // "signin" | "forgot_password" | "verify_email"
  const [otpEmail, setOtpEmail] = useState("");
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showReservationSuccessModal, setShowReservationSuccessModal] = useState(false);
  const [reservationSuccessData, setReservationSuccessData] = useState(null);
  const [showIncompleteProfileModal, setShowIncompleteProfileModal] = useState(false);

  // Verification state for login interception
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationEmail, setVerificationEmail] = useState("");
  const [verificationToken, setVerificationToken] = useState("");

  useEffect(() => {
    const savedCart = localStorage.getItem("pendingOrder");
    if (savedCart) {
      try { setCart(JSON.parse(savedCart)); } catch (e) {}
    }
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError("");
    if (success) setSuccess("");
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setFormData({ identifier: "", password: "" });
    setError("");
    setSuccess("");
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
    setLoading(true);
    setError("");
    setSuccess("");

    if (activeTab === "campus" && !/^\d{6}$/.test(formData.identifier)) {
      setError("ID Number must be exactly 6 digits.");
      setLoading(false);
      return;
    }

    try {
      const res = await appFetch("/api/auth/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: formData.identifier,
          password: formData.password,
          loginType: activeTab
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.requiresVerification) {
          // Send verification code first
          const verifyRes = await appFetch("/api/auth/resend-verification", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: data.email })
          });
          
          if (verifyRes.ok) {
            const verifyData = await verifyRes.json();
            setVerificationToken(verifyData.verificationToken);
            setVerificationEmail(data.email);
            setView("verify_email");
            setError("");
          } else {
             setError(data.message || "Verification required, but failed to send code.");
          }
        } else {
          setError(data.message || "Invalid credentials");
        }
        setLoading(false);
        return;
      }

      localStorage.setItem("token", data.token);
      localStorage.setItem("userRole", data.role);
      localStorage.setItem("user_id", data.user?.id || "");
      localStorage.setItem("user", JSON.stringify({
        user_id: data.user?.id,
        id:      data.user?.id,
        fullname: data.user?.fullname,
        name:    data.user?.fullname,
        email:   data.user?.email,
        role:    data.role,
        user_role_id: data.user?.user_role_id,
        ...(data.role === "student" ? { student_id: data.user?.student_id || null } : {}),
        ...(data.role === "faculty" ? {
          department: data.user?.department || null,
          employee_id: data.user?.employee_id || null,
        } : {}),
        contact_number: data.user?.contact_number || null,
        address: data.user?.address || null,
      }));

      // Check for pending reservation
      const pendingRes = localStorage.getItem("pending_reservation");
      if (pendingRes) {
        try {
          const resData = JSON.parse(pendingRes);
          const address = data.user?.address;
          const contact = data.user?.contact_number;
          
          if (address && address.trim() !== '' && contact && contact.trim() !== '') {
             const reservationPayload = {
               user_id: data.user?.id,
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
               setLoading(false);
               return; 
             }
          } else {
             setShowIncompleteProfileModal(true);
             setLoading(false);
             return;
          }
        } catch(e) {}
      }

      router.refresh();

      if (data.role === "admin" || data.role === "staff") {
        router.push("/dashboard?tab=Overview");
      } else {
        router.push("/dashboard?tab=Home");
      }

    } catch (err) {
      setError("Connection Error. Please try again.");
    } finally {
      if (!showReservationSuccessModal && !showIncompleteProfileModal && view === "signin") {
        setLoading(false);
      }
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
        setLoading(false);
        return;
      }

      setSuccess("Email verified successfully! You can now sign in.");
      setView("signin");
      // Don't clear form data so they can just click sign in immediately

    } catch (err) {
      setError("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    
    try {
      const res = await appFetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpEmail }),
      });

      const data = await res.json();

      if (!res.ok || data.success === false) {
        setError(data.message || "Failed to request OTP.");
        setLoading(false);
        return;
      }

      setLoading(false);
      setShowSuccessModal(true);
    } catch (err) {
      setError("Connection Error. Please try again.");
      setLoading(false);
    }
  };

  const totalItemsCount = cart.reduce((total, item) => total + item.qty, 0);

  return (
    <>
      <Navbar cartCount={totalItemsCount} onCartClick={() => setIsCartOpen(true)} />

      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-card">
            <div className="auth-card-accent"></div>
            
            {view === "signin" ? (
              <>
                <div className="auth-header">
                  <h1>Sign In</h1>
                  <p>Access your account to order</p>
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                    {[
                      { id: 'campus', label: 'Student / Faculty' },
                      { id: 'external', label: 'External' }
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleTabChange(tab.id)}
                        style={{
                          flex: 1,
                          padding: '10px 4px',
                          border: `2px solid ${activeTab === tab.id || (activeTab === 'student' && tab.id === 'campus') ? '#3b82f6' : "var(--color-border)"}`,
                          background: activeTab === tab.id || (activeTab === 'student' && tab.id === 'campus') ? "var(--color-info-surface)" : "var(--color-surface)",
                          color: activeTab === tab.id || (activeTab === 'student' && tab.id === 'campus') ? "var(--color-info)" : "var(--color-text-muted)",
                          borderRadius: '8px',
                          fontWeight: '600',
                          fontSize: '0.9rem',
                          cursor: 'pointer',
                          transition: 'all 0.2s'
                        }}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="auth-form">
                  {error && (
                    <div className="error-message">
                      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                        <path d="M10 0C4.48 0 0 4.48 0 10C0 15.52 4.48 20 10 20C15.52 20 20 15.52 20 10C20 4.48 15.52 0 10 0ZM11 15H9V13H11V15ZM11 11H9V5H11V11Z" fill="var(--color-danger)" />
                      </svg>
                      <span>{error}</span>
                    </div>
                  )}

                  {success && (
                    <div className="success-message" style={{ 
                      background: pendingParam ? "var(--color-warning-surface)" : "var(--color-success-surface)",
                      color: pendingParam ? "var(--color-warning)" : "var(--color-success)",
                      border: pendingParam ? '1px solid #fcd34d' : '1px solid #a7f3d0',
                      padding: '14px', 
                      borderRadius: '8px', 
                      display: 'flex', 
                      alignItems: 'flex-start', 
                      gap: '10px', 
                      marginBottom: '16px',
                      fontSize: '0.88rem',
                      lineHeight: '1.5'
                    }}>
                      {pendingParam ? (
                        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" style={{ flexShrink: 0, marginTop: '2px' }}>
                          <path d="M10 0C4.48 0 0 4.48 0 10C0 15.52 4.48 20 10 20C15.52 20 20 15.52 20 10C20 4.48 15.52 0 10 0ZM11 15H9V9H11V15ZM11 7H9V5H11V7Z" fill="#f59e0b" />
                        </svg>
                      ) : (
                        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" style={{ flexShrink: 0, marginTop: '2px' }}>
                          <path d="M10 0C4.48 0 0 4.48 0 10C0 15.52 4.48 20 10 20C15.52 20 20 15.52 20 10C20 4.48 15.52 0 10 0ZM8 15L3 10L4.41 8.59L8 12.17L15.59 4.58L17 6L8 15Z" fill="var(--color-success)" />
                        </svg>
                      )}
                      <span>{success}</span>
                    </div>
                  )}

                  <div className="form-group">
                    <label htmlFor="identifier">
                      {activeTab === "external" ? "Username" : "ID Number"}
                    </label>
                    <input
                      type="text" id="identifier" name="identifier"
                      value={formData.identifier} onChange={handleChange}
                      placeholder={
                        activeTab === "external" ? "Enter your username" : "e.g. 637212 or 123456"
                      } 
                      required disabled={loading}
                      maxLength={activeTab === "external" ? 50 : 6}
                    />
                  </div>

                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label htmlFor="password">Password</label>
                      <button 
                        type="button" 
                        onClick={() => setView("forgot_password")} 
                        className="toggle-link"
                        style={{ background: 'none', border: 'none', padding: 0, fontSize: '0.875rem', cursor: 'pointer' }}
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div style={{ position: "relative" }}>
                      <input
                        type={showPassword ? "text" : "password"} id="password" name="password"
                        value={formData.password} onChange={handleChange}
                        placeholder="••••••••" required disabled={loading}
                        style={{ paddingRight: "48px" }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        aria-pressed={showPassword}
                        disabled={loading}
                        style={{
                          position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)",
                          display: "grid", placeItems: "center", padding: "6px", border: 0,
                          background: "transparent", color: "var(--color-text-muted)", cursor: "pointer",
                        }}
                      >
                        {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className={`auth-button ${loading ? "loading" : ""}`}
                    disabled={loading}
                  >
                    {loading ? "Signing in..." : "Sign In"}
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
                       Don&apos;t have an account?{" "}
                      <Link href="/signup/external" className="toggle-link">Register</Link>
                    </p>
                  </div>
                </form>
              </>
            ) : view === "verify_email" ? (
              // Verification View (intercepted during sign in)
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
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--color-info)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ margin: '0 auto 12px' }}>
                        <rect x="2" y="4" width="20" height="16" rx="2" ry="2"></rect>
                        <polyline points="2 4 12 14 22 4"></polyline>
                      </svg>
                      <p style={{ margin: 0, color: "var(--color-info)", fontSize: '0.95rem' }}>
                        We sent a 6-digit code to:<br/>
                        <strong>{verificationEmail}</strong>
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
                      Back to{" "}
                      <button 
                        type="button" 
                        onClick={() => {
                          setView("signin");
                          setVerificationCode("");
                          setError("");
                        }}
                        disabled={loading}
                        className="toggle-link"
                        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                      >
                        Sign In
                      </button>
                    </p>
                  </div>
                </form>
              </>
            ) : (
              // Forgot Password View
              <>
                <div className="auth-header">
                  <h1>Forgot Password</h1>
                  <p>Enter your email to request an OTP</p>
                </div>

                <form onSubmit={handleRequestOtp} className="auth-form">
                  <div className="form-group">
                    <label htmlFor="otpEmail">Email Address</label>
                    <input
                      type="email" id="otpEmail" name="otpEmail"
                      value={otpEmail} onChange={(e) => setOtpEmail(e.target.value)}
                      placeholder="you@example.com" required disabled={loading}
                    />
                  </div>

                  <button
                    type="submit"
                    className={`auth-button ${loading ? "loading" : ""}`}
                    disabled={loading}
                  >
                    {loading ? "Requesting..." : "Request OTP"}
                  </button>

                  <div className="auth-footer" style={{ marginTop: '1.5rem' }}>
                    <p>
                      Remember your password?{" "}
                      <button 
                        type="button" 
                        onClick={() => setView("signin")}
                        className="toggle-link"
                        style={{ background: 'none', border: 'none', padding: 0, fontSize: '0.875rem', cursor: 'pointer' }}
                      >
                        Sign In
                      </button>
                    </p>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>

      {showSuccessModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
          backgroundColor: 'rgba(0, 0, 0, 0.5)', backdropFilter: 'blur(4px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000,
          animation: 'fadeIn 0.3s ease-out'
        }}>
          <div style={{
            backgroundColor: "var(--color-surface)", padding: '2rem', borderRadius: '1rem',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            maxWidth: '400px', width: '90%', textAlign: 'center',
            transform: 'scale(1)', animation: 'slideUp 0.3s ease-out'
          }}>
            <div style={{
              width: '60px', height: '60px', borderRadius: '50%', backgroundColor: "var(--color-success-surface)",
              display: 'flex', justifyContent: 'center', alignItems: 'center', margin: '0 auto 1.5rem'
            }}>
              <svg width="30" height="30" fill="none" viewBox="0 0 24 24" stroke="var(--color-success)" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem', color: "var(--color-text)", fontWeight: 'bold' }}>
              Request Sent Successfully!
            </h3>
            <p style={{ color: "var(--color-text-muted)", lineHeight: '1.5', margin: '0 0 1.5rem', fontSize: '0.95rem' }}>
              Please check your <strong>Gmail inbox</strong> as well as your <strong>Spam folder</strong> for your new password. Our admin is currently processing your request.
            </p>
            <button
              onClick={() => {
                setShowSuccessModal(false);
                setView("signin");
                setOtpEmail("");
              }}
              style={{
                width: '100%', padding: '0.75rem', backgroundColor: '#4F46E5', color: 'white',
                border: 'none', borderRadius: '0.5rem', fontSize: '1rem', fontWeight: '500',
                cursor: 'pointer', transition: 'background-color 0.2s'
              }}
              onMouseOver={(e) => e.target.style.backgroundColor = '#4338CA'}
              onMouseOut={(e) => e.target.style.backgroundColor = '#4F46E5'}
            >
              Okay, I Understand
            </button>
          </div>
        </div>
      )}

      {/* Reservation Success Modal */}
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
              Your reservation for <strong>{reservationSuccessData?.title || 'the item'}</strong> has been successfully placed. Wait for approval in your dashboard!
            </p>
            <button
              onClick={() => {
                setShowReservationSuccessModal(false);
                const role = localStorage.getItem("userRole") || "student";
                if (role === "admin" || role === "staff") {
                  router.push("/dashboard?tab=Overview");
                } else {
                  router.push("/dashboard?tab=Home");
                }
              }}
              style={{
                width: '100%', padding: '0.75rem', backgroundColor: '#F59E0B', color: 'white',
                border: 'none', borderRadius: '0.5rem', fontSize: '1rem', fontWeight: 'bold',
                cursor: 'pointer', transition: 'background-color 0.2s', boxShadow: '0 4px 6px rgba(245, 158, 11, 0.2)'
              }}
              onMouseOver={(e) => e.target.style.backgroundColor = '#D97706'}
              onMouseOut={(e) => e.target.style.backgroundColor = '#F59E0B'}
            >
              Continue to Dashboard
            </button>
          </div>
        </div>
      )}

      {/* Incomplete Profile Modal for Reservation */}
      {showIncompleteProfileModal && (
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
               width: '64px', height: '64px', borderRadius: '50%', backgroundColor: "var(--color-warning-surface)",
               display: 'flex', justifyContent: 'center', alignItems: 'center', margin: '0 auto 1.5rem',
               color: "var(--color-warning)"
            }}>
              <svg width="32" height="32" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                 <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem', color: "var(--color-text)", fontWeight: 'bold' }}>
              We Need More Info!
            </h3>
            <p style={{ color: "var(--color-text-muted)", lineHeight: '1.5', margin: '0 0 1.5rem', fontSize: '0.95rem' }}>
               Please fill up your complete contact information and address before we can process your reservation. We&apos;ll direct you to the Settings page now.
            </p>
            <button
              onClick={() => {
                setShowIncompleteProfileModal(false);
                router.push("/dashboard?openSettings=true");
              }}
              style={{
                width: '100%', padding: '0.75rem', backgroundColor: '#F59E0B', color: 'white',
                border: 'none', borderRadius: '0.5rem', fontSize: '1rem', fontWeight: 'bold',
                cursor: 'pointer', transition: 'background-color 0.2s', boxShadow: '0 4px 6px rgba(245, 158, 11, 0.2)'
              }}
              onMouseOver={(e) => e.target.style.backgroundColor = '#D97706'}
              onMouseOut={(e) => e.target.style.backgroundColor = '#F59E0B'}
            >
              Okay
            </button>
          </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
      `}} />

      <Footer />
      <CartSidebar
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateCart={(updatedCart) => {
          setCart(updatedCart);
          localStorage.setItem("pendingOrder", JSON.stringify(updatedCart));
        }}
      />
    </>
  );
}

export default function SignIn() {
  return (
    <Suspense fallback={<div>Loading sign in...</div>}>
      <SignInContent />
    </Suspense>
  );
}
