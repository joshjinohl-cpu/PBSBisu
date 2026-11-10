"use client";
import { appFetch } from "@/lib/clientAuth";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { authHeaders } from "@/lib/clientAuth";

export default function AuthCallback() {
  const router = useRouter();
  const [status, setStatus] = useState("Authenticating with Google...");
  const [failure, setFailure] = useState("");
  const [showReservationSuccessModal, setShowReservationSuccessModal] = useState(false);
  const [reservationSuccessData, setReservationSuccessData] = useState(null);
  const [showIncompleteProfileModal, setShowIncompleteProfileModal] = useState(false);
  const processingRef = useRef(false);
  const completedRef = useRef(false);

  useEffect(() => {
    const handleGoogleCallback = async () => {
      if (processingRef.current || completedRef.current) return;

      const params = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.slice(1));
      const oauthError = params.get("error") || hashParams.get("error");
      if (oauthError) {
        completedRef.current = true;
        const description = params.get("error_description") || hashParams.get("error_description") || "";
        setFailure(
          oauthError === "access_denied" || /closed|cancel/i.test(description)
            ? "Google sign-in was cancelled or closed before it finished."
            : "Google sign-in could not be completed. Please try again."
        );
        setStatus("Google sign-in failed");
        return;
      }

      processingRef.current = true;
      try {
        // Wait for Supabase client to process the URL fragments and get the session
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          throw error;
        }

        if (!session) {
          return;
        }

        setStatus("Syncing profile...");

        // Send the Google user details to our custom backend to sync with the 'users' table
        const res = await appFetch("/api/auth/google-sync", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session.access_token}`
          }
        });

        const data = await res.json();

        if (!res.ok) {
          if (res.status === 404 && data.code === "NO_ACCOUNT") {
            completedRef.current = true;
            const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
            if (signOutError) console.error("Could not clear unregistered Google session:", signOutError);
            const email = data.email || session.user.email || "";
            const signupPath = /^[^@\s]+@bisu\.edu\.ph$/i.test(email)
              ? "/signup"
              : "/signup/external";
            router.replace(`${signupPath}?email=${encodeURIComponent(email)}&notice=no-account`);
            return;
          }
          throw new Error(data.message || "Failed to sync profile");
        }

        completedRef.current = true;
        // Successfully synced, save custom JWT and user info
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
                 setStatus("Reservation created! Please wait...");
                 return; // Skip normal redirect and let the modal handle it
               }
            } else {
               setShowIncompleteProfileModal(true);
               setStatus("Profile completing required...");
               return; // show modal instead of redirecting
            }
          } catch(e) {
            console.error("Failed to complete pending Google reservation:", e);
          }
        }

        setStatus("Success! Redirecting...");

        // Redirect admin/staff to Overview, others to Home
        if (data.role === "admin" || data.role === "staff") {
          window.location.href = "/dashboard?tab=Overview";
        } else {
          window.location.href = "/dashboard?tab=Home";
        }

      } catch (err) {
        console.error("Callback error:", err);
        completedRef.current = true;
        const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
        if (signOutError) console.error("Could not clear failed Google session:", signOutError);
        setStatus("Google sign-in failed");
        setFailure(
          err instanceof TypeError || /network|fetch/i.test(err.message || "")
            ? "A network error prevented Google sign-in. Please check your connection and try again."
            : err.message || "Google sign-in failed. Please try again."
        );
      } finally {
        processingRef.current = false;
      }
    };

    handleGoogleCallback();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) {
        handleGoogleCallback();
      }
    });

    const timeout = setTimeout(() => {
      if (!completedRef.current && !processingRef.current) {
        completedRef.current = true;
        setStatus("Google sign-in failed");
        setFailure("Google sign-in was not completed. Please try again.");
      }
    }, 15000);

    return () => {
      clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, [router]);

  return (
    <div style={{
      display: 'flex', 
      flexDirection: 'column', 
      alignItems: 'center', 
      justifyContent: 'center', 
      minHeight: '100vh',
      backgroundColor: "var(--color-surface-muted)",
      fontFamily: 'system-ui, sans-serif'
    }}>
      {!failure && <div className="spinner" style={{
        width: '40px',
        height: '40px',
        border: "4px solid var(--color-border)",
        borderTop: '4px solid #667eea',
        borderRadius: '50%',
        animation: 'spin 1s linear infinite',
        marginBottom: '20px'
      }}></div>}
      <h2 style={{ color: "var(--color-text)", fontSize: '18px', fontWeight: '600' }}>{status}</h2>
      {failure && (
        <div style={{ textAlign: "center", maxWidth: "420px", padding: "0 20px" }}>
          <p role="alert" style={{ color: "var(--color-danger)", lineHeight: 1.5 }}>{failure}</p>
          <Link href="/signin" className="toggle-link">Return to Sign In</Link>
        </div>
      )}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
      `}} />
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
                  window.location.href = "/dashboard?tab=Overview";
                } else {
                  window.location.href = "/dashboard?tab=Home";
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
                window.location.href = "/dashboard?openSettings=true";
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
    </div>
  );
}
