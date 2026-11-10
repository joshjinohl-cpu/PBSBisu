"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import SignUpForm from "./SignUpForm";

export default function SignupFlipShell() {
  const pathname = usePathname();
  const router = useRouter();
  const isExternal = pathname.endsWith("/external");
  const [switchEmail, setSwitchEmail] = useState("");
  const [cardHeight, setCardHeight] = useState(null);
  const [hasSwitchedPages, setHasSwitchedPages] = useState(false);
  const [flipEnabled, setFlipEnabled] = useState(false);
  const bisuFaceRef = useRef(null);
  const externalFaceRef = useRef(null);
  const flipTimeoutRef = useRef(null);

  const measureActiveFace = useCallback(() => {
    const activeFace = isExternal ? externalFaceRef.current : bisuFaceRef.current;
    if (activeFace) setCardHeight(activeFace.scrollHeight);
  }, [isExternal]);

  useEffect(() => {
    const activeFace = isExternal ? externalFaceRef.current : bisuFaceRef.current;
    if (!activeFace) return undefined;

    measureActiveFace();
    const observer = new ResizeObserver(measureActiveFace);
    observer.observe(activeFace);
    return () => observer.disconnect();
  }, [isExternal, measureActiveFace]);

  useEffect(() => () => clearTimeout(flipTimeoutRef.current), []);

  const switchPage = (target, email = "") => {
    const nextIsExternal = target === "external";
    const params = new URLSearchParams(window.location.search);
    clearTimeout(flipTimeoutRef.current);
    setFlipEnabled(true);
    setHasSwitchedPages(true);
    if (email) {
      params.set("email", email);
      setSwitchEmail(email);
    }

    const nextPath = nextIsExternal ? "/signup/external" : "/signup";
    const query = params.toString();
    router.push(query ? `${nextPath}?${query}` : nextPath, { scroll: false });
    flipTimeoutRef.current = setTimeout(() => setFlipEnabled(false), 900);
  };

  const switcher = (mobile = false) => (
    <button
      type="button"
      className={`signup-switcher ${mobile ? "signup-switcher-mobile" : "signup-switcher-desktop"} ${isExternal ? "is-external" : ""}`}
      onClick={() => switchPage(isExternal ? "bisu" : "external", switchEmail)}
      aria-label={isExternal ? "Go to BISU Student or Faculty Sign-Up Page" : "Go to External Customer Page"}
    >
      {isExternal ? (
        <>
          <ArrowLeft size={19} aria-hidden="true" />
          <span>BISU Student / Faculty</span>
        </>
      ) : (
        <>
          <span>External Customer</span>
          <ArrowRight size={19} aria-hidden="true" />
        </>
      )}
    </button>
  );

  return (
    <>
      <Navbar />
      <main className="auth-page signup-auth-page">
        <div className="signup-flip-stage">
          {switcher()}
          {switcher(true)}
          <div
            className="signup-card-shell"
            style={cardHeight ? { height: `${cardHeight}px` } : undefined}
          >
            <div
              className={`signup-card-flipper ${isExternal ? "is-external" : ""} ${flipEnabled ? "is-animating" : ""}`}
              onTransitionEnd={(event) => {
                if (event.target === event.currentTarget && event.propertyName === "transform") {
                  clearTimeout(flipTimeoutRef.current);
                  setFlipEnabled(false);
                }
              }}
            >
              {(hasSwitchedPages || !isExternal) && (
                <div
                  ref={bisuFaceRef}
                  className={`signup-card-face signup-card-face-bisu ${!isExternal ? "is-active" : ""}`}
                  inert={isExternal}
                >
                  <SignUpForm
                    onSwitchPage={switchPage}
                    onEmailChange={setSwitchEmail}
                    switchEmail={switchEmail}
                  />
                </div>
              )}
              {(hasSwitchedPages || isExternal) && (
                <div
                  ref={externalFaceRef}
                  className={`signup-card-face signup-card-face-external ${isExternal ? "is-active" : ""}`}
                  inert={!isExternal}
                >
                  <SignUpForm
                    externalOnly
                    onSwitchPage={switchPage}
                    onEmailChange={setSwitchEmail}
                    switchEmail={switchEmail}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
