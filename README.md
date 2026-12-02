# Techademy SX Tracker

A fast, minimal Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui dashboard on top of your Google Sheet (`Student Roster`, `Monthly Feedback Log`, and `Master Data`).

- **Single source of truth**: Reads and writes directly to Google Sheets via the Sheets API v4 (server-side only). No database, no student data stored in the repo.
- **Formula-safe writes**: Writes only to editable columns (`B, D, F, G, H, I, J, K, M, N, O, P`) starting from row `827`, preserving `Record ID` (`A`) and roster lookup formulas (`C`, `E`, `L`). Uses `USER_ENTERED` only for dates (`F`, `M`) and `RAW` for everything else so ENRs and `+91` phone numbers keep their exact formatting.
- **Password gated**: Protected by `APP_PASSWORD` stored as an HMAC-signed `httpOnly` cookie.

---

## Setup Instructions

### 1. Enable the Google Sheets API
1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project (or select an existing one).
3. Go to **APIs & Services → Library**, search for **Google Sheets API**, and click **Enable**.

### 2. Create a Service Account
1. Go to **APIs & Services → Credentials**.
2. Click **Create Credentials → Service Account**.
3. Give it a name (e.g. `techademy-sx-tracker`), click **Create and Continue**, and finish.
4. Open the newly created service account, go to the **Keys** tab, click **Add Key → Create new key → JSON**, and download the JSON file.
5. From the downloaded JSON file, note:
   - `client_email` → `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `private_key` → `GOOGLE_PRIVATE_KEY`

### 3. Share Your Google Sheet
1. Open your Google Sheet (`1rjKIotbkPs7G2E4_T7BJG83MhELXqO1a5QW8pbiEzwo`).
2. Click **Share** in the top right.
3. Paste the `client_email` (service account email) and set its role to **Editor**.
4. Uncheck "Notify people" and click **Share**.

### 4. Configure Local Environment Variables
Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

```env
GOOGLE_SERVICE_ACCOUNT_EMAIL=your-service-account@your-project.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
SHEET_ID=1rjKIotbkPs7G2E4_T7BJG83MhELXqO1a5QW8pbiEzwo
APP_PASSWORD=your-shared-password
```

Run locally:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Set Environment Variables in Vercel
1. Push this repository to GitHub/GitLab/Bitbucket and import it into [Vercel](https://vercel.com/).
2. In your Vercel project, go to **Settings → Environment Variables**.
3. Add all four variables for Production (and Preview if desired):
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `GOOGLE_PRIVATE_KEY` (paste the full key including `-----BEGIN PRIVATE KEY-----` and `-----END PRIVATE KEY-----`; `\n` escapes are handled automatically)
   - `SHEET_ID`
   - `APP_PASSWORD`
4. Trigger a redeploy so the new environment variables take effect.
