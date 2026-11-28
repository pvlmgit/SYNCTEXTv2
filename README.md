# SyncText PRO

Editable source rebuild of SyncText — a fast, secure, real-time collaborative text editor.

## Stack

Vite · React 18 · TypeScript · Tailwind CSS · Framer Motion · Firebase (Auth, Realtime Database, Storage)

## Run

```bash
npm install
npm run dev
```

Build: `npm run build`

## Firebase

The `.env.example` values are the public client keys recovered from the original SyncText bundle, so the app connects to the same `pvlmurl` project out of the box. Copy it to `.env` to override:

```bash
cp .env.example .env
```

Firebase Auth → Google must be enabled, and your deploy domain must be in Authorized Domains. Realtime Database and Storage security rules should restrict writes to authenticated users where appropriate.

## Features

- Create / join 6-digit rooms; optional access PIN
- Real-time sync of text, tabs and mode via Firebase Realtime Database
- Text Mode and Code Mode with syntax highlighting
- Live presence (members list, ACTIVE / TOTAL room stats)
- Google sign-in, saved projects, profile
- Room file sharing via Firebase Storage
- QR room sharing, dark / light theme, mobile responsive layout

## Sharing & custom domain

Share links use `https://synctext.pvlm.site/?room=<pin>` by default. Override with `VITE_SHARE_BASE_URL` in `.env` if needed. `public/CNAME` and `public/_redirects` are included for a Cloudflare Pages custom domain at `synctext.pvlm.site`.

## Notes

This is a clean-room rebuild from the deployed bundle: behaviour and UI were reconstructed from the live app and its compiled assets, so it is editable but not byte-identical to the original.
