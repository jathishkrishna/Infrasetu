# InfraSetu Civic Platform

InfraSetu is a civic issue reporting and tracking platform for Mangaluru. Citizens can submit reports with a location and photo or video evidence, follow report progress, and view issues on an interactive map. Municipal staff can review reports and update their status.

## Main application

- Frontend: HTML, CSS, and JavaScript served by the Express application
- Backend: Node.js and Express
- Data and authentication: Supabase
- Map: Leaflet with OpenStreetMap tiles
- Media: Supabase Storage, with a configurable storage bucket

The `CivicPulse/` directory contains a separate Java, React, and Python prototype. Its instructions are in [CivicPulse/README.md](CivicPulse/README.md).

## How InfraSetu works

1. **A resident reports an issue.** They choose a civic category, describe the problem, mark its location, and attach photo or video evidence. Reports are stored with a reference ID so they can be tracked.
2. **The report becomes visible to the civic team.** Reports with a usable location appear on the interactive map. Staff can review the description and evidence, then verify the issue and assign it to the responsible department.
3. **Staff update progress.** As work proceeds, staff can update the report status and add progress information. The report page and map show the latest status, including when work is in progress or completed.
4. **Residents follow the outcome.** Residents can look up their reports, see status changes, and use the map to understand where reported issues are located. Map filters help narrow reports by status, category, priority, or search terms.

The application helps organize reports and communicate progress. City staff remain responsible for reviewing reports, deciding priorities, and carrying out repairs or other actions.

## How InfraSetu helps residents and civic teams

- **Clearer reports:** A category, location, description, and evidence give staff useful context to assess an issue.
- **Multilingual report descriptions:** Residents can choose English, Kannada, Tulu, Malayalam, Hindi, or Konkani for the description. On supported browsers, voice typing uses that selected language, and the chosen language is shown with the report.
- **Easier tracking:** A reference ID and visible status make it easier for residents to follow up without losing the report details.
- **Shared geographic view:** The map helps residents and staff see issue locations and spot areas with multiple reports.
- **More transparent progress:** Status updates help residents understand whether a report is newly submitted, under review, assigned, in progress, or resolved.
- **Better coordination:** A shared report queue gives staff a place to review issues and coordinate action with the appropriate municipal department.

The platform supports civic communication and organization; it does not itself guarantee a response time or resolution. Outcomes depend on municipal review and available resources.

Voice typing uses the browser's speech recognition feature, which is not available in every browser or language. Some browser speech services may process audio outside InfraSetu; the report form explains this before voice typing is started. Residents can always type the description instead.

## Mangaluru area MLAs

The Dakshina Kannada district government's elected-representatives directory lists these MLAs for Mangaluru's assembly constituencies (checked December 2026):

| Assembly constituency | MLA |
| --- | --- |
| Mangaluru City North | Dr. Bharath Shetty Y. |
| Mangaluru City South | D. Vedavyasa Kamath |
| Mangaluru | U. T. Khader |

These are assembly constituency representatives, not ward members. The app's broad area labels do not identify a constituency precisely, so a report should only be assigned an MLA after adding verified constituency boundary data. Source: [Dakshina Kannada district government](https://dk.nic.in/en/elected-representatives/).

## Run locally

Requirements: Node.js 18 or newer and a configured Supabase project.

1. Install the server dependencies:

   ```bash
   cd server
   npm install
   ```

2. Start the server:

   ```bash
   npm start
   ```

3. Open `http://localhost:3000`.

The app uses Supabase `users`, `sessions`, `registration_otp_challenges`, `password_reset_otp_challenges`, `complaints`, `counters`, and `notifications` tables. For a fresh or incomplete Supabase database, open `server/schema.sql` and run it in **Supabase Dashboard → SQL Editor** before starting the server. The script safely creates missing tables and functions without deleting existing data. Uploaded evidence is stored in the configured Supabase Storage bucket.

Every report requires a manual description and at least one photo. For a fresh setup, copy [`server/.env.example`](server/.env.example) to `server/.env` and fill in the Supabase settings and Brevo email settings. Sign-in uses email and password only. New citizen registrations require a six-digit email verification code before the account is created; it expires after five minutes. The **Forgot password?** link sends a separate six-digit email code that also expires after five minutes, and resetting a password signs out existing sessions. Set `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, and optionally `BREVO_SENDER_NAME`; the sender address must be verified in Brevo. Keep the API key in the server environment only.

For community upvotes, run [`server/toggle_complaint_vote.sql`](server/toggle_complaint_vote.sql) once in **Supabase Dashboard → SQL Editor**. This creates the database function used to save concurrent votes safely. Vote totals on open pages refresh automatically about every five seconds; no manual page refresh is needed.

## Deploy to Render

Create a **Web Service** connected to this repository with:

- **Root Directory:** `server`
- **Build Command:** `npm install`
- **Start Command:** `npm start`

Set `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `BREVO_API_KEY`, and `BREVO_SENDER_EMAIL` in the Render service's environment settings. Set `SUPABASE_BUCKET` only if the storage bucket uses a name other than `uploads`. Set `BREVO_SENDER_NAME` if you want a different sender display name. Run the latest `server/schema.sql` in Supabase before deploying the registration and password-reset changes. Do not put secret values in the repository or README.

The Express server serves the frontend files from the repository root, so the service and frontend use the same Render URL. Render can deploy new commits automatically when auto-deploy is enabled for the connected branch.

## Admin access

Admin pages and actions require an account with the `admin` role in the Supabase `users` table. Public registration creates citizen accounts. Grant admin roles only to trusted staff. Login credentials are managed separately and should never be documented in this file.

## Project files

- `app.js`, `style.css`, `index.html` — main web interface
- `server/server.js` — API routes and web server
- `server/db.js` — Supabase data operations
- `server/storage.js` — evidence upload and retrieval
- `server/.env` — local secrets; ignored by Git

