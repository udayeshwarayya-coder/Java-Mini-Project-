import React, { useState } from 'react';
import { Copy, Check, CheckSquare, Square } from 'lucide-react';
import {
  ENV_EXAMPLE_CONTENT,
  JAVA_PROJECT_FILES,
  SUPABASE_SCHEMA_SQL,
} from '../data/javaProjectFiles';

type SubTabKey = 'env' | 'deploy' | 'fixes' | 'troubleshoot' | 'viva';

interface EnvVarSpec {
  name: string;
  required: boolean;
  example: string;
  purpose: string;
}

const ENV_VARS: EnvVarSpec[] = [
  {
    name: 'PORT',
    required: false,
    example: '8080',
    purpose: 'HTTP port injected by hosting platform. Spring Boot binds ${PORT:${SERVER_PORT:8080}}.',
  },
  {
    name: 'SERVER_PORT',
    required: false,
    example: '8080',
    purpose: 'Local fallback port when PORT is not set.',
  },
  {
    name: 'DB_URL',
    required: true,
    example: 'jdbc:postgresql://aws-0-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=require',
    purpose: 'Supabase Session Pooler JDBC URL (port 5432) with mandatory SSL.',
  },
  {
    name: 'DB_USERNAME',
    required: true,
    example: 'postgres.YOUR_PROJECT_REF',
    purpose: 'Session pooler username from Supabase Connect modal.',
  },
  {
    name: 'DB_PASSWORD',
    required: true,
    example: '(secret database password)',
    purpose: 'PostgreSQL password chosen when creating your Supabase project.',
  },
  {
    name: 'SUPABASE_URL',
    required: true,
    example: 'https://YOUR_PROJECT_REF.supabase.co',
    purpose: 'Project API base URL used for Storage uploads and SSRF host validation.',
  },
  {
    name: 'SUPABASE_SERVICE_ROLE_KEY',
    required: true,
    example: '(secret service_role JWT)',
    purpose: 'Server-side only key to upload/delete images in Supabase Storage.',
  },
  {
    name: 'SUPABASE_BUCKET',
    required: true,
    example: 'activity-photos',
    purpose: 'Public Storage bucket storing activity photos (never saved to container disk).',
  },
  {
    name: 'ADMIN_USERNAME',
    required: true,
    example: 'admin',
    purpose: 'Username for Department Admin sign-in.',
  },
  {
    name: 'ADMIN_PASSWORD',
    required: true,
    example: '(strong password, 12+ chars)',
    purpose: 'BCrypt-hashed in memory at startup for login verification.',
  },
  {
    name: 'AUTH_SESSION_SECRET',
    required: true,
    example: '(output of: openssl rand -hex 32)',
    purpose: 'HMAC-SHA256 key signing the stateless DEPT_AUTH cookie across restarts & replicas.',
  },
  {
    name: 'COOKIE_SECURE',
    required: false,
    example: 'true (prod) / false (localhost HTTP)',
    purpose: 'Enforces HTTPS-only cookie transmission in production; set false only for http://localhost.',
  },
  {
    name: 'GEMINI_API_KEY',
    required: false,
    example: '(server-side Gemini API key)',
    purpose: 'Optional key powering "Draft with AI". App runs normally if omitted.',
  },
  {
    name: 'APP_COLLEGE_NAME',
    required: false,
    example: 'VTU Affiliated Engineering College',
    purpose: 'Default college name printed on report cover and certificate pages.',
  },
  {
    name: 'APP_DEPARTMENT_NAME',
    required: false,
    example: 'Department of Computer Science and Engineering',
    purpose: 'Default department name shown in running headers and report sheets.',
  },
  {
    name: 'APP_ACADEMIC_YEAR',
    required: false,
    example: '2026-27',
    purpose: 'Default academic year pre-filled in new report drafts.',
  },
];

const AUDIT_FIXES = [
  {
    file: 'SecurityConfig.java + StatelessTokenService.java + StatelessAuthFilter.java',
    issue: 'Default JSESSIONID HTTP sessions lived in server RAM and broke on container restarts or multiple instances.',
    fix: 'Switched to SessionCreationPolicy.STATELESS with NullRequestCache, HMAC-SHA256 signed HttpOnly DEPT_AUTH cookies (8h TTL), and CookieCsrfTokenRepository.withHttpOnlyFalse().',
  },
  {
    file: 'application.yml + HomeController.java',
    issue: 'Did not bind PORT env var, had no /health probe, and Hikari pool defaults were oversized for Supabase free-tier poolers.',
    fix: 'Bound ${PORT:${SERVER_PORT:8080}}, added forward-headers-strategy: framework, tuned Hikari (max-pool-size: 3, min-idle: 0), added GET /health returning {"status":"ok"}, and kept multipart file-size-threshold at 5MB (in-memory, no temp disk files).',
  },
  {
    file: 'database/schema.sql',
    issue: 'Earlier typo BIGGENERATED ALWAYS AS IDENTITY failed in PostgreSQL.',
    fix: 'Corrected to BIGINT GENERATED ALWAYS AS IDENTITY on both activities and activity_photos tables.',
  },
  {
    file: 'SupabaseStorageServiceImpl.java',
    issue: 'URLEncoder.encode turns spaces into "+" which can break Supabase Storage object URLs.',
    fix: 'Chained .replace("+", "%20") in encodePathSegments() for RFC 3986 path encoding.',
  },
  {
    file: 'ReportRepository.java',
    issue: 'LEFT JOIN FETCH r.versions without DISTINCT could duplicate parent Report rows.',
    fix: 'Changed JPQL to SELECT DISTINCT r FROM Report r LEFT JOIN FETCH r.versions WHERE r.id = :id.',
  },
  {
    file: 'ReportServiceImpl.java',
    issue: 'reportCode used count() + 1 (collides with UNIQUE constraint after a delete), and saveEdits overwrote the entire DTO (wiping omitted activities/photos).',
    fix: 'Switched reportCode to collision-safe UUID suffix and rewrote saveEdits to merge only submitted editable fields onto the existing parsed ReportContentDto.',
  },
  {
    file: 'ReportExportServiceImpl.java',
    issue: 'PDF footer lacked total page count, Word export hardcoded JPEG even for PNGs, fetchPhotoBytesSafely checked only https:// (SSRF risk), and null fields could throw NPEs.',
    fix: 'Added OpenPDF PdfTemplate for "Page X of Y", PNG/JPEG magic-byte detection for Apache POI, host-pinned SSRF check against SupabaseProperties.normalizedBaseUrl(), 4 MB download cap, and null-safe helpers.',
  },
  {
    file: 'ReportController.java + GlobalExceptionHandler.java',
    issue: 'Invalid state transitions (e.g. approving a DRAFT) and missing GEMINI_API_KEY produced unformatted 500 pages instead of clear messages.',
    fix: 'Added try/catch redirecting with errorMessage flash attributes on MVC routes, JSON 400/503 responses on /reports/ai-draft, and a domain-rule handler in GlobalExceptionHandler.',
  },
  {
    file: 'templates/reports/preview.html',
    issue: 'Read hidden _csrf input instead of XSRF-TOKEN cookie (403 on AI draft under stateless CSRF), missed errorMessage banner, and lacked inputs for activity narratives and photo captions.',
    fix: 'Added readCookie("XSRF-TOKEN") header X-XSRF-TOKEN, errorMessage alert, preparedBy/signatory fields, and per-activity objectives, description, outcomes, and photo caption inputs.',
  },
];

const TROUBLESHOOT_ITEMS = [
  {
    symptom: 'Connection refused or "prepared statement S_1 already exists"',
    cause: 'Using Transaction Pooler (port 6543) or Direct IPv6 host without SSL.',
    fix: 'Switch DB_URL to Supabase Session Pooler on port 5432 with ?sslmode=require.',
  },
  {
    symptom: 'Container stops or health check fails on deploy',
    cause: 'Platform expects the server to listen on its injected PORT variable.',
    fix: 'Verify Dockerfile.vercel CMD passes -Dserver.port=${PORT:-8080} and check GET /health returns 200 OK.',
  },
  {
    symptom: 'Login succeeds but redirects straight back to /login',
    cause: 'Running locally on http://localhost:8080 while COOKIE_SECURE=true.',
    fix: 'Set COOKIE_SECURE=false only for local HTTP testing; keep COOKIE_SECURE=true in production HTTPS.',
  },
  {
    symptom: 'Users get signed out after redeploy or scaling',
    cause: 'AUTH_SESSION_SECRET is missing or differs across instances.',
    fix: 'Set one shared 32+ char AUTH_SESSION_SECRET (openssl rand -hex 32) in the hosting dashboard.',
  },
  {
    symptom: '403 Forbidden when clicking "Draft with AI"',
    cause: 'Missing X-XSRF-TOKEN header on fetch POST.',
    fix: 'Confirm preview.html sends X-XSRF-TOKEN read from the XSRF-TOKEN cookie and cookies are allowed.',
  },
  {
    symptom: '"Total photo size exceeds 4.00 MB"',
    cause: 'Combined size of all uploaded files in one submit exceeds 4,194,304 bytes.',
    fix: 'Compress images below 4 MB total or upload fewer photos per submission (JPG, PNG, or WEBP only).',
  },
  {
    symptom: '503 "GEMINI_API_KEY environment variable is not configured"',
    cause: 'Optional Gemini key is unset.',
    fix: 'Add GEMINI_API_KEY in server environment variables, or edit report text manually without AI.',
  },
  {
    symptom: 'Photos missing inside exported PDF/Word',
    cause: 'Supabase bucket is private or photo URL host does not match SUPABASE_URL.',
    fix: 'Set the activity-photos bucket to Public and ensure SUPABASE_URL matches the exact project ref.',
  },
];

const TEST_CHECKLIST = [
  'Open GET /health and confirm HTTP 200 {"status":"ok"}.',
  'Verify public browsing of /, /activities, and /activities/{id} works without logging in.',
  'Confirm /activities/new and /reports redirect unauthenticated visitors to /login.',
  'Log in as Admin, restart the server (with same AUTH_SESSION_SECRET), refresh /reports — confirm still signed in.',
  'Create an activity with JPEG + PNG photos under 4 MB total; verify files appear in Supabase Storage bucket.',
  'Try uploading > 4 MB total or a renamed .txt file as .jpg; verify clear error message and zero partial uploads.',
  'Search activities by title, venue, coordinator, resource person, and filter by type.',
  'Generate a DRAFT report for a date range and another for a single activity.',
  'Edit certificate text, one activity description, one photo caption, and conclusion; save and verify version increments to v2.',
  'Test "Draft with AI" on short bullet notes (with GEMINI_API_KEY set) and confirm it invents no extra numbers.',
  'Verify /reports/{id}/export/pdf and /export/docx return HTTP 403 while status is DRAFT or UNDER_REVIEW.',
  'Restore v1 from Version History; verify it creates a new DRAFT version without deleting v2.',
  'Submit for Review → Approve Final → download both PDF ("Page X of Y") and Word (.docx with PNG/JPEG embedded).',
  'Delete a test activity and verify its photos are removed from both PostgreSQL and Supabase Storage.',
];

const VIVA_QA = [
  {
    q: 'Why did you use Spring Boot with layered architecture (Controller, Service, Repository, Model)?',
    a: 'Separation of concerns keeps HTTP routing (Controller), business rules and transactions (Service), SQL/JPA queries (Repository), and data mapping (Model/DTO) independent, making the app easier to test, secure, and maintain.',
  },
  {
    q: 'How are photos handled without storing files on the web server disk?',
    a: 'Uploaded MultipartFile bytes stay in memory (file-size-threshold: 5MB), are validated by MIME type and magic bytes under a 4 MB total cap, then pushed directly over HTTPS to Supabase Storage using Java 17 HttpClient. Only metadata and public URLs are stored in PostgreSQL.',
  },
  {
    q: 'How does your login stay stateless across restarts and multiple instances?',
    a: 'Instead of server-side HttpSession (JSESSIONID), Spring Security uses SessionCreationPolicy.STATELESS. On login, StatelessTokenService signs username, role, and expiry with HMAC-SHA256 into an HttpOnly, SameSite=Lax, Secure cookie (DEPT_AUTH) verified on every request by StatelessAuthFilter.',
  },
  {
    q: 'Why use the Supabase Session Pooler (port 5432) with a small HikariCP pool?',
    a: 'Supabase free-tier PostgreSQL limits concurrent connections. Setting Hikari maximum-pool-size=3 and minimum-idle=0 prevents connection exhaustion during autoscaling, while Session Pooler on port 5432 supports IPv4 containers, SSL (sslmode=require), and JPA prepared statements.',
  },
  {
    q: 'How do you protect against invalid uploads and spoofing?',
    a: 'The server enforces a 4 MB total request cap, checks an allowlist of image/jpeg, image/png, and image/webp, validates binary magic bytes (e.g., FF D8 FF for JPEG, 89 50 4E 47 for PNG), sanitizes filenames, and rolls back already-uploaded files if any file in the batch fails.',
  },
  {
    q: 'How do you guarantee a report cannot be downloaded before HOD approval?',
    a: 'Both the UI and backend enforce the state machine DRAFT → UNDER_REVIEW → FINAL. ReportController checks report.isFinalApproved() and returns HTTP 403 Forbidden, and ReportExportServiceImpl repeats the guard before generating PDF or Word bytes.',
  },
  {
    q: 'How does version history work when an already-FINAL report is edited?',
    a: 'Every save, submit, approve, or restore creates an immutable snapshot row in report_versions with incremented version_number and JSON content. Editing a FINAL report automatically resets its status back to DRAFT and clears approved_by/approved_at so it must be re-approved.',
  },
  {
    q: 'What prevents Server-Side Request Forgery (SSRF) during PDF and Word export?',
    a: 'Before downloading photo URLs to embed in PDF/Word, ReportExportServiceImpl parses the URI and requires https scheme, an exact host match with SUPABASE_URL, the /storage/v1/object/public/ path prefix, and a 4 MB response size cap.',
  },
  {
    q: 'How do you keep the Gemini "Draft with AI" feature accurate and safe?',
    a: 'The Gemini API key stays strictly server-side in GEMINI_API_KEY, never exposed to browsers. The system instruction restricts rewriting to provided facts only, sets store=false, and treats the feature as optional so editing still works if the key is absent.',
  },
  {
    q: 'Why use a multi-stage Dockerfile.vercel for deployment?',
    a: 'Stage 1 uses maven:3.9.9-eclipse-temurin-17-alpine to compile and cache dependencies into a single JAR. Stage 2 copies only the JAR into eclipse-temurin:17-jre-alpine under a non-root user, shrinking the image, reducing attack surface, and binding dynamically to PORT.',
  },
];

const REPORT_OUTLINE = [
  'Title Page (VTU emblem, project title, USN, student names, guide, college, AY 2026–27)',
  'Certificate Page (Principal, HOD, Project Guide & Examiners signature blocks)',
  'Declaration & Acknowledgement',
  'Abstract & Keywords (150–250 words)',
  'Table of Contents, List of Figures, List of Tables & Abbreviations',
  'Chapter 1: Introduction — background, problem statement, objectives, scope, report organization',
  'Chapter 2: Literature Survey & Requirement Analysis — existing manual workflow vs proposed system, functional & non-functional requirements, hardware/software specs',
  'Chapter 3: System Design — 3-tier & OOP layered architecture diagram, ER diagram (4 tables), DFD (Level 0 & 1), approval state diagram (DRAFT → UNDER_REVIEW → FINAL), sequence diagram (upload & export)',
  'Chapter 4: Implementation — Java 17/Spring Boot stack, key code snippets (StatelessTokenService, SupabaseStorageServiceImpl, ReportExportServiceImpl, GeminiDraftServiceImpl), security & validation design',
  'Chapter 5: Testing & Verification — unit/integration strategy, test case table (positive, negative, 4 MB cap, CSRF, SSRF, approval lock), deployment verification checklist',
  'Chapter 6: Deployment & Operations — Supabase pooler setup, Dockerfile.vercel multi-stage build, environment variable matrix, troubleshooting guide',
  'Chapter 7: Results & Screenshots — Overview 3D hero, Activities CRUD, Report Builder preview, Version History, exported PDF & Word sample pages',
  'Chapter 8: Conclusion & Future Enhancements — multi-department RBAC, digital e-signatures, scheduled annual reports, NAAC/NBA criteria tagging',
  'References (Spring Boot 3 docs, Supabase docs, OpenPDF, Apache POI, OWASP Cheat Sheets)',
  'Appendix A: database/schema.sql & Dockerfile.vercel · Appendix B: User Manual',
];

export const DeployDocsView: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTabKey>('deploy');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  const dockerfileContent =
    JAVA_PROJECT_FILES.find((f) => f.path === 'Dockerfile.vercel')?.content ?? '';
  const dockerignoreContent =
    JAVA_PROJECT_FILES.find((f) => f.path === '.dockerignore')?.content ?? '';

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const toggleCheck = (idx: number) => {
    setChecked((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const completedCount = Object.values(checked).filter(Boolean).length;

  const subTabs: Array<{ key: SubTabKey; label: string }> = [
    { key: 'deploy', label: 'Vercel & Docker' },
    { key: 'env', label: 'SQL & Env Vars' },
    { key: 'fixes', label: `Audit & Fixes (${AUDIT_FIXES.length})` },
    { key: 'troubleshoot', label: 'Troubleshoot & Tests' },
    { key: 'viva', label: 'Viva & Report Outline' },
  ];

  const renderCodeBlock = (key: string, title: string, subtitle: string, content: string) => (
    <div className="overflow-hidden rounded-xl border border-[#292524] bg-[#1C1917]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#292524] bg-[#24201D] px-5 py-3.5">
        <div>
          <p className="font-mono text-xs font-medium text-[#F8F6F1]">{title}</p>
          <p className="mt-0.5 text-[11px] text-[#A8A29E]">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => handleCopy(key, content)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#44403C] bg-[#292524] px-3 py-1.5 text-xs font-medium text-[#F8F6F1] transition-colors hover:bg-[#3A3532]"
        >
          {copiedKey === key ? (
            <Check className="h-3.5 w-3.5 text-[#86EFAC]" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copiedKey === key ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="code-scroll max-h-[380px] overflow-auto p-5 font-mono text-xs leading-6 text-[#E7E5E4]">
        {content}
      </pre>
    </div>
  );

  return (
    <section className="space-y-8">
      <div className="border-b border-[#E2DDD3] pb-6">
        <p className="text-xs font-medium text-[#78716C]">
          Stateless Spring Boot 3 · Supabase Session Pooler · Multi-Stage Docker · VTU Docs
        </p>
        <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1C1917]">
          Deployment, Audit &amp; Viva Handbook
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
          Everything needed to deploy cleanly with Supabase, inspect the bug fixes made across
          earlier files, troubleshoot issues, run the test checklist, and prepare for your VTU
          viva and project report.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-1 rounded-lg bg-[#F1EDE5] p-1">
          {subTabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setSubTab(t.key)}
              className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                subTab === t.key
                  ? 'bg-white text-[#1C1917] shadow-sm'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── VERCEL & DOCKER ── */}
      {subTab === 'deploy' && (
        <div className="space-y-8">
          <div className="rounded-xl border border-[#D6CEBE] bg-[#F1EDE5]/60 p-5 text-sm leading-relaxed text-[#57534E]">
            <span className="font-semibold text-[#1C1917]">Important note about Vercel:</span>{' '}
            Standard Vercel Serverless Functions target Node.js, Python, and Go and do not run a
            Java 17 Spring Boot server directly. Keep <span className="font-mono text-xs">Dockerfile.vercel</span>{' '}
            for container-enabled Vercel deployments — or deploy the exact same Dockerfile unchanged
            on any container host (Render, Railway, Fly.io, or Google Cloud Run) with zero code
            changes, since the server listens on <span className="font-mono text-xs">PORT</span> and is 100% stateless.
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-[#E2DDD3] bg-white p-6">
              <span className="font-mono text-xs font-medium text-[#1E3A8A]">Phase 01</span>
              <h3 className="mt-1.5 font-serif text-lg font-semibold text-[#1C1917]">
                Supabase Setup
              </h3>
              <ol className="mt-3 list-decimal space-y-2 pl-4 text-sm leading-relaxed text-[#57534E]">
                <li>Create a free project at supabase.com and save your database password.</li>
                <li>Open SQL Editor → New Query, paste <span className="font-mono text-xs">database/schema.sql</span>, click Run.</li>
                <li>Verify Storage has a public bucket named <span className="font-mono text-xs">activity-photos</span> (4 MB limit).</li>
                <li>Click <strong>Connect → Session Pooler</strong> (port <strong>5432</strong>) and copy host &amp; username. Append <span className="font-mono text-xs">?sslmode=require</span>.</li>
                <li>Under Project Settings → API, copy <span className="font-mono text-xs">SUPABASE_URL</span> and <span className="font-mono text-xs">service_role</span> key.</li>
              </ol>
            </div>

            <div className="rounded-xl border border-[#E2DDD3] bg-white p-6">
              <span className="font-mono text-xs font-medium text-[#1E3A8A]">Phase 02</span>
              <h3 className="mt-1.5 font-serif text-lg font-semibold text-[#1C1917]">
                GitHub Upload
              </h3>
              <ol className="mt-3 list-decimal space-y-2 pl-4 text-sm leading-relaxed text-[#57534E]">
                <li>Download the complete ZIP from the <strong>Source Code</strong> tab and unzip it.</li>
                <li>Confirm <span className="font-mono text-xs">.env</span> and <span className="font-mono text-xs">target/</span> are NOT in the folder (only <span className="font-mono text-xs">.env.example</span>).</li>
                <li>Create a new GitHub repository (private recommended).</li>
                <li>Run <span className="font-mono text-xs">git init</span>, <span className="font-mono text-xs">git add .</span>, <span className="font-mono text-xs">git commit -m &quot;Initial deploy&quot;</span>.</li>
                <li>Add remote origin and run <span className="font-mono text-xs">git push -u origin main</span>.</li>
              </ol>
            </div>

            <div className="rounded-xl border border-[#E2DDD3] bg-white p-6">
              <span className="font-mono text-xs font-medium text-[#1E3A8A]">Phase 03</span>
              <h3 className="mt-1.5 font-serif text-lg font-semibold text-[#1C1917]">
                Vercel / Container Deploy
              </h3>
              <ol className="mt-3 list-decimal space-y-2 pl-4 text-sm leading-relaxed text-[#57534E]">
                <li>Import your GitHub repo in your Vercel container project (or Render/Railway/Cloud Run).</li>
                <li>Select Dockerfile path: <span className="font-mono text-xs">Dockerfile.vercel</span>.</li>
                <li>Generate a secret: <span className="font-mono text-xs">openssl rand -hex 32</span>.</li>
                <li>Add every required environment variable from the <strong>SQL &amp; Env Vars</strong> tab, with <span className="font-mono text-xs">COOKIE_SECURE=true</span>.</li>
                <li>Deploy and open <span className="font-mono text-xs">/health</span> — expect <span className="font-mono text-xs">{`{"status":"ok"}`}</span>.</li>
              </ol>
            </div>
          </div>

          <div className="space-y-6">
            {renderCodeBlock(
              'dockerfile',
              'Dockerfile.vercel',
              'Multi-stage Maven + eclipse-temurin:17-jre-alpine build · non-root user · binds $PORT',
              dockerfileContent
            )}
            {renderCodeBlock(
              'dockerignore',
              '.dockerignore',
              'Excludes .env secrets, target/, IDE files, logs, and database scripts from image builds',
              dockerignoreContent
            )}
          </div>
        </div>
      )}

      {/* ── SQL & ENV VARS ── */}
      {subTab === 'env' && (
        <div className="space-y-8">
          <div className="overflow-hidden rounded-xl border border-[#E2DDD3] bg-white">
            <div className="border-b border-[#E2DDD3] px-5 py-4">
              <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                Complete Environment Variable Reference
              </h3>
              <p className="mt-0.5 text-xs text-[#78716C]">
                Set these in your hosting dashboard for production, or in local .env (with COOKIE_SECURE=false on http://localhost:8080).
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="border-b border-[#E2DDD3] bg-[#F8F6F1] text-[#57534E]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Variable</th>
                    <th className="px-4 py-3 font-semibold">Required</th>
                    <th className="px-4 py-3 font-semibold">Example Value</th>
                    <th className="px-4 py-3 font-semibold">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBE6DF]">
                  {ENV_VARS.map((v) => (
                    <tr key={v.name} className="align-top">
                      <td className="whitespace-nowrap px-4 py-3 font-mono font-medium text-[#1E3A8A]">
                        {v.name}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#57534E]">
                        {v.required ? 'Yes' : 'Optional'}
                      </td>
                      <td className="max-w-[240px] break-all px-4 py-3 font-mono text-[11px] text-[#57534E]">
                        {v.example}
                      </td>
                      <td className="px-4 py-3 leading-relaxed text-[#57534E]">{v.purpose}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {renderCodeBlock(
            'sql',
            'database/schema.sql',
            'Paste into Supabase SQL Editor to create tables, indexes, trigger, and 4 MB activity-photos bucket',
            SUPABASE_SCHEMA_SQL
          )}
          {renderCodeBlock(
            'env',
            '.env.example',
            'Copy to .env for local development — never commit real secrets to Git',
            ENV_EXAMPLE_CONTENT
          )}
        </div>
      )}

      {/* ── AUDIT & FIXES ── */}
      {subTab === 'fixes' && (
        <div className="space-y-4">
          {AUDIT_FIXES.map((item) => (
            <div key={item.file} className="rounded-xl border border-[#E2DDD3] bg-white p-5">
              <p className="font-mono text-xs font-medium text-[#1E3A8A]">{item.file}</p>
              <p className="mt-2 text-sm text-[#57534E]">
                <strong className="text-[#1C1917]">Found:</strong> {item.issue}
              </p>
              <p className="mt-1.5 text-sm text-[#57534E]">
                <strong className="text-[#15803D]">Fixed:</strong> {item.fix}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* ── TROUBLESHOOTING & TEST CHECKLIST ── */}
      {subTab === 'troubleshoot' && (
        <div className="space-y-8">
          <div className="overflow-hidden rounded-xl border border-[#E2DDD3] bg-white">
            <div className="border-b border-[#E2DDD3] px-5 py-4">
              <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                Troubleshooting Guide
              </h3>
            </div>
            <div className="divide-y divide-[#EBE6DF]">
              {TROUBLESHOOT_ITEMS.map((item) => (
                <div key={item.symptom} className="grid gap-2 px-5 py-4 md:grid-cols-3 md:gap-6">
                  <p className="text-sm font-semibold text-[#1C1917]">{item.symptom}</p>
                  <p className="text-xs leading-relaxed text-[#57534E]">
                    <span className="font-semibold text-[#78716C]">Cause: </span>
                    {item.cause}
                  </p>
                  <p className="text-xs leading-relaxed text-[#57534E]">
                    <span className="font-semibold text-[#1E3A8A]">Fix: </span>
                    {item.fix}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#E2DDD3] bg-white p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                End-to-End Test Checklist
              </h3>
              <span className="font-mono text-xs text-[#78716C] tabular-nums">
                {completedCount} / {TEST_CHECKLIST.length} verified
              </span>
            </div>
            <ul className="space-y-2.5">
              {TEST_CHECKLIST.map((line, idx) => {
                const isDone = Boolean(checked[idx]);
                return (
                  <li key={line}>
                    <button
                      type="button"
                      onClick={() => toggleCheck(idx)}
                      className="flex w-full items-start gap-3 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-[#F8F6F1]"
                    >
                      {isDone ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A8A]" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#A8A29E]" />
                      )}
                      <span className={isDone ? 'text-[#78716C] line-through' : 'text-[#1C1917]'}>
                        {line}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {/* ── VIVA & REPORT OUTLINE ── */}
      {subTab === 'viva' && (
        <div className="space-y-8">
          <div className="space-y-4">
            <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
              10 VTU Viva Questions &amp; Answers
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              {VIVA_QA.map((item, idx) => (
                <div key={item.q} className="rounded-xl border border-[#E2DDD3] bg-white p-5">
                  <p className="font-mono text-[11px] font-medium text-[#1E3A8A]">
                    Q{String(idx + 1).padStart(2, '0')}
                  </p>
                  <h4 className="mt-1 font-serif text-base font-semibold leading-snug text-[#1C1917]">
                    {item.q}
                  </h4>
                  <p className="mt-2 text-xs leading-relaxed text-[#57534E]">{item.a}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#E2DDD3] bg-white p-6">
            <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
              VTU Mini Project Report Outline
            </h3>
            <p className="mt-1 text-xs text-[#78716C]">
              Recommended chapter sequence for submission, spiral binding, and external viva review.
            </p>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[#57534E]">
              {REPORT_OUTLINE.map((entry) => (
                <li key={entry}>{entry}</li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
};
