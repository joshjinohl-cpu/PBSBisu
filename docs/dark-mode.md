# Application appearance

The application uses one root theme class, `html.dashboard-dark`. `src/app/theme.css` defines shared surface, text, border, focus, accent, and status tokens. Page and component styles consume these tokens; the previous broad dashboard overrides and modal-only OS media query have been removed. Branding, images, and print document templates retain their intended colors.

`src/lib/appearance.mjs` contains the shared browser resolver. The root layout runs its bootstrap before hydration, and `AppearanceProvider` connects the same resolver to Settings. Settings still uses the existing Supabase save operation and shared `settings` row; the provider only reads appearance. No authentication, API, or schema changes were made.

## Preference precedence

1. An explicit selection on this browser wins over OS preference and the shared database setting.
2. Otherwise, the last cached shared appearance is used immediately and refreshed from the existing settings row.
3. Without a cached/shared preference, the OS preference is used. The System option also follows live OS changes.

Appearance is stored in the non-sensitive, same-site `pbs_appearance_v1` cookie for one year. This retains theme, accent, and compact mode across the existing logout handlers' `localStorage.clear()` without changing session cleanup. Browser choices update immediately; Save Appearance continues to update the existing shared database default. Reset preserves the existing light/blue/non-compact defaults.

Malformed or blocked cookies fall back safely. A late settings fetch cannot overwrite a newer local selection. When no cached appearance exists, a subsequently fetched shared database default can change the initial OS-resolved theme; no server-side settings lookup or new backend path has been introduced.

Custom accent text is adjusted for contrast against the theme's surfaces. The selected accent itself remains unchanged. Primary button text chooses black or white for contrast.

## Verification

- Production build passed; Next generated all 57 static entries.
- Seven Node tests passed for pre-hydration theme resolution, explicit preference precedence, malformed/blocked storage, logout persistence, compact/reset behavior, and contrast with the preset and extreme custom accent colors.
- Repository-wide lint passed with no errors and 19 existing `next/no-img-element` warnings.
- Headless Chrome checked 25 requested routes at 375, 768, and 1440px in both light and dark mode (150 combinations), with the OS preference deliberately set opposite to the explicit choice.
- The expanded pass found no wrong themes, visible large near-white panels in dark mode, hydration warnings, or runtime exceptions. It identified mobile overflow in Services and Ratings in both themes; those layouts were corrected.
- A subsequent 18-case pass of Settings, Services, and Ratings at all three widths in both themes passed with no overflow, theme mismatches, bright panels, hydration warnings, or runtime exceptions.
- Settings switched to light correctly; choosing dark persisted through `localStorage.clear()` followed by a reload.
- Screenshots of Sign In, Catalog, and Settings were inspected. Settings' remaining pale header and font fallback were corrected and rechecked.

Routes requested: `/`, `/signin`, `/signup`, `/catalog`, `/track-order`, `/checkout`, `/checkout/success`, and dashboard `settings`, `reports`, `credits`, `overview`, `inventory`, `orders`, `reservation`, `admin_reservations`, `auxiliary_services`, `customers`, `staff`, `otp_requests`, `school_years`, `cutoffs`, `receipts`, `ratings`, `archive`, and `CRT_announcements`.

These browser checks use mocked API/Supabase responses, primarily empty states, and do not log into real accounts or submit transactions. `/checkout` redirected to `/signin`, so its authenticated content was reviewed in source rather than visually verified. Authenticated dashboard shells, the separate `/staff` portal, OAuth callback, populated tables/charts, every conditional dialog, printed output, and real payment/reservation workflows still need acceptance testing with suitable accounts and data. No production records were changed. Contrast testing covers theme accent roles, not a complete automated accessibility audit of every legacy component.

## Reproduce

```text
node --test tests/appearance.test.mjs
npm run lint -- src tests
npm run build
npm run start -- --port 3100
node tests/theme-browser.cjs
```

The optional browser harness uses installed Chrome on Windows, launches a separate headless profile, and mocks API requests. It adds no dependencies. Set `THEME_ROUTES` to a comma-separated route list for focused checks. Its snapshots, profile, and JSON results are written under `tmp/` and ignored by Git. It requires permission to launch Chrome in restricted environments.
