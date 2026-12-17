# WanderAI — Smart Travel & Itinerary Planner

## Project Report

---

## 1. Abstract
**WanderAI** is a lightweight, full-stack Generative AI web application designed to simplify travel planning. Built with pure **HTML, CSS, and Vanilla JavaScript** on the frontend and a **zero-dependency Node.js HTTP server** on the backend, WanderAI transforms simple user inputs (origin city, destination, travel dates, group size, budget level, and travel vibe) into structured, day-by-day travel itineraries.

To ensure high availability and protect API quotas, the backend integrates both **Google Gemini** and **Groq** with automatic multi-model fallback—using Gemini for structured itinerary generation and Groq for the interactive AI travel chat assistant. It also integrates free open-source geospatial APIs (**OpenStreetMap Nominatim**, **OSRM**, and **Wikipedia**) for live route distances, travel options, and destination photography.

---

## 2. Problem Statement & Motivation
Traditional travel planning requires switching between multiple websites for itineraries, route distances, local food recommendations, packing lists, and budget estimation. Meanwhile, standard college mini-projects often repeat common templates (e-commerce or OTT clones) or rely on heavy frontend frameworks.

**WanderAI** solves this by:
- Combining **Generative AI** with a clean, responsive web interface without heavy framework overhead.
- Presenting AI output as **structured interactive cards** (Morning / Afternoon / Evening slots, visual budget bars, checklists, and place photos) rather than plain walls of text.
- Using **dual-provider AI routing** so the chat assistant does not exhaust the itinerary generation quota.

---

## 3. Objectives
1. Build a responsive, production-style travel web application using **HTML5, CSS3, and Vanilla JavaScript**.
2. Securely manage API keys (`GEMINI_API_KEY`, `GROQ_API_KEY`, `GOOGLE_CLIENT_ID`) on the server using `.env` without exposing them to the browser.
3. Implement **authentication** (Email Sign In / Sign Up + Google Single Sign-On) before accessing the planner.
4. Provide **date-based planning** (`From Date` & `To Date`), **traveler group customization** (Solo, Couple, Family, Friends), and **multi-modal travel options** (Train, Bus, Flight, Road).
5. Include an **Explore India by State** directory and an **AI Trip Chat Assistant**.

---

## 4. Technology Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | HTML5, CSS3 (Custom Properties, Grid, Flexbox, Dark/Light Theme), Vanilla JavaScript (ES6+) |
| **Backend** | Node.js built-in `http`, `fs`, and `path` modules (`server.js`, zero external npm packages) |
| **Generative AI** | Google Gemini API (`gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-3-flash-preview`, `gemini-2.0-flash`, `gemini-1.5-flash`) & Groq API (`llama-3.1-8b-instant`, `llama-3.3-70b-versatile`, `llama3-70b-8192`, `llama3-8b-8192`, `mixtral-8x7b-32768`, `gemma2-9b-it`) |
| **Authentication** | Google Identity Services (OAuth 2.0 Client ID) & `localStorage` session/user store |
| **Free External APIs** | OpenStreetMap Nominatim (geocoding), OSRM (`router.project-osrm.org`, driving distance & duration), Wikipedia MediaWiki API (place thumbnails) |
| **Version Control** | Git & GitHub (`.gitignore` excludes `.env`) |

---

## 5. System Architecture

```text
Browser (login.html / index.html / explore.html)
   │
   ├── GET  /api/config          ──▶ server.js (reads GOOGLE_CLIENT_ID from .env)
   ├── POST /api/generate        ──▶ server.js ──▶ Gemini Models ──(fallback)──▶ Groq Models
   ├── POST /api/chat            ──▶ server.js ──▶ Groq Models   ──(fallback)──▶ Gemini Models
   ├── GET  /api/travel-options  ──▶ server.js ──▶ Nominatim + OSRM Routing API
   └── Direct Client Fetch       ──▶ Wikipedia API (day-card landmark thumbnails)
```

### Key Architectural Decisions
- **Zero-Dependency Backend (`server.js`):** Parses `.env` directly on startup, blocks browser access to `.env` and `server.js` (HTTP `403`), and proxies all AI requests so API keys remain private.
- **Provider Separation & Fallback:**
  - `POST /api/generate` calls Gemini models first for structured JSON itineraries and falls back across Groq models if Gemini fails or hits rate limits.
  - `POST /api/chat` calls Groq models first for fast conversational replies (preserving Gemini quota) and falls back across Gemini models if needed.
- **Instant Curated Presets:** Featured destinations (**Goa**, **Manali**, **Tokyo**, **Jaipur**) render immediately on the client for instant demos, while any other city/country routes through the live AI backend.

---

## 6. Key Features Implemented

1. **Authentication Gate & Google SSO (`login.html`)**
   - Unauthenticated visitors to `index.html` or `explore.html` are automatically redirected to `login.html`.
   - Supports **Continue with Google** (via Google Identity Services using `GOOGLE_CLIENT_ID` from `.env`) as well as email/password **Sign In** and **Create Account**.
2. **Smart Trip Planner (`index.html`, `script.js`)**
   - Inputs: **From City** (optional), **Destination**, **From Date** & **To Date** (calculates trip duration up to 10 days and labels each day card with its calendar date), **People** (`Solo`, `Couple`, `Family`, `Friends Group`), **Budget Level** (`Budget`, `Moderate`, `Luxury`), and **Travel Vibe** (`Balanced`, `Adventure`, `Foodie`, `Relaxing`, `Cultural`).
   - Quick-pick chips for popular destinations (`Goa`, `Manali`, `Tokyo`, `Jaipur`).
3. **Day-by-Day Visual Itinerary Cards**
   - Each day card features a landmark photo banner (fetched via Wikipedia API), **Morning / Afternoon / Evening** activity slots with estimated costs, and inline **Custom Notes** (`+ Add` / remove) so users can personalize the AI plan.
4. **How to Reach & Travel Options (`/api/travel-options`)**
   - Uses OpenStreetMap Nominatim + OSRM to calculate live road distance and driving duration between `originCity` and `destination`.
   - Generates **Train**, **Bus**, **Flight**, and **Road / Cab** cards with estimated durations, approximate fare ranges, and direct external search/map links.
5. **Visual Budget Breakdown, Packing Checklist & Local Food Guide**
   - Color-coded progress bar splitting estimated spend across **Stay, Food, Activities, and Transport**.
   - Interactive packing checklist with live `X / Y packed` progress counter.
   - 3 must-try local dishes and a tailored pro tip.
6. **AI Trip Chat Assistant ("Ask WanderAI")**
   - Floating bottom-right chat drawer (`💬 Ask WanderAI`) with quick-prompt chips (*Veg food spots*, *Local transport*, *Safety & tips*) and context-aware answers based on the currently loaded itinerary.
7. **Explore States & Destinations (`explore.html`)**
   - Directory of Indian states and union territories with live search and regional filters (`North`, `South`, `West`, `East`, `Central`, `Northeast`).
   - Clicking any state opens its major destinations with brief summaries and a **Plan Trip Here** button that pre-fills `index.html`.
8. **Productivity & Theme Extras**
   - **Saved Trips (`localStorage`):** Save, reopen, and delete itineraries per signed-in user.
   - **One-Click Refine & Export:** **Make it Cheaper**, **Add More Food Spots**, **Copy Plan**, and **Print / PDF** (`@media print` styles).
   - **Dark / Light Mode:** Persisted across all pages.

---

## 7. Project File Structure

```text
proj/
├── .env.example        # Environment variable template (safe to commit)
├── .gitignore          # Excludes .env from Git
├── index.html          # Main trip planner, results view, and chat widget
├── login.html          # Sign In, Create Account, and Google SSO page
├── explore.html        # Explore India by State & Destination directory
├── style.css           # Responsive light/dark styling and print layout
├── script.js           # Frontend state, rendering, OSRM/Wikipedia/AI calls
├── server.js           # Node.js server, .env loader, Gemini/Groq/OSRM routes
└── PROJECT_REPORT.md   # Project documentation
```

---

## 8. Setup & Execution

1. **Configure Environment Variables:**
   Copy `.env.example` to `.env` and add your keys:
   ```env
   GEMINI_API_KEY=your_gemini_api_key
   GROQ_API_KEY=your_groq_api_key
   GOOGLE_CLIENT_ID=your_google_oauth_client_id
   PORT=8765
   ```
2. **Start the Server:**
   ```powershell
   node server.js
   ```
3. **Open in Browser:**
   Visit `http://localhost:8765` (redirects to `login.html` if not signed in).

---

## 9. Conclusion & Future Scope
**WanderAI** demonstrates how pure web fundamentals paired with a lightweight Node.js backend and multi-provider Generative AI can deliver a responsive, practical travel planning product.

**Future Enhancements:**
- Server-side database (e.g., SQLite or PostgreSQL) for cross-device trip persistence and user accounts.
- Live weather forecast integration for the selected travel dates.
- Calendar export (`.ics`) and collaborative trip sharing links.
