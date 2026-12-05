[繁體中文](README.md) | [English](README.en.md)

# CloudTime — Windows Screen Time & Focus Assistant

> A 100% local-first, zero-telemetry Windows 11/10 desktop screen time assistant built with Tauri v2, Rust, SQLite, and React/TypeScript. Features rounded Bento visual design, a transparent floating cloud mascot, multi-monitor fullscreen break & blacklist guards, lockscreen quick notes, deep analytics charts, and nightly shareable scorecards.

- **Official Website**: https://o-o1112.github.io/cloudtime/en/
- **Privacy Policy**: https://o-o1112.github.io/cloudtime/privacy.html?lang=en
- **License**: [MIT License](LICENSE)

## Screenshots

<table>
  <tr>
    <td><img src="website/assets/screenshots/overview-en.png" alt="CloudTime Overview Dashboard" /></td>
    <td><img src="website/assets/screenshots/analytics-en.png" alt="CloudTime Deep Analytics" /></td>
  </tr>
  <tr>
    <td><img src="website/assets/screenshots/alert-en.png" alt="CloudTime Multi-Monitor Break Guard" /></td>
    <td><img src="website/assets/screenshots/report-en.png" alt="CloudTime Evening Report Card" /></td>
  </tr>
</table>

## Key Features

- **Bilingual UI (English & Traditional Chinese)**: Instant `EN / 繁中` switching in the header, onboarding wizard, and Settings—synced live across all windows and the Windows system tray menu.
- **Animated 4-Step Onboarding Wizard**: Configure daily limits, session/break rhythm, starter whitelist/blacklist rules, and mascot dialogue cleanly on first launch.
- **Low-Overhead Win32 Window Sampler**: Tracks active executables and window titles, pauses automatically on keyboard/mouse idle (`GetLastInputInfo`), and masks sensitive password-manager or incognito titles as `[已遮罩]`.
- **Multi-Monitor Fullscreen Guard & Quick Notes**: Covers every monitor during breaks and time-up alerts while keeping focus on a quick-note todo input. Dismissing early via `Dismiss +1`, `End Rest +1`, `ESC`, or `ALT+F4` increments today's violation count and tracks post-violation extra usage.
- **Instant Blacklist Launch Warning**: Fullscreen warning upon launching blacklisted apps/titles with cooldown protection and accurate trigger-app attribution.
- **Deep Analytics & Evening Scorecard**: 24H timeline, 7x24 heatmap, 5-axis focus radar, app treemap, per-window drilldown, and daily S / A+ / B / C cards with one-click clipboard copy & PNG export.
- **100% Local Smart Engine**: Automatic `+5 min` smart flow & video-call buffer (`smart_flow_protection`), one-click gray-app whitelist/blacklist suggestions, 7x24 golden-hour & session-rhythm recommendations, and context-aware mascot dialogue.
- **Store-Ready & Data Portability**: Supports Windows autostart (`tauri-plugin-autostart` for NSIS, `StartupTask` declaration for Microsoft Store MSIX), one-click JSON export, and full local data clear.

## Download & Install

Grab the latest **NSIS Installer (`.exe`)** or **Microsoft Store Package (`.msix`)** from [GitHub Releases](https://github.com/O-O1112/cloudtime/releases/latest).

## Local Development & Dual-Track Packaging

### Prerequisites
- Windows 11 / 10 (x64)
- Node.js 22+ & npm
- Rust (`cargo` / `rustc`)
- Windows 10/11 SDK (`makeappx.exe` required for `.msix` packaging)

### Commands

```powershell
# 1. Install dependencies & run tests
npm install
npm run test
cd src-tauri && cargo test && cd ..

# 2. Run desktop dev mode
npm run tauri dev

# 3. Generate desktop icons & Microsoft Store MSIX visual assets
python scripts/generate-store-assets.py

# 4. Build Release standalone .exe & NSIS installer
npm run tauri build

# 5. Package Microsoft Store .msix bundle
powershell -ExecutionPolicy Bypass -File scripts/build-msix.ps1
```

## Repository Layout

- `src/`: React + TypeScript + Tailwind CSS UI, Bento charts, and `src/i18n/translations.ts`
- `src-tauri/`: Rust backend (Win32 foreground tracker, SQLite storage, multi-monitor overlays, system tray, autostart)
- `packaging/`: Microsoft Store `AppxManifest.xml.template`, MSIX assets, and WinGet manifest templates
- `scripts/`: Store icon generator and `.msix` builder script
- `website/`: GitHub Pages bilingual landing page and public privacy policy
- `tests/`: Frontend analytics, grading, and bilingual UI tests
- `docs/`: Implementation plans, store submission checklist (`docs/spec/store_listing_kit.md`), and walkthroughs
