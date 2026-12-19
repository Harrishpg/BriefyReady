# BriefReady 4.1

**Clear Scope. Confident Start.**

Turn one pasted client project request (English, Tamil, or mixed Tamil–English) into an evidence-linked requirement analysis, an editable 12-section project brief, and a prioritised list of client questions.

**Core principle:** AI proposes. Code verifies. Human decides.

## Features
- **Step 1 — Workspace**: Paste a client request (up to 10,000 characters), load the bakery example, validate inline, and run analysis. Session-only processing with no database or login.
- **Step 2 — Analysis**: Deterministic quote verifier checks every quote against the normalised request, computes exact UTF-16 character offsets (`chars X–Y`), downgrades failed claims to `Unclear` with a dedicated **Rejected by verifier** panel, supports click-to-highlight with keyboard navigation and non-colour indicators, and computes the Quote Readiness score purely in code.
- **Step 3 — Project Brief**: Exactly 12 sections built deterministically from verified `Confirmed` items only. Unverified sections read strictly `"To be confirmed"`. Inline editing, reset confirmation, copy, Markdown export, and A4 PDF export with embedded `Noto Sans Tamil` font support.
- **Step 4 — Questions**: Deduplicated, prioritised (`High`, `Medium`, `Low`) questions derived strictly from `Missing`, `Unclear`, and `Conflict` items. Inline edit, add, delete with confirmation, regenerate, priority filters, and `"Copy as email to client"`.
- **Test Suite**: Runs 5 preset fixtures (Bakery, Dental clinic brief, Contradictory request, Tamil–English mix, and Empty/gibberish) through the production pipeline with pass/fail checks and downloadable Markdown report.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (never commit real keys):
   ```bash
   GEMINI_API_KEY="your-key-here"
   GEMINI_MODEL="gemini-helium"
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Run deterministic unit tests:
   ```bash
   npm test
   ```
5. Build for production:
   ```bash
   npm run build
   ```

## Security Notes
- `GEMINI_API_KEY` is read exclusively inside `server.ts` on `/api/analyse` and is never shipped to the browser bundle.
- Both server and client enforce a **45-second timeout** and **never log client request text**.
- Client requests are treated as untrusted data inside delimited `<client_request>` tags with explicit prompt-injection resistance instructions.
- Every AI-proposed quote is independently verified by deterministic TypeScript code (`src/lib/verifier.ts`) before it can earn `Confirmed` status or populate a brief section.
- Strict JSON response schema is enforced on every call (note: `gemini-helium` uses `thinking_level: "low"` instead of legacy `temperature` sampling parameters).
- No database, analytics, cookies, or login are used; all data exists in memory for the current browser session only.

## Deployment
- Deploy as a Node.js web service running `npm run build` followed by `npm start` (with `GEMINI_API_KEY` and optional `GEMINI_MODEL` set as server environment variables).
- For serverless-only deployments, adapt `/api/analyse` to a single serverless function holding `GEMINI_API_KEY`. Avoid placing unrestricted API keys in client-side code.

## Known Limitations
- Very long, multi-thread email chains over 10,000 characters must be trimmed before analysis.
- Quote verification requires exact normalised substrings; paraphrased quotes are intentionally downgraded to `Unclear` so humans review them.
- Complex Tamil glyph shaping inside `jsPDF` depends on the viewer's font fallback when copying text; Markdown export always preserves raw Unicode Tamil text intact.
- In-memory state resets when the browser tab reloads.
