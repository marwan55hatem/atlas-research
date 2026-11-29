# Atlas Research

A multi-agent research platform. Ask a question; a Planner, parallel
Researchers, a Writer and a Critic produce a cited report where every
claim links to its source passage, and every agent step is visible in
a live trace.

## Status
In development. See docs/architecture.md for the full design.

## Quick start (development)
1. Copy .env.example to .env and add your API keys.
2. Start services: docker compose up -d
3. More steps will be added as the project is built.

## Frontend
The web interface lives in `frontend/` (React, TypeScript, Vite, Tailwind).

1. Install: `cd frontend && npm install`
2. Run: `npm run dev`, then open the address it prints.
3. Test: `npm test`. Type check and build: `npm run build`.

The design is a live canvas: a shared whiteboard where named agent cursors
drop evidence notes, draft claims and stamp them. Screens are in
`src/pages/`, their behaviour in `src/shared.ts`.

It currently runs on **sample data**: the backend has no run endpoints yet.
All data goes through `frontend/src/api/client.ts`, one function per endpoint
in section 7 of the architecture doc, so connecting the backend means
changing that file. It does not use shadcn/ui or React Flow, which the
architecture doc suggests; the canvas is drawn by hand with `motion`.
