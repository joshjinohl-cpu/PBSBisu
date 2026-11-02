"use client";

import { useEffect, useState } from "react";
import { Download, X, Smartphone, Share } from "lucide-react";

const DISMISSED_KEY = "pbs-install-prompt-dismissed-v1";

export default function InstallAppPrompt() {
  const [prompt, setPrompt] = useState(null);
  const [show, setShow] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches
      || window.navigator.standalone === true;
    if (standalone) {
      setInstalled(true);
      return;
    }

    setIsIOS(/iphone|ipad|ipod/i.test(window.navigator.userAgent));
    const dismissed = Boolean(localStorage.getItem(DISMISSED_KEY));
    const timer = dismissed ? null : window.setTimeout(() => setShow(true), 1600);
    const captureInstallPrompt = event => {
      event.preventDefault();
      setPrompt(event);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setShow(false);
      localStorage.setItem(DISMISSED_KEY, "installed");
    };

    window.addEventListener("beforeinstallprompt", captureInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    const openInstallPrompt = () => setShow(true);
    window.addEventListener("pbs-open-install-prompt", openInstallPrompt);

    if ("serviceWorker" in navigator && window.location.protocol === "https:") {
      navigator.serviceWorker.register("/sw.js").catch(error => {
        console.error("PBS service worker registration failed:", error);
      });
    }

    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", captureInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
      window.removeEventListener("pbs-open-install-prompt", openInstallPrompt);
    };
  }, []);

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, "dismissed");
    setShow(false);
  };

  const install = async () => {
    if (!prompt || busy) return;
    setBusy(true);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice?.outcome === "accepted") {
        localStorage.setItem(DISMISSED_KEY, "installed");
        setShow(false);
      }
      setPrompt(null);
    } catch (error) {
      console.error("PBS app install prompt failed:", error);
    } finally {
      setBusy(false);
    }
  };

  if (!show || installed) return null;

  return (
    <div className="pbs-install-backdrop" role="presentation" onMouseDown={event => {
      if (event.target === event.currentTarget) dismiss();
    }}>
      <section className="pbs-install-modal" role="dialog" aria-modal="true" aria-labelledby="pbs-install-title">
        <button className="pbs-install-close" onClick={dismiss} aria-label="Close install prompt" type="button">
          <X size={18} />
        </button>
        <div className="pbs-install-icon"><Smartphone size={30} /></div>
        <p className="pbs-install-eyebrow">PBS BISU</p>
        <h2 id="pbs-install-title">Use PBS as an app</h2>
        <p className="pbs-install-copy">Install PBS or add it to your home screen for quick access anytime.</p>

        {prompt ? (
          <button className="pbs-install-primary" onClick={install} disabled={busy} type="button">
            <Download size={17} /> {busy ? "Opening…" : "Install App"}
          </button>
        ) : (
          <div className="pbs-install-help">
            {isIOS ? <Share size={17} /> : <Download size={17} />}
            <span>{isIOS
              ? <>Tap <strong>Share</strong>, then choose <strong>Add to Home Screen</strong>.</>
              : <>In Chrome, open the <strong>⋮</strong> menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</>}
            </span>
          </div>
        )}

        <button className="pbs-install-later" onClick={dismiss} type="button">Maybe later</button>
      </section>
      <style jsx>{`
        .pbs-install-backdrop { position: fixed; inset: 0; z-index: 10000; display: grid; place-items: center; padding: 20px; background: rgba(15, 23, 42, .58); backdrop-filter: blur(5px); animation: pbsFade .2s ease-out; }
        .pbs-install-modal { position: relative; width: min(100%, 410px); padding: 34px 30px 24px; border: 1px solid var(--color-border, #dbe4ef); border-radius: 22px; background: var(--color-surface, #fff); color: var(--color-text, #172b4d); text-align: center; box-shadow: 0 24px 80px rgba(0,0,0,.24); animation: pbsRise .25s ease-out; }
        .pbs-install-close { position: absolute; top: 13px; right: 13px; display: grid; place-items: center; width: 34px; height: 34px; border: 0; border-radius: 50%; color: var(--color-text-muted, #64748b); background: transparent; cursor: pointer; }
        .pbs-install-close:hover { background: var(--color-surface-muted, #f1f5f9); }
        .pbs-install-icon { display: grid; place-items: center; width: 66px; height: 66px; margin: 0 auto 16px; border-radius: 19px; color: #fff; background: linear-gradient(145deg, #10b981, #047857); box-shadow: 0 9px 22px rgba(5,150,105,.25); }
        .pbs-install-eyebrow { margin: 0 0 7px; color: var(--color-success, #047857); font-size: 11px; font-weight: 800; letter-spacing: .14em; }
        h2 { margin: 0; font-size: 23px; line-height: 1.25; font-weight: 800; }
        .pbs-install-copy { margin: 11px 0 22px; color: var(--color-text-muted, #64748b); font-size: 14px; line-height: 1.55; }
        .pbs-install-primary { display: flex; align-items: center; justify-content: center; gap: 9px; width: 100%; min-height: 48px; border: 0; border-radius: 12px; color: #fff; background: var(--color-success, #059669); font-weight: 750; cursor: pointer; }
        .pbs-install-primary:hover { filter: brightness(.95); }
        .pbs-install-primary:disabled { opacity: .7; cursor: wait; }
        .pbs-install-help { display: flex; align-items: flex-start; gap: 10px; padding: 13px; border: 1px solid var(--color-border, #dbe4ef); border-radius: 12px; color: var(--color-text-muted, #64748b); background: var(--color-surface-muted, #f8fafc); font-size: 13px; line-height: 1.5; text-align: left; }
        .pbs-install-help :global(svg) { flex: 0 0 auto; margin-top: 1px; color: var(--color-success, #059669); }
        .pbs-install-help strong { color: var(--color-text, #172b4d); }
        .pbs-install-later { margin-top: 14px; padding: 9px 14px; border: 0; color: var(--color-text-muted, #64748b); background: transparent; font-size: 13px; font-weight: 650; cursor: pointer; }
        @keyframes pbsFade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes pbsRise { from { opacity: 0; transform: translateY(10px) scale(.98) } to { opacity: 1; transform: translateY(0) scale(1) } }
        @media (max-width: 480px) { .pbs-install-modal { padding: 30px 22px 20px; border-radius: 19px; } h2 { font-size: 21px; } }
        @media (prefers-reduced-motion: reduce) { .pbs-install-backdrop, .pbs-install-modal { animation: none; } }
      `}</style>
    </div>
  );
}
