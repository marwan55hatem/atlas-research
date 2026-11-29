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

It currently runs on **sample data**: the backend has no run endpoints yet.
All data goes through `frontend/src/api/client.ts`, one function per endpoint
in section 7 of the architecture doc, so connecting the backend means
changing that file. Components are hand-written on Radix primitives rather
than generated with the shadcn/ui CLI.

### Design concepts
Six alternative designs live in `frontend/src/designs/` and run at
`/designs`: Constellation, Marginalia, Assembly line, Transit map, Strata and Live canvas. Once one is chosen it
replaces the current screens and the others are removed.
