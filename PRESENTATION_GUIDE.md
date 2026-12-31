# Notion-Powered CMS with Google SSO & RBAC — Presentation & Viva Guide

**Internship Project | The Yellow Network (YZone), GCT**

---

## Part 1: Presentation Deck Outline (10–12 Slides)

### Slide 1 — Project Introduction
- **Title**: Notion-Powered CMS with Google SSO & Role-Based Access Control
- **Presenter**: Individual Internship Project — The Yellow Network (YZone), GCT
- **One-line pitch**: A secure web platform that turns a private Notion database into a role-aware internal knowledge base authenticated via Google Single Sign-On.

### Slide 2 — Problem Statement
- Internal policies, guides, and SOPs live inside Notion, which teams love for authoring.
- Sharing Notion pages publicly risks exposing **Admin** or **Manager**-only information.
- Duplicating Notion articles into another database creates stale content and maintenance overhead.
- Frontend-only access checks are insecure because users can call APIs directly.

### Slide 3 — Existing Approach vs. Proposed Solution
- **Existing**: Manual Notion sharing links, duplicated PDFs/CMS databases, or separate usernames/passwords.
- **Proposed**: Private Notion database behind an Express backend API + Google OAuth 2.0 SSO + server-enforced three-tier RBAC (`Admin`, `Manager`, `Employee`).

### Slide 4 — Project Objectives
1. Implement **Google Single Sign-On** with cryptographic backend ID token verification and secure sessions.
2. Fetch and render **live Notion content** (titles, metadata, formatted blocks) with zero database duplication.
3. Enforce **Role-Based Access Control** on the backend with HTTP `403` protection.
4. Provide a clean, responsive enterprise UI including Dashboard, Library, Reader, and Admin Console.

### Slide 5 — System Architecture
Explain the flow clearly from left to right:
1. React Frontend displays the Google Sign-In button (`Google Identity Services`).
2. User authenticates → Google returns a signed **ID Token**.
3. Frontend sends token to `POST /api/auth/google`.
4. Express verifies the token using `google-auth-library`, checks `email_verified`, resolves the user's role server-side, and sets an **HttpOnly HMAC-SHA256 signed session cookie**.
5. Protected requests hit Auth Middleware → RBAC Middleware → Official Notion SDK (`@notionhq/client`) → `Notion CMS Content` database.
6. Only authorized **Published** content returns to React.

### Slide 6 — Technology Stack
- **Frontend**: React 19, Vite, JavaScript, HTML5, Vanilla CSS3, React Router DOM, Lucide React, Google Identity Services.
- **Backend**: Node.js, Express.js, `@notionhq/client`, `google-auth-library`, `dotenv`, `cors`, `cookie-parser`, Node `crypto`.
- **Single Source of Truth**: Notion Database (no MongoDB/PostgreSQL required for content).

### Slide 7 — Google SSO Working Principle
- Uses OpenID Connect / OAuth 2.0 **ID Token flow**.
- Crucial security rule: **Authentication ≠ Authorization**.
  - Google proves *who* you are (`email`, `name`, `picture`, `email_verified`).
  - Our **Express server** decides *what* you can access (`Admin` / `Manager` / `Employee` or `403 Denied`).

### Slide 8 — Notion API Integration
- Database: `Notion CMS Content` with `Title`, `Description`, `Category`, `Allowed Roles`, `Status`, `Created Date`, `Author`.
- Private integration key (`NOTION_API_KEY`) stays strictly in `backend/.env`.
- Handles pagination (`has_more` / `next_cursor`), nested content blocks (headings, lists, callouts, quotes, code, toggles, tables, images, bookmarks), and clean user-facing error mapping.

### Slide 9 — Role-Based Access Control (RBAC)
- **Admin**: Sees `Admin`, `Manager`, and `Employee` published pages + Admin Console.
- **Manager**: Sees `Manager` and `Employee` published pages only.
- **Employee**: Sees `Employee` published pages only.
- **Fail-closed**: Pages without an `Allowed Roles` tag are visible to **Admin only**.
- **Pre-fetch check**: `GET /api/content/:id` returns HTTP `403` **before** fetching Notion body blocks.

### Slide 10 — Security Implementation
- Backend Google ID token verification + `email_verified` check.
- `HttpOnly`, `SameSite`, `Secure` cookies (inaccessible to JavaScript / XSS).
- Constant-time signature verification (`crypto.timingSafeEqual`).
- Live role re-check on every request (revocations take effect instantly).
- Restricted CORS origin, security headers, strict Notion UUID validation.
- XSS-safe React block rendering (no `dangerouslySetInnerHTML`).
- `.env` and `roles.local.json` excluded from Git.

### Slide 11 — Testing & Results
- Automated test suite (`npm test` in `backend/`) verifying:
  - Session creation, tampering rejection, and expiration.
  - Google token verification (valid, invalid, unverified email, missing token).
  - Exact RBAC enforcement across `Admin`, `Manager`, `Employee`, and unassigned accounts (`200` / `401` / `403`).
  - Notion metadata extraction, fail-closed untagged handling, pre-fetch RBAC blocking, block parsing, and error mapping.
  - Admin Console API authorization and last-Admin lockout protection.
- Frontend linting (`npm run lint`) and production build (`npm run build`) verified cleanly.
- *Note*: Live Google OAuth and live Notion workspace round-trips require inserting your real credentials into `backend/.env` and `frontend/.env`.

### Slide 12 — Challenges Faced, Future Scope & Conclusion
- **Challenges**:
  - Mapping diverse Notion block structures (nested lists, toggles, tables) safely without raw HTML.
  - Preventing privilege escalation and ensuring role changes apply immediately without re-login.
  - Handling Notion API edge cases cleanly (unshared DB `404`, missing properties, pagination).
- **Future Enhancements**: Caching/webhooks for faster load, audit logging, HTTPS cloud deployment.
- **Conclusion**: Successfully delivered a modular, secure, real-world CMS demonstrating modern authentication, API integration, and backend authorization.

---

## Part 2: Live Demonstration Flow (5 Minutes)

1. **Login Page (`/login`)**: Point out clean enterprise branding, Google SSO button, and live API health status footer.
2. **Sign in as Admin**: Show Dashboard (name, Google avatar, email, `Admin` badge, accessible count, categories, recent items).
3. **Open Content Library (`/content`)**: Demonstrate live search, category filter chips, and sorting.
4. **Open an Admin-only article (`/content/:id`)**: Show formatted Notion blocks (headings, callouts, code with Copy button, lists, tables).
5. **Show Admin Console (`/admin`)**: Show Published vs Draft counts, category bars, Notion inventory table, and role assignment form.
6. **Sign out → Sign in as Employee**: Show only Employee-tagged content appears and Admin Console is hidden.
7. **Security Proof (Postman / Direct URL)**: Copy the Admin-only article URL and open it as Employee → demonstrate **HTTP `403 Access Denied`** returned directly by the backend!

---

## Part 3: 22 Technical Viva Questions & Beginner-Friendly Answers

### 1. What is a CMS?
A **Content Management System (CMS)** is software that allows teams to create, organize, edit, and publish digital content (like articles, guides, or policies) without rewriting application code every time content changes.

### 2. Why did you use Notion as a headless CMS instead of a traditional database?
Notion provides a rich visual editor, version history, and collaboration features out of the box. Using it as the **single source of truth** means editors update content directly in Notion while our React app fetches and displays it dynamically — eliminating content duplication and synchronization bugs.

### 3. What is Single Sign-On (SSO)?
**SSO** allows users to log in once using a trusted identity provider (like Google) instead of creating and remembering a separate username and password for our app.

### 4. What is OAuth 2.0 (and OpenID Connect)?
**OAuth 2.0** is an industry-standard authorization framework that lets applications verify access with a provider like Google without ever seeing the user's password. **OpenID Connect (OIDC)** sits on top of OAuth 2.0 and provides identity proof in the form of a signed **ID token**.

### 5. What is Google Identity Services (GIS)?
**Google Identity Services** is Google's official modern JavaScript library for rendering the "Sign in with Google" button and securely obtaining a signed Google ID token in the browser.

### 6. What is an ID Token?
An **ID token** is a signed JSON Web Token (JWT) issued by Google containing verified user claims such as `sub` (unique Google user ID), `email`, `email_verified`, `name`, and `picture`. Our backend cryptographically verifies its signature before trusting any claim inside it.

### 7. Why can't we verify Google login only on the frontend?
Anything running in the browser can be inspected or forged by a user via DevTools or Postman. Only the **backend server** can securely verify Google's signature against Google's public keys, check `GOOGLE_CLIENT_ID`, and check `email_verified`.

### 8. What is the difference between Authentication and Authorization?
- **Authentication** asks: *"Who are you?"* (Solved by Google SSO).
- **Authorization** asks: *"What are you allowed to do or view?"* (Solved by our server-side RBAC system).

### 9. What is an API?
An **Application Programming Interface (API)** is a defined contract allowing two software systems to communicate over HTTP using structured data like JSON (e.g., React communicating with Express, or Express communicating with Notion).

### 10. What is the Notion API?
The **Notion API** is Notion's official REST API that lets authorized integrations programmatically query databases, retrieve page metadata, and read page content blocks over HTTPS using a secret integration token.

### 11. How is the Notion API key secured in your project?
`NOTION_API_KEY` is stored exclusively inside `backend/.env` (which is excluded from Git via `.gitignore`). The React frontend never receives or sees the Notion key — it only talks to our Express API.

### 12. What is Role-Based Access Control (RBAC)?
**RBAC** restricts system access based on a user's assigned role (`Admin`, `Manager`, or `Employee`) rather than configuring permissions manually for every single user on every single document.

### 13. Why is backend authorization necessary even if the frontend hides buttons?
Hiding a button or sidebar link is only a **UI convenience**, not security. An attacker can type `/content/<admin-id>` in the URL bar or send a request with Postman/curl. Our backend checks permissions on every request and returns **HTTP `403 Forbidden`**.

### 14. What is the difference between HTTP 401 and HTTP 403?
- **401 Unauthorized**: We do not know who you are (missing, invalid, or expired session cookie).
- **403 Forbidden**: We know who you are, but your role does not have permission to access this resource.

### 15. What is middleware in Express.js?
**Middleware** is a function that runs in the request-response pipeline before the final route controller. Examples in this project: `cors`, `cookieParser`, `securityHeaders`, `requireAuth` (verifies session cookie), `requireRole('Admin')` (enforces HTTP `403`), and `errorHandler`.

### 16. Why do you use `HttpOnly` cookies instead of `localStorage` for sessions?
Tokens stored in `localStorage` can be read by any JavaScript running on the page (making them vulnerable to **XSS attacks**). An `HttpOnly` cookie is automatically attached by the browser on API requests and **cannot be read by JavaScript** (`document.cookie` cannot see it).

### 17. What do `SameSite` and `Secure` cookie attributes do?
- `SameSite=Lax` helps protect against Cross-Site Request Forgery (**CSRF**) attacks.
- `Secure` guarantees the browser only sends the cookie over encrypted **HTTPS** connections in production.

### 18. What is `crypto.timingSafeEqual` and why did you use it?
It compares two cryptographic signatures in constant time regardless of where the first mismatch occurs, preventing **timing side-channel attacks** that could otherwise leak information about a valid HMAC signature.

### 19. How do you prevent XSS when rendering Notion content?
We **never** use `dangerouslySetInnerHTML`. The backend transforms Notion blocks into clean JSON objects, sanitizes links to allow only `http:` / `https:`, and the frontend renders them using standard escaped React JSX elements.

### 20. What happens if a Notion page is published without any `Allowed Roles` selected?
Our app follows the **fail-closed security principle**: untagged pages are hidden from `Employee` and `Manager` users and visible **only to `Admin`**, preventing accidental leaks of confidential documents.

### 21. Why does your backend check authorization *before* fetching Notion page blocks?
Checking `Status` and `Allowed Roles` on the retrieved page metadata first ensures unauthorized users never trigger unnecessary Notion block API calls and restricted body text is never even loaded into memory for an unauthorized request.

### 22. How do Admin role changes take effect without making users log out?
Our `requireAuth` middleware validates the signed session cookie **and** re-queries `roleService.getRoleForEmail(email)` on every single request. So when an Admin promotes, demotes, or removes an email, the new permissions apply immediately on the user's next API call.
