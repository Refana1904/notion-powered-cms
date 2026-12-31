# Notion-Powered CMS with Google SSO & RBAC

An enterprise-grade, full-stack internal Content Management System built for **The Yellow Network (YZone), GCT**. It uses **Notion** as the single source of truth for content, **Google Identity Services (OAuth 2.0)** for Single Sign-On, and **server-enforced Role-Based Access Control (RBAC)** with signed HttpOnly session cookies.

## Live Deployment

**Live Application:** [Notion-Powered CMS](https://notion-cms-frontend.netlify.app/login)

**Backend API:** https://notion-powered-cms-1.onrender.com

---

## 1. Project Overview

Organizations frequently keep documentation, handbooks, policies, and announcements in Notion because teams love its editor, but sharing role-restricted internal documents safely across employees, managers, and administrators is challenging.

**Notion-Powered CMS with SSO** bridges that gap by placing a secure React + Express application in front of a Notion database:

- Users authenticate with their **Google accounts** via Google Identity Services.
- The **Express backend** cryptographically verifies the Google ID token and checks `email_verified`.
- A **server-controlled role mapping** assigns the user `Admin`, `Manager`, or `Employee` (or denies unassigned accounts with HTTP `403`).
- Content is fetched **live from Notion via the official Notion API** — never duplicated into a secondary application database.
- Every API request checks the user's role **on the backend**, returning HTTP `403 Forbidden` if a user attempts to access restricted pages directly.

---

## 2. Problem Statement & Proposed Solution

| Problem | Proposed Solution |
| --- | --- |
| Sharing internal Notion docs publicly exposes sensitive leadership policies. | Keep the Notion database private behind a backend integration secret (`NOTION_API_KEY`). |
| Managing separate CMS credentials creates password fatigue and weak security. | Authenticate users via **Google SSO** with backend ID token verification and `HttpOnly` signed session cookies. |
| Copying Notion pages into a separate SQL/NoSQL database causes drift and stale content. | Query the official **Notion API** directly as the single source of truth. |
| Frontend-only role hiding can be bypassed with DevTools or Postman. | Enforce **RBAC strictly in Express middleware and service checks**, returning HTTP `403` on unauthorized requests. |

---

## 3. Objectives

1. Implement secure **Google Single Sign-On** with backend token verification, session validation, and logout.
2. Integrate the **official Notion SDK (`@notionhq/client`)** to retrieve published pages, metadata, and structured content blocks dynamically.
3. Enforce **three-tier Role-Based Access Control** (`Admin`, `Manager`, `Employee`) exclusively on the backend.
4. Deliver a responsive, accessible, enterprise-grade **React + Vite** interface with dashboard, content library, article reader, and live Admin Console.
5. Maintain clean security hygiene: zero exposed secrets, strict CORS, security headers, XSS-safe block rendering, and comprehensive automated tests.

---

## 4. Key Features

- **Google SSO Authentication**: Official Google Identity Services button, backend `google-auth-library` verification, `email_verified` enforcement, and `HttpOnly` HMAC-SHA256 signed session cookies.
- **Live Notion Content Retrieval**: Direct paginated queries against the `Notion CMS Content` database, defensive property parsing, and recursive block tree transformation.
- **Strict Role-Based Visibility**:
  - **Admin**: Views `Admin`, `Manager`, and `Employee` published content + accesses the Admin Console & live role management.
  - **Manager**: Views `Manager` and `Employee` published content only. Blocked from `Admin` content and Admin APIs (HTTP `403`).
  - **Employee**: Views `Employee` published content only. Blocked from `Manager` and `Admin` content and Admin APIs (HTTP `403`).
  - **Fail-Closed Design**: Published pages missing an `Allowed Roles` tag are visible **only to Admin**.
- **Enterprise Dashboard & Content Library**: Greeting with Google avatar and role badge, accessible item count, category overview tiles, debounced search, category filtering chips, and sorting (`Newest`, `Oldest`, `Title A–Z`, `Title Z–A`).
- **XSS-Safe Notion Block Reader**: Renders headings, rich text annotations, links, bulleted/numbered lists, to-do checkboxes, callouts, quotes, code blocks with Copy button, toggles, tables, images, bookmarks, and dividers using native React elements (zero `dangerouslySetInnerHTML`).
- **Real Admin Console**: Content inventory summary (Published vs Draft, category distribution, role breakdown) and working server-side email-to-role management with atomic file persistence (`roles.local.json`) and last-Admin lockout protection.

---

## 5. Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, JavaScript (ES Modules), HTML5, Vanilla CSS3, React Router DOM, Lucide React |
| Identity | Google Identity Services (Frontend) & `google-auth-library` (Backend) |
| Backend | Node.js (>= 18), Express.js, `cors`, `cookie-parser`, `dotenv`, built-in `crypto` |
| CMS Source | Official Notion API via `@notionhq/client` (v2.3.x) |
| Session Security | HMAC-SHA256 signed session tokens in `HttpOnly`, `SameSite`, `Secure` cookies |
| Testing | Node.js built-in test runner (`node --test`) |

> No unnecessary external databases (MongoDB, Postgres, Firebase) or heavy UI frameworks are introduced.

---

## 6. System Architecture

```mermaid
flowchart TD
    A["React + Vite Frontend"] -->|"Google Sign-In Button"| B["Google Identity Services"]
    B -->|"Signed Google ID Token"| A
    A -->|"POST /api/auth/google"| C["Express Backend API"]
    C -->|"Verify Token & email_verified"| D["google-auth-library"]
    C -->|"Resolve Server-Side Role"| E["Role Service (Env / Local JSON)"]
    C -->|"Set HttpOnly Signed Session Cookie"| A
    A -->|"GET /api/content (with cookie)"| F["Auth & RBAC Middleware"]
    F -->|"Authorized Role"| G["Notion Service (@notionhq/client)"]
    G -->|"HTTPS + NOTION_API_KEY"| H[("Notion CMS Content Database")]
    H -->|"Published Pages & Blocks"| G
    G -->|"Role-Filtered JSON Response"| A
```

### Application Workflow

1. Unauthenticated visitors land on `/login` and click **Sign in with Google**.
2. Google returns a signed ID token (JWT) to the frontend callback.
3. The frontend forwards the token to `POST /api/auth/google`.
4. The backend verifies the signature, issuer, expiration, `GOOGLE_CLIENT_ID` audience, and `email_verified === true`.
5. The backend looks up the user's lowercase email in `ROLE_ASSIGNMENTS_JSON` (or the live persisted `roles.local.json` file).
   - If assigned a role: creates a signed HMAC-SHA256 session cookie (`HttpOnly`, `SameSite=Lax`, `Secure` in production) and returns user info + role.
   - If unassigned and `DEFAULT_ROLE=deny`: rejects login with HTTP `403`.
   - If unassigned and `DEFAULT_ROLE=employee`: assigns the lowest-privilege `Employee` role.
6. On every protected request (`/api/auth/me`, `/api/content`, `/api/content/:id`, `/api/admin/*`), middleware verifies the cookie signature using `crypto.timingSafeEqual` and **re-resolves the user's live role** from the server-side role store so revocations take effect immediately.
7. For `GET /api/content/:id`, the backend validates the UUID, retrieves the page metadata, confirms it belongs to `NOTION_DATABASE_ID`, confirms `Status === 'Published'`, and enforces `canAccessContent(user.role, page.allowedRoles)` **before** querying Notion page blocks. Unauthorized requests receive HTTP `403 Forbidden`.

---

## 7. Project Folder Structure

```text
Notion-CMS/
├── backend/
│   ├── config/
│   │   └── env.js                  # Environment loader, validation & readiness flags
│   ├── controllers/
│   │   ├── adminController.js      # Overview, users, and live role CRUD handlers
│   │   ├── authController.js       # Google login, /me, logout handlers
│   │   └── contentController.js    # Filtered list & authorized detail handlers
│   ├── middleware/
│   │   ├── auth.js                 # HttpOnly session verification + live role refresh
│   │   ├── errorHandler.js         # Safe centralized JSON error & 404 handlers
│   │   ├── rbac.js                 # requireRole(...) middleware returning HTTP 403
│   │   └── securityHeaders.js      # Standard HTTP hardening headers
│   ├── routes/
│   │   ├── adminRoutes.js          # /api/admin/* (Admin only)
│   │   ├── authRoutes.js           # /api/auth/*
│   │   ├── contentRoutes.js        # /api/content/* (Auth required)
│   │   └── healthRoutes.js         # /api/health
│   ├── services/
│   │   ├── googleAuthService.js    # Official google-auth-library ID token verifier
│   │   ├── notionService.js        # Official @notionhq/client integration & block parser
│   │   └── roleService.js          # Server-side role mapping & atomic persistence
│   ├── tests/
│   │   └── backend.test.js         # Automated unit & HTTP integration tests
│   ├── utils/
│   │   ├── errors.js               # Operational AppError class
│   │   ├── roles.js                # Role hierarchy & fail-closed access logic
│   │   ├── session.js              # HMAC-SHA256 token signer/verifier & cookie options
│   │   └── validators.js           # Email, Notion UUID, URL & sort validators
│   ├── app.js                      # Express app factory (enables clean testing)
│   ├── server.js                   # Server entry point with startup readiness banner
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   │   └── login-hero.jpg      # Editorial architectural photography for Login Page
│   │   ├── components/
│   │   │   ├── AppShell.jsx        # Responsive sidebar, mobile drawer & user profile
│   │   │   ├── BrandMark.jsx       # Custom SVG logo mark
│   │   │   ├── ContentCard.jsx     # Content preview card
│   │   │   ├── NotionBlockRenderer.jsx # XSS-safe recursive Notion block renderer
│   │   │   ├── ProtectedRoute.jsx  # Auth & Admin route guards
│   │   │   ├── RoleBadge.jsx       # Semantic Admin/Manager/Employee badge
│   │   │   ├── StateViews.jsx      # Skeletons, ErrorState, EmptyState, Loader
│   │   │   └── UserAvatar.jsx      # Google avatar with initials fallback
│   │   ├── context/
│   │   │   └── AuthContext.jsx     # Session state, login, logout & 401 listener
│   │   ├── hooks/
│   │   │   └── useDocumentTitle.js # Dynamic page titles
│   │   ├── pages/
│   │   │   ├── AdminPage.jsx       # Content overview & live role management
│   │   │   ├── ContentDetailPage.jsx # Article reader with Notion blocks
│   │   │   ├── ContentListPage.jsx # Searchable, filterable, sortable library
│   │   │   ├── DashboardPage.jsx   # Welcome, KPIs, categories & recent docs
│   │   │   └── LoginPage.jsx       # Split enterprise Google SSO login page
│   │   ├── services/
│   │   │   └── api.js              # Fetch client with credentials: 'include'
│   │   ├── utils/
│   │   │   └── formatters.js       # Date, greeting, initials & badge helpers
│   │   ├── App.css                 # Complete component & responsive styles
│   │   ├── App.jsx                 # React Router routes
│   │   ├── index.css               # Design tokens & base typography
│   │   └── main.jsx                # React root entry point
│   ├── .env.example                # Public Vite env template
│   ├── index.html                  # Fonts, SEO meta & Google Identity Services script
│   ├── vite.config.js              # Dev server port 5173 & /api proxy
│   └── package.json
│
├── .env.example                    # Complete backend & frontend env reference
├── .gitignore                      # Protects .env, roles.local.json & node_modules
├── PRESENTATION_GUIDE.md           # Demo script + 22 viva Q&A
└── README.md                       # You are here
```

---

## 8. Notion Database Design & Setup

1. Go to [https://www.notion.so/my-integrations](https://www.notion.so/my-integrations) and click **New integration**.
2. Name it `Notion CMS Integration`, select your workspace, grant **Read content** capability (minimum privilege), and copy the **Internal Integration Secret** (`NOTION_API_KEY`).
3. Create a new full-page database in Notion named **`Notion CMS Content`**.
4. Configure these exact properties:

| Property Name | Notion Type | Allowed Options / Notes |
| --- | --- | --- |
| `Title` | Title | Article/document title |
| `Description` | Rich Text | Short summary shown on cards |
| `Category` | Select | e.g., `Policies`, `Engineering`, `HR`, `Operations`, `Leadership` |
| `Allowed Roles` | Multi-select | **`Admin`**, **`Manager`**, **`Employee`** |
| `Status` | Select | **`Draft`**, **`Published`** |
| `Created Date` | Date | Publication date (falls back to page creation time if empty) |
| `Author` | Rich Text | Author or department name |

5. Open each database row as a Notion page and write the actual article content using standard Notion blocks (headings, paragraphs, lists, callouts, quotes, code blocks, toggles, tables, images, bookmarks, dividers).
6. **CRITICAL**: Open the `Notion CMS Content` database, click **`•••` (top-right) → Connections → Connect to → `Notion CMS Integration`**. Without this step, the Notion API returns HTTP `404 object_not_found`.
7. Copy the **32-character database ID** from the browser URL:
   ```text
   https://www.notion.so/<workspace>/<DATABASE_ID_32_CHARS>?v=<view_id>
   ```
   Paste it into `backend/.env` as `NOTION_DATABASE_ID`.

---

## 9. Google OAuth 2.0 (SSO) Setup

1. Visit [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a project (e.g., `YZone-Notion-CMS`).
3. Navigate to **APIs & Services → OAuth consent screen**:
   - Choose **External** (or Internal for Google Workspace orgs).
   - Fill in App Name (`Notion CMS`), User Support Email, and Developer Contact Email.
   - Add your test Google accounts under **Test users** while in Testing mode.
4. Navigate to **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized JavaScript origins**:
     - `http://localhost:5173`
     - (Add your production HTTPS domain later.)
   - **Authorized redirect URIs**:
     - `http://localhost:5173`
5. Copy the generated **Client ID** (`xxxx.apps.googleusercontent.com`). Note: you do **not** need a Client Secret for the Google Identity Services ID token flow used here.
6. Set the same Client ID in:
   - `backend/.env` → `GOOGLE_CLIENT_ID`
   - `frontend/.env` → `VITE_GOOGLE_CLIENT_ID`

---

## 10. Environment Configuration

Copy the example templates:

- Copy `.env.example` → `backend/.env`
- Copy `frontend/.env.example` → `frontend/.env`

### Generate a strong `SESSION_SECRET`

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Example `backend/.env`

```env
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:5173

GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
NOTION_API_KEY=your_notion_integration_secret
NOTION_DATABASE_ID=your_notion_database_id

SESSION_SECRET=paste_your_generated_96_char_hex_secret_here
SESSION_TTL_HOURS=8
COOKIE_NAME=notion_cms_session
COOKIE_SAMESITE=lax
COOKIE_SECURE=false

ROLE_ASSIGNMENTS_JSON={"admin":["your-admin@gmail.com"],"manager":["your-manager@gmail.com"],"employee":["your-employee@gmail.com"]}
DEFAULT_ROLE=deny
```

### Example `frontend/.env`

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
```

> **Security Rule**: Never place `NOTION_API_KEY` or `SESSION_SECRET` inside `frontend/.env`. Vite bundles every `VITE_*` variable into client-side JavaScript.

---

## 11. Running Locally (Windows PowerShell)

### Prerequisites
- Node.js v18+ (`node -v`)
- npm (`npm -v`)
- Git

### 1. Install Dependencies & Start Backend (Terminal 1)

```powershell
cd Notion-CMS\backend
npm install
Copy-Item ..\.env.example .env
# Edit .env with your real Google Client ID, Notion API key, Database ID, SESSION_SECRET & emails
npm run dev
```

Verify backend health in a browser or PowerShell:

```powershell
Invoke-RestMethod http://localhost:5000/api/health
```

### 2. Install Dependencies & Start Frontend (Terminal 2)

```powershell
cd Notion-CMS\frontend
npm install
Copy-Item .env.example .env
# Edit .env with VITE_GOOGLE_CLIENT_ID
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## 12. REST API Documentation

Base URL: `http://localhost:5000/api`

| Method | Endpoint | Auth | Role | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/health` | Public | Any | Server health & safe readiness flags (no secrets) |
| `POST` | `/auth/google` | Public | Any | Verifies Google ID token, assigns role, sets HttpOnly cookie |
| `GET` | `/auth/me` | Required | Any | Returns current authenticated user & refreshed role |
| `POST` | `/auth/logout` | Public | Any | Clears the HttpOnly session cookie |
| `GET` | `/content` | Required | Any | Lists role-authorized published Notion pages (`?search=&category=&sort=`) |
| `GET` | `/content/:id` | Required | Any | Verifies RBAC **before** fetching Notion page blocks (`403` if denied) |
| `GET` | `/admin/overview` | Required | Admin | Published/draft counts, categories, role breakdown & full inventory |
| `GET` | `/admin/users` | Required | Admin | Lists email-to-role assignments & policy |
| `GET` | `/admin/roles` | Required | Admin | Role hierarchy matrix + current assignments |
| `PUT` | `/admin/roles` | Required | Admin | Assigns/updates email role (persisted to `roles.local.json`) |
| `DELETE` | `/admin/roles/:email` | Required | Admin | Removes email role assignment (protects last Admin) |

### Standard Error Response Format

```json
{
  "success": false,
  "error": {
    "code": "ACCESS_DENIED",
    "message": "You do not have permission to view this content."
  }
}
```

### HTTP Status Codes Used
- `200 OK` — Request succeeded
- `400 Bad Request` — Invalid email, role, Notion ID format, or missing token
- `401 Unauthorized` — Missing, invalid, tampered, or expired session cookie / invalid Google ID token
- `403 Forbidden` — Unverified Google email, unassigned role, unauthorized Notion content access, or non-Admin hitting `/api/admin/*`
- `404 Not Found` — Unknown API route or Notion resource not found
- `409 Conflict` — Attempt to demote/delete the last remaining Admin account
- `429 Too Many Requests` — Notion API rate limit hit
- `502 / 503` — Notion API or Google SSO not configured / unavailable

---

## 13. Role-Based Access Control (RBAC) Matrix

| Content Tag (`Allowed Roles`) | Admin | Manager | Employee |
| --- | :---: | :---: | :---: |
| `Employee` | Allowed | Allowed | Allowed |
| `Manager` | Allowed | Allowed | **HTTP 403** |
| `Admin` | Allowed | **HTTP 403** | **HTTP 403** |
| Untagged / Empty | Allowed | **HTTP 403** | **HTTP 403** |
| Draft (`Status != Published`) | Inventory only | **HTTP 403** | **HTTP 403** |
| Admin Console (`/api/admin/*`) | Allowed | **HTTP 403** | **HTTP 403** |

### Live Role Management & Persistence
- `ROLE_ASSIGNMENTS_JSON` in `backend/.env` provides the initial seed mapping.
- When an Admin assigns, changes, or removes a user in the Admin Console, changes are atomically persisted to `backend/config/roles.local.json` (gitignored).
- Every subsequent API request reads the updated role immediately — no server restart required, and revoked users lose access on their very next request.

---

## 14. Security Highlights

1. **Zero Frontend Secrets**: Only `VITE_API_BASE_URL` and the public `VITE_GOOGLE_CLIENT_ID` exist in React.
2. **Backend Token Verification**: Uses Google's official `google-auth-library` verifying cryptographic signature, audience, expiry, and `email_verified === true`.
3. **Hardened Session Cookies**: `HttpOnly` prevents JavaScript (`document.cookie`) theft; `SameSite=Lax` mitigates CSRF; `Secure` enforces HTTPS in production; signatures verified with `crypto.timingSafeEqual`.
4. **Fail-Closed Authorization**: Missing `Allowed Roles` defaults to Admin-only; missing role assignments default to HTTP `403` (`DEFAULT_ROLE=deny`).
5. **Pre-Fetch RBAC Check**: `GET /api/content/:id` checks database ownership, Published status, and Allowed Roles **before** requesting body blocks from Notion.
6. **XSS Immunity**: Notion rich text and blocks render purely as escaped React nodes — never `dangerouslySetInnerHTML`. Links are restricted to `http:` / `https:`.
7. **Strict CORS & Security Headers**: Restricted to `FRONTEND_URL`, disables `X-Powered-By`, sets `nosniff`, `DENY` framing, and `Referrer-Policy`.

---

## 15. Testing Instructions

### Automated Test Suite (Backend)

Run the Node.js automated test suite covering RBAC, Google auth verification, HMAC session integrity/tampering/expiration, Notion service transformation & error mapping, Admin endpoints, and last-Admin protection:

```powershell
cd Notion-CMS\backend
npm test
```

### Frontend Build & Lint Check

```powershell
cd Notion-CMS\frontend
npm run lint
npm run build
```

### Manual Verification with Postman

1. **Unauthenticated access**: `GET http://localhost:5000/api/content` → expect **`401 Unauthorized`**.
2. **Sign in via Browser** with an Employee Google account → copy the `notion_cms_session` cookie value from DevTools → Application → Cookies.
3. **Role Enforcement Check**:
   - `GET /api/content` with Employee cookie → expect only Employee-tagged items.
   - `GET /api/content/<ADMIN_PAGE_ID>` with Employee cookie → expect **`403 Forbidden`**.
   - `GET /api/admin/roles` with Employee or Manager cookie → expect **`403 Forbidden`**.
   - `GET /api/admin/roles` with Admin cookie → expect **`200 OK`**.
4. **Logout**: `POST /api/auth/logout` → subsequent `GET /api/auth/me` returns **`401 Unauthorized`**.

---

## 16. Screenshots

> Run the application with configured Google OAuth and Notion credentials to capture live authenticated screenshots for your internship report:
>
> - `docs/screenshots/login-page.png` — Split editorial Google SSO login screen
> - `docs/screenshots/dashboard.png` — Authenticated dashboard with role badge & category overview
> - `docs/screenshots/content-library.png` — Searchable, filterable Notion content cards
> - `docs/screenshots/content-detail.png` — Formatted Notion blocks reader
> - `docs/screenshots/admin-console.png` — Admin overview & live role management
> - `docs/screenshots/access-denied-403.png` — HTTP 403 unauthorized view

---

## 17. Future Enhancements

- In-memory short-TTL caching (e.g., 30s) or Notion webhook invalidation to reduce API latency at scale.
- Audit log of login events, HTTP 403 denials, and Admin role changes.
- Automated pagination load-more UI and full-text block search.
- Deployment blueprint (Render/Railway for backend HTTPS + Vercel/Netlify for frontend with `COOKIE_SAMESITE=none` and `COOKIE_SECURE=true`).
- Optional multi-workspace / department support.

---

**Developed as an individual internship project for The Yellow Network (YZone), GCT.**
