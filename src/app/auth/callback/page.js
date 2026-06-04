"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function AuthCallback() {
  const router = useRouter();
  const [status, setStatus] = useState("Authenticating with Google...");

  useEffect(() => {
    const handleGoogleCallback = async () => {
      try {
        // Wait for Supabase client to process the URL fragments and get the session
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          throw error;
        }

        if (!session) {
          // Sometimes getSession takes a moment to initialize from URL on slow devices.
          // supabase.auth.onAuthStateChange will catch it if it's delayed.
          return;
        }

        setStatus("Syncing profile...");

        // Send the Google user details to our custom backend to sync with the 'users' table
        const res = await fetch("/api/auth/google-sync", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session.access_token}`
          }
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.message || "Failed to sync profile");
        }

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
        }));

        setStatus("Success! Redirecting...");

        // Redirect admin/staff to Overview, others to Home
        if (data.role === "admin" || data.role === "staff") {
          window.location.href = "/dashboard?tab=Overview";
        } else {
          window.location.href = "/dashboard?tab=Home";
        }

      } catch (err) {
        console.error("Callback error:", err);
        setStatus(`Authentication failed: ${err.message}`);
        setTimeout(() => {
          router.push("/signin");
        }, 3000);
      }
    };

    // Attempt immediately in case session is ready
    handleGoogleCallback();

    // Listen for state change in case it's delayed
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) {
        handleGoogleCallback();
      }
    });

    return () => {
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
      backgroundColor: '#f8fafc',
      fontFamily: 'system-ui, sans-serif'
    }}>
      <div className="spinner" style={{
        width: '40px',
        height: '40px',
        border: '4px solid #e2e8f0',
        borderTop: '4px solid #667eea',
        borderRadius: '50%',
        animation: 'spin 1s linear infinite',
        marginBottom: '20px'
      }}></div>
      <h2 style={{ color: '#1e293b', fontSize: '18px', fontWeight: '600' }}>{status}</h2>
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
      `}} />
    </div>
  );
}
