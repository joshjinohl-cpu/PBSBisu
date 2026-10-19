export const APPEARANCE_COOKIE = "pbs_appearance_v1";

// Self-contained so the exact same resolver can run before React hydrates.
export function appearanceRuntime() {
  const defaults = { theme: "system", accent_color: "#2563eb", compact_mode: false };
  function normalize(value = {}) {
    return {
      theme: ["light", "dark", "system"].includes(value?.theme) ? value.theme : "system",
      accent_color: /^#[0-9a-f]{6}$/i.test(value?.accent_color) ? value.accent_color : defaults.accent_color,
      compact_mode: value?.compact_mode === true,
    };
  }
  function read() {
    try {
      const raw = document.cookie.split("; ").find(item => item.startsWith("pbs_appearance_v1="));
      if (raw) {
        const saved = JSON.parse(decodeURIComponent(raw.slice(raw.indexOf("=") + 1)));
        return { appearance: normalize(saved.appearance), explicit: saved.explicit === true };
      }
    } catch { /* Unavailable or malformed storage falls back to system preference. */ }
    return { appearance: defaults, explicit: false };
  }
  function apply(value) {
    const appearance = normalize(value);
    const dark = appearance.theme === "dark" || (appearance.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    const root = document.documentElement;
    root.classList.toggle("dashboard-dark", dark);
    root.classList.toggle("dashboard-compact", appearance.compact_mode);
    root.style.colorScheme = dark ? "dark" : "light";
    root.style.setProperty("--accent", appearance.accent_color);
    root.style.setProperty("--accent-hover", `color-mix(in srgb, ${appearance.accent_color} 82%, black)`);
    // Choose readable button text even for a user-selected pale accent.
    const rgb = appearance.accent_color.slice(1).match(/../g).map(v => parseInt(v, 16) / 255);
    const luminanceOf = channels => {
      const linear = channels.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
      return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
    };
    const luminance = luminanceOf(rgb);
    root.style.setProperty("--color-on-accent", luminance > .179 ? "#000000" : "#ffffff");
    // Text accents must work even when the custom picker supplies white or black.
    const surface = luminanceOf((dark ? [39, 53, 73] : [248, 250, 252]).map(v => v / 255));
    let text = rgb;
    for (let step = 0; step <= 20; step++) {
      text = rgb.map(v => v + ((dark ? 1 : 0) - v) * step / 20);
      const candidate = luminanceOf(text);
      if ((Math.max(candidate, surface) + .05) / (Math.min(candidate, surface) + .05) >= 4.6) break;
    }
    root.style.setProperty("--color-accent-text", `#${text.map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join("")}`);
    return dark ? "dark" : "light";
  }
  function write(appearance, explicit) {
    try {
      document.cookie = `pbs_appearance_v1=${encodeURIComponent(JSON.stringify({ appearance: normalize(appearance), explicit }))}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    } catch { /* Theme switching still works when cookies are disabled. */ }
  }
  return { defaults, normalize, read, apply, write };
}

export const appearanceBootstrap = `{const appearance=(${appearanceRuntime.toString()})();appearance.apply(appearance.read().appearance);}`;
