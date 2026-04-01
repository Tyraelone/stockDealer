# StockDealer Desktop MVP

StockDealer is a local-first desktop app for one-stock A-share decision support. It analyzes a single stock snapshot locally, produces a bounded `buy / watch / avoid` result, stores history on-device, and can optionally request a remote explanation rewrite without changing the local decision.

## Requirements

- Node.js 20+
- npm 10+
- Rust toolchain

## Local Development

```bash
npm install
npm run tauri:dev
```

## Test

```bash
npm test
```

## Desktop Packaging Checklist

- `npm run tauri:build` or `npm run tauri build` should produce a macOS bundle on macOS.
- `npm run tauri:build` or `npm run tauri build` should produce a Windows installer on Windows.

## Build Output

- macOS: `.app` bundle and `.dmg` installer under `src-tauri/target/release/bundle/`
- Windows: installer output under `src-tauri/target/release/bundle/`

## Scope Notes

- This app provides decision support, not investment promises.
- Remote enhancement may improve wording only; it cannot change the local action, confidence, risks, or wait condition.
