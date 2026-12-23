import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  generateReportDocxBuffer,
  generateReportPdfBuffer,
  type ExportActivityEntry,
  type ExportReportContent,
  type ExportReportStatus,
} from './serverReportExporter.ts';

dotenv.config();

const geminiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

type ActivityType =
  | 'WORKSHOP'
  | 'SEMINAR'
  | 'FDP'
  | 'HACKATHON'
  | 'INDUSTRIAL_VISIT';

interface ActivityPhoto {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  url: string;
  storagePath: string;
  caption?: string;
}

interface ActivityRecord {
  id: string;
  accessionNo: string;
  title: string;
  type: ActivityType;
  date: string;
  venue: string;
  coordinator: string;
  resourcePerson: string;
  participantCount: number;
  objectives: string;
  description: string;
  outcomes: string;
  photos: ActivityPhoto[];
  createdAt: string;
  updatedAt: string;
}

const VALID_TYPES = new Set<ActivityType>([
  'WORKSHOP',
  'SEMINAR',
  'FDP',
  'HACKATHON',
  'INDUSTRIAL_VISIT',
]);

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_TOTAL_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB strict total cap

// ── Security & Auth state (env var overrides claimed first-run hash) ──
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ENV_ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'admin').trim();
const ENV_ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || '').trim();

let claimedAdmin: { username: string; salt: string; hash: string } | null = null;

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: username, exp: Date.now() + 8 * 60 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string | undefined): { username: string } | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  if (!safeEqualHex(sig, expected)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    if (!decoded.sub || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return { username: decoded.sub };
  } catch {
    return null;
  }
}

function extractBearer(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const session = verifyToken(extractBearer(req));
  if (!session) {
    res.status(401).json({ error: 'Admin sign-in is required to perform this action.' });
    return;
  }
  (req as Request & { adminUser?: string }).adminUser = session.username;
  next();
}

function getAdminUser(req: Request): string {
  return (req as Request & { adminUser?: string }).adminUser || 'admin';
}

interface StoredReportVersion {
  versionNumber: number;
  statusAtSave: ExportReportStatus;
  savedBy: string;
  savedAt: string;
  changeNote: string;
  content: ExportReportContent;
}

interface StoredReport {
  id: string;
  reportCode: string;
  scopeType: 'DATE_RANGE' | 'SINGLE_ACTIVITY';
  dateFrom: string | null;
  dateTo: string | null;
  activityId: string | null;
  status: ExportReportStatus;
  currentVersion: number;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  content: ExportReportContent;
  versions: StoredReportVersion[];
}

function cloneContent(content: ExportReportContent): ExportReportContent {
  return JSON.parse(JSON.stringify(content)) as ExportReportContent;
}

function mapActivityToEntry(a: ActivityRecord): ExportActivityEntry {
  return {
    activityId: a.id,
    accessionNo: a.accessionNo,
    title: a.title,
    type: a.type,
    date: a.date,
    venue: a.venue,
    coordinator: a.coordinator,
    resourcePerson: a.resourcePerson,
    participantCount: a.participantCount,
    objectives: a.objectives,
    description: a.description,
    outcomes: a.outcomes,
    photos: a.photos.map((p) => ({
      id: p.id,
      fileName: p.fileName,
      url: p.url,
      caption: p.caption || p.fileName,
    })),
  };
}

function buildDefaultContent(
  entries: ExportActivityEntry[],
  opts: {
    reportTitle: string;
    collegeName: string;
    departmentName: string;
    academicYear: string;
    preparedBy: string;
    coordinatorSignatoryName?: string;
    hodSignatoryName?: string;
  }
): ExportReportContent {
  const totalParticipants = entries.reduce((sum, item) => sum + item.participantCount, 0);
  const firstDate = entries.length > 0 ? entries[0].date : '';
  const lastDate = entries.length > 0 ? entries[entries.length - 1].date : '';
  const periodPhrase =
    entries.length === 1
      ? `conducted on ${firstDate}`
      : `conducted between ${firstDate} and ${lastDate}`;

  const certificateText = `This is to certify that the Department Activity Report titled "${opts.reportTitle}" compiles ${entries.length} documented academic ${entries.length === 1 ? 'activity' : 'activities'} ${periodPhrase} under the ${opts.departmentName}, ${opts.collegeName}, for the Academic Year ${opts.academicYear}, involving a total of ${totalParticipants} recorded participants.`;

  const outcomeLines = entries.map((e, i) => `${i + 1}. ${e.title}: ${e.outcomes}`).join('\n');
  const conclusion = `Across ${entries.length} documented ${entries.length === 1 ? 'event' : 'events'} in this reporting period (${opts.academicYear}), ${totalParticipants} participants engaged in hands-on workshops, seminars, faculty sessions, hackathons, and industrial exposure as recorded in the department register.`;

  return {
    reportTitle: opts.reportTitle,
    collegeName: opts.collegeName,
    departmentName: opts.departmentName,
    academicYear: opts.academicYear,
    preparedBy: opts.preparedBy,
    certificateText,
    overallOutcomes: outcomeLines,
    conclusion,
    coordinatorSignatoryName:
      opts.coordinatorSignatoryName?.trim() || entries[0]?.coordinator || 'Faculty Coordinator',
    coordinatorSignatoryTitle: 'Faculty Coordinator',
    hodSignatoryName: opts.hodSignatoryName?.trim() || 'Head of Department',
    hodSignatoryTitle: `HOD, ${opts.departmentName}`,
    activities: entries,
  };
}

// ── Initial rich VTU CSE sample records (preview workspace) ──
let nextSequence = 6;
const activities: ActivityRecord[] = [
  {
    id: 'act-1',
    accessionNo: 'VTU-CSE-2026-001',
    title: 'Full-Stack Java & Spring Boot 3 Cloud Architecture Workshop',
    type: 'WORKSHOP',
    date: '2026-10-14',
    venue: 'CSE Systems Lab 3, Block B',
    coordinator: 'Prof. Ramesh Kulkarni',
    resourcePerson: 'Ananya Deshmukh, Staff Backend Engineer',
    participantCount: 68,
    objectives:
      'Equip 5th semester students with practical experience building layered Spring Boot 3 applications, connecting Spring Data JPA to PostgreSQL, and implementing clean Bean Validation rules.',
    description:
      'The two-day hands-on workshop guided students from Maven project bootstrapping through Model, Repository, Service, and Controller separation. Participants built a live CRUD portal, enforced server-side validation, and uploaded report photographs directly to object storage without storing binaries on local disk.',
    outcomes:
      'Every participating team deployed a working layered Spring Boot prototype with parameterized JPA search queries and submitted documentation ready for mini-project evaluation.',
    photos: [
      {
        id: 'ph-1',
        fileName: 'spring-boot-workshop-lab.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 412800,
        url: '/src/assets/images/activity_workshop_1797997450360.jpg',
        storagePath: 'activities/1/spring-boot-workshop-lab.jpg',
        caption: 'Students collaborating during the hands-on layered architecture lab session.',
      },
    ],
    createdAt: '2026-10-14T10:30:00.000Z',
    updatedAt: '2026-10-14T10:30:00.000Z',
  },
  {
    id: 'act-2',
    accessionNo: 'VTU-CSE-2026-002',
    title: 'Securing Modern Web Services: Zero-Trust APIs & OAuth Patterns',
    type: 'SEMINAR',
    date: '2026-09-28',
    venue: 'Sir M. Visvesvaraya Auditorium',
    coordinator: 'Dr. Kavitha Nair',
    resourcePerson: 'Rajiv Menon, Principal Security Architect',
    participantCount: 185,
    objectives:
      'Introduce undergraduate students to practical application security, password hashing with BCrypt, CSRF protection in server-rendered apps, and environment-based secret management.',
    description:
      'Through live threat-modeling walkthroughs, the speaker dissected common misconfigurations in student web projects including hardcoded credentials, unvalidated file uploads, and string-concatenated SQL queries. Attendees reviewed secure Spring Security 6 filter chains line by line.',
    outcomes:
      'Participants completed a security readiness checklist and applied parameterized queries and strict MIME-type verification to their ongoing semester projects.',
    photos: [
      {
        id: 'ph-2',
        fileName: 'security-seminar-auditorium.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 388400,
        url: '/src/assets/images/activity_seminar_1797997451514.jpg',
        storagePath: 'activities/2/security-seminar-auditorium.jpg',
        caption: 'Keynote session on securing REST and Thymeleaf applications in the main auditorium.',
      },
    ],
    createdAt: '2026-09-28T11:00:00.000Z',
    updatedAt: '2026-09-28T11:00:00.000Z',
  },
  {
    id: 'act-3',
    accessionNo: 'VTU-CSE-2026-003',
    title: 'Outcome-Based Assessment & Modern Curriculum Design FDP',
    type: 'FDP',
    date: '2026-09-09',
    venue: 'Department Board Room, 2nd Floor',
    coordinator: 'Dr. Prakash Hegde',
    resourcePerson: 'Prof. Sunita Rao, Academic Accreditation Advisor',
    participantCount: 34,
    objectives:
      'Align departmental course outcomes (COs) and program outcomes (POs) with NBA accreditation guidelines and standardize digital activity documentation across faculty coordinators.',
    description:
      'A three-day roundtable Faculty Development Program bringing together teaching staff to calibrate rubrics, map laboratory mini-projects to real-world engineering skills, and streamline annual department audit reporting.',
    outcomes:
      'Faculty finalized a unified VTU activity report format featuring structured objectives, measurable outcomes, photographic evidence plates, and digital sign-off records.',
    photos: [
      {
        id: 'ph-3',
        fileName: 'fdp-roundtable-session.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 356200,
        url: '/src/assets/images/activity_fdp_1797997453142.jpg',
        storagePath: 'activities/3/fdp-roundtable-session.jpg',
        caption: 'Faculty members reviewing course outcome rubrics during the roundtable session.',
      },
    ],
    createdAt: '2026-09-09T09:15:00.000Z',
    updatedAt: '2026-09-09T09:15:00.000Z',
  },
  {
    id: 'act-4',
    accessionNo: 'VTU-CSE-2026-004',
    title: 'InnovateVTU 24-Hour Smart Campus Hackathon',
    type: 'HACKATHON',
    date: '2026-08-22',
    venue: 'Central Innovation Atrium',
    coordinator: 'Prof. Neha Joshi',
    resourcePerson: 'Vikram Shetty & Alumni Mentor Panel',
    participantCount: 144,
    objectives:
      'Foster rapid prototyping, cross-semester teamwork, and clean software design by challenging student teams to build campus utility tools within 24 hours.',
    description:
      'Thirty-six teams ideated, architected, and pitched working solutions spanning library seat analytics, automated attendance reporting, sustainable energy tracking, and accessibility navigation. Mentors conducted two structured code reviews focusing on modularity and UX.',
    outcomes:
      'Top three winning prototypes were shortlisted for department incubation funding, and six open-source repositories were published by student contributors.',
    photos: [
      {
        id: 'ph-4',
        fileName: 'smart-campus-hackathon.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 492100,
        url: '/src/assets/images/activity_hackathon_1797997451611.jpg',
        storagePath: 'activities/4/smart-campus-hackathon.jpg',
        caption: 'Student teams mapping system flows and prototyping inside the central atrium.',
      },
    ],
    createdAt: '2026-08-22T08:00:00.000Z',
    updatedAt: '2026-08-22T08:00:00.000Z',
  },
  {
    id: 'act-5',
    accessionNo: 'VTU-CSE-2026-005',
    title: 'Enterprise Cloud Data Center & DevOps Industrial Visit',
    type: 'INDUSTRIAL_VISIT',
    date: '2026-07-30',
    venue: 'Orion Cloud Systems Campus, Bengaluru',
    coordinator: 'Prof. Sandeep Bhat',
    resourcePerson: 'Meera Krishnan, Director of Cloud Infrastructure',
    participantCount: 52,
    objectives:
      'Expose pre-final year students to high-availability server architecture, automated CI/CD deployment pipelines, cooling efficiency, and production observability.',
    description:
      'Students toured the enterprise glass-corridor server facility followed by an engineering briefing on containerized workloads, database connection pooling, backup disaster recovery, and cloud object storage lifecycle policies.',
    outcomes:
      'Students gained firsthand understanding of how PostgreSQL databases and external storage buckets scale cleanly in production environments.',
    photos: [
      {
        id: 'ph-5',
        fileName: 'cloud-datacenter-visit.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 438900,
        url: '/src/assets/images/activity_visit_1797997450673.jpg',
        storagePath: 'activities/5/cloud-datacenter-visit.jpg',
        caption: 'Students touring the enterprise server corridor with faculty coordinators.',
      },
    ],
    createdAt: '2026-07-30T14:00:00.000Z',
    updatedAt: '2026-07-30T14:00:00.000Z',
  },
];

interface ValidationResult {
  errors: Record<string, string>;
  clean?: {
    title: string;
    type: ActivityType;
    date: string;
    venue: string;
    coordinator: string;
    resourcePerson: string;
    participantCount: number;
    objectives: string;
    description: string;
    outcomes: string;
    newPhotos: Array<{
      fileName: string;
      contentType: string;
      sizeBytes: number;
      dataUrl: string;
    }>;
    removedPhotoIds: string[];
  };
}

function validateActivityPayload(body: unknown): ValidationResult {
  const errors: Record<string, string> = {};
  const b = (body ?? {}) as Record<string, unknown>;

  const title = String(b.title ?? '').trim();
  const type = String(b.type ?? '').trim() as ActivityType;
  const date = String(b.date ?? '').trim();
  const venue = String(b.venue ?? '').trim();
  const coordinator = String(b.coordinator ?? '').trim();
  const resourcePerson = String(b.resourcePerson ?? '').trim();
  const participantCount = Number(b.participantCount);
  const objectives = String(b.objectives ?? '').trim();
  const description = String(b.description ?? '').trim();
  const outcomes = String(b.outcomes ?? '').trim();

  if (title.length < 3 || title.length > 150) {
    errors.title = 'Title must be between 3 and 150 characters.';
  }
  if (!VALID_TYPES.has(type)) {
    errors.type = 'Please select a valid activity type.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    errors.date = 'Please provide a valid date (YYYY-MM-DD).';
  }
  if (venue.length < 2 || venue.length > 150) {
    errors.venue = 'Venue must be between 2 and 150 characters.';
  }
  if (coordinator.length < 2 || coordinator.length > 120) {
    errors.coordinator = 'Coordinator name must be between 2 and 120 characters.';
  }
  if (resourcePerson.length < 2 || resourcePerson.length > 150) {
    errors.resourcePerson = 'Resource person must be between 2 and 150 characters.';
  }
  if (!Number.isInteger(participantCount) || participantCount < 1 || participantCount > 5000) {
    errors.participantCount = 'Participant count must be a whole number between 1 and 5,000.';
  }
  if (objectives.length < 10 || objectives.length > 3000) {
    errors.objectives = 'Objectives must be between 10 and 3,000 characters.';
  }
  if (description.length < 20 || description.length > 6000) {
    errors.description = 'Description must be between 20 and 6,000 characters.';
  }
  if (outcomes.length < 10 || outcomes.length > 3000) {
    errors.outcomes = 'Outcomes must be between 10 and 3,000 characters.';
  }

  const rawPhotos = Array.isArray(b.newPhotos) ? b.newPhotos : [];
  let totalUploadBytes = 0;
  const cleanPhotos: Array<{
    fileName: string;
    contentType: string;
    sizeBytes: number;
    dataUrl: string;
  }> = [];

  for (const item of rawPhotos) {
    const p = (item ?? {}) as Record<string, unknown>;
    const fileName = String(p.fileName ?? 'photo').replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 120);
    const contentType = String(p.contentType ?? '');
    const sizeBytes = Number(p.sizeBytes ?? 0);
    const dataUrl = String(p.dataUrl ?? '');

    if (!ALLOWED_IMAGE_TYPES.has(contentType)) {
      errors.photos = `Unsupported format for "${fileName}". Upload JPEG, PNG, or WEBP only.`;
      break;
    }
    if (!dataUrl.startsWith(`data:${contentType};base64,`)) {
      errors.photos = `Invalid image data received for "${fileName}".`;
      break;
    }
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      errors.photos = `Invalid file size for "${fileName}".`;
      break;
    }
    totalUploadBytes += sizeBytes;
    cleanPhotos.push({ fileName, contentType, sizeBytes, dataUrl });
  }

  if (!errors.photos && totalUploadBytes > MAX_TOTAL_UPLOAD_BYTES) {
    const mb = (totalUploadBytes / (1024 * 1024)).toFixed(2);
    errors.photos = `Total photo size (${mb} MB) exceeds the 4.00 MB upload limit per submission.`;
  }

  const removedPhotoIds = Array.isArray(b.removedPhotoIds)
    ? b.removedPhotoIds.map((id) => String(id))
    : [];

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  return {
    errors,
    clean: {
      title,
      type,
      date,
      venue,
      coordinator,
      resourcePerson,
      participantCount,
      objectives,
      description,
      outcomes,
      newPhotos: cleanPhotos,
      removedPhotoIds,
    },
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // ── Auth Routes ──
  app.get('/api/auth/status', (req: Request, res: Response) => {
    const session = verifyToken(extractBearer(req));
    const usesEnvPassword = ENV_ADMIN_PASSWORD.length > 0;
    const needsSetup = !usesEnvPassword && claimedAdmin === null;
    res.json({
      needsSetup,
      authenticated: Boolean(session),
      username: session?.username ?? null,
      usesEnvPassword,
    });
  });

  app.post('/api/auth/setup', (req: Request, res: Response) => {
    if (ENV_ADMIN_PASSWORD.length > 0 || claimedAdmin !== null) {
      res.status(403).json({ error: 'Admin account is already configured.' });
      return;
    }
    const username = String(req.body?.username ?? 'admin').trim();
    const password = String(req.body?.password ?? '');
    if (username.length < 3 || username.length > 40) {
      res.status(400).json({ error: 'Username must be between 3 and 40 characters.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPassword(password, salt);
    claimedAdmin = { username, salt, hash };
    const token = signToken(username);
    res.status(201).json({ token, username });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const username = String(req.body?.username ?? '').trim();
    const password = String(req.body?.password ?? '');

    if (!username || !password) {
      res.status(400).json({ error: 'Enter both username and password.' });
      return;
    }

    if (ENV_ADMIN_PASSWORD.length > 0) {
      const salt = crypto.createHash('sha256').update(ENV_ADMIN_USERNAME).digest('hex');
      const expectedHash = hashPassword(ENV_ADMIN_PASSWORD, salt);
      const actualHash = hashPassword(password, salt);
      const userMatches = username === ENV_ADMIN_USERNAME;
      if (!userMatches || !safeEqualHex(expectedHash, actualHash)) {
        res.status(401).json({ error: 'Invalid admin username or password.' });
        return;
      }
      res.json({ token: signToken(username), username });
      return;
    }

    if (!claimedAdmin) {
      res.status(409).json({ error: 'Set up your admin password first.' });
      return;
    }

    const actualHash = hashPassword(password, claimedAdmin.salt);
    if (username !== claimedAdmin.username || !safeEqualHex(claimedAdmin.hash, actualHash)) {
      res.status(401).json({ error: 'Invalid admin username or password.' });
      return;
    }
    res.json({ token: signToken(username), username });
  });

  // ── Activities Read & Search ──
  app.get('/api/activities', (req: Request, res: Response) => {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const typeParam = String(req.query.type ?? '').trim().toUpperCase();

    const filtered = activities
      .filter((item) => {
        if (typeParam && VALID_TYPES.has(typeParam as ActivityType) && item.type !== typeParam) {
          return false;
        }
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.venue.toLowerCase().includes(q) ||
          item.coordinator.toLowerCase().includes(q) ||
          item.resourcePerson.toLowerCase().includes(q) ||
          item.accessionNo.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    res.json({ activities: filtered });
  });

  // ── Protected Activities CRUD ──
  app.post('/api/activities', requireAdmin, (req: Request, res: Response) => {
    const result = validateActivityPayload(req.body);
    if (!result.clean) {
      res.status(400).json({ error: 'Please fix the highlighted validation errors.', fields: result.errors });
      return;
    }
    const seq = nextSequence++;
    const id = `act-${seq}`;
    const year = result.clean.date.slice(0, 4);
    const now = new Date().toISOString();

    const photos: ActivityPhoto[] = result.clean.newPhotos.map((p, idx) => ({
      id: `ph-${seq}-${idx}-${Date.now()}`,
      fileName: p.fileName,
      contentType: p.contentType,
      sizeBytes: p.sizeBytes,
      url: p.dataUrl,
      storagePath: `activities/${seq}/${crypto.randomUUID()}-${p.fileName}`,
    }));

    const created: ActivityRecord = {
      id,
      accessionNo: `VTU-CSE-${year}-${String(seq).padStart(3, '0')}`,
      title: result.clean.title,
      type: result.clean.type,
      date: result.clean.date,
      venue: result.clean.venue,
      coordinator: result.clean.coordinator,
      resourcePerson: result.clean.resourcePerson,
      participantCount: result.clean.participantCount,
      objectives: result.clean.objectives,
      description: result.clean.description,
      outcomes: result.clean.outcomes,
      photos,
      createdAt: now,
      updatedAt: now,
    };
    activities.unshift(created);
    res.status(201).json({ activity: created });
  });

  app.put('/api/activities/:id', requireAdmin, (req: Request, res: Response) => {
    const index = activities.findIndex((a) => a.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Activity report not found.' });
      return;
    }
    const result = validateActivityPayload(req.body);
    if (!result.clean) {
      res.status(400).json({ error: 'Please fix the highlighted validation errors.', fields: result.errors });
      return;
    }
    const existing = activities[index];
    const keptPhotos = existing.photos.filter(
      (ph) => !result.clean!.removedPhotoIds.includes(ph.id)
    );
    const addedPhotos: ActivityPhoto[] = result.clean.newPhotos.map((p, idx) => ({
      id: `ph-${Date.now()}-${idx}`,
      fileName: p.fileName,
      contentType: p.contentType,
      sizeBytes: p.sizeBytes,
      url: p.dataUrl,
      storagePath: `activities/${existing.id}/${crypto.randomUUID()}-${p.fileName}`,
    }));

    const updated: ActivityRecord = {
      ...existing,
      title: result.clean.title,
      type: result.clean.type,
      date: result.clean.date,
      venue: result.clean.venue,
      coordinator: result.clean.coordinator,
      resourcePerson: result.clean.resourcePerson,
      participantCount: result.clean.participantCount,
      objectives: result.clean.objectives,
      description: result.clean.description,
      outcomes: result.clean.outcomes,
      photos: [...keptPhotos, ...addedPhotos],
      updatedAt: new Date().toISOString(),
    };
    activities[index] = updated;
    res.json({ activity: updated });
  });

  app.delete('/api/activities/:id', requireAdmin, (req: Request, res: Response) => {
    const index = activities.findIndex((a) => a.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Activity report not found.' });
      return;
    }
    activities.splice(index, 1);
    res.json({ deleted: true });
  });

  // ── Seeded Reports Store & Review Workflow ──
  let nextReportSeq = 3;
  const seedRangeEntries = [...activities]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(mapActivityToEntry);
  const seedRangeContent = buildDefaultContent(seedRangeEntries, {
    reportTitle: 'Odd Semester Department Activity Report',
    collegeName: 'VTU Affiliated Engineering Institute',
    departmentName: 'Department of Computer Science and Engineering',
    academicYear: '2026-27',
    preparedBy: 'Prof. Ramesh Kulkarni',
    coordinatorSignatoryName: 'Prof. Ramesh Kulkarni',
    hodSignatoryName: 'Dr. Prakash Hegde',
  });

  const seedSingleEntries = [mapActivityToEntry(activities[0])];
  const seedSingleContent = buildDefaultContent(seedSingleEntries, {
    reportTitle: 'Workshop Report: Full-Stack Java & Spring Boot 3',
    collegeName: 'VTU Affiliated Engineering Institute',
    departmentName: 'Department of Computer Science and Engineering',
    academicYear: '2026-27',
    preparedBy: 'Prof. Ramesh Kulkarni',
    coordinatorSignatoryName: 'Prof. Ramesh Kulkarni',
    hodSignatoryName: 'Dr. Prakash Hegde',
  });

  const reports: StoredReport[] = [
    {
      id: 'rep-1',
      reportCode: 'RPT-CSE-2026-001',
      scopeType: 'DATE_RANGE',
      dateFrom: '2026-07-01',
      dateTo: '2026-10-31',
      activityId: null,
      status: 'FINAL',
      currentVersion: 2,
      approvedBy: 'Dr. Prakash Hegde',
      approvedAt: '2026-11-02T11:15:00.000Z',
      createdAt: '2026-10-20T09:00:00.000Z',
      updatedAt: '2026-11-02T11:15:00.000Z',
      content: seedRangeContent,
      versions: [
        {
          versionNumber: 1,
          statusAtSave: 'DRAFT',
          savedBy: 'Prof. Ramesh Kulkarni',
          savedAt: '2026-10-20T09:00:00.000Z',
          changeNote: 'Initial draft generated from activity date range 2026-07-01 to 2026-10-31.',
          content: cloneContent(seedRangeContent),
        },
        {
          versionNumber: 2,
          statusAtSave: 'FINAL',
          savedBy: 'Dr. Prakash Hegde',
          savedAt: '2026-11-02T11:15:00.000Z',
          changeNote: 'Reviewed certificate wording and approved final report for export.',
          content: cloneContent(seedRangeContent),
        },
      ],
    },
    {
      id: 'rep-2',
      reportCode: 'RPT-CSE-2026-002',
      scopeType: 'SINGLE_ACTIVITY',
      dateFrom: activities[0].date,
      dateTo: activities[0].date,
      activityId: activities[0].id,
      status: 'DRAFT',
      currentVersion: 1,
      approvedBy: null,
      approvedAt: null,
      createdAt: '2026-10-16T14:20:00.000Z',
      updatedAt: '2026-10-16T14:20:00.000Z',
      content: seedSingleContent,
      versions: [
        {
          versionNumber: 1,
          statusAtSave: 'DRAFT',
          savedBy: 'Prof. Ramesh Kulkarni',
          savedAt: '2026-10-16T14:20:00.000Z',
          changeNote: 'Initial draft generated for single activity.',
          content: cloneContent(seedSingleContent),
        },
      ],
    },
  ];

  // List & Fetch Reports
  app.get('/api/reports', (_req: Request, res: Response) => {
    const sorted = [...reports].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    res.json({ reports: sorted });
  });

  app.get('/api/reports/:id', (req: Request, res: Response) => {
    const report = reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    res.json({ report });
  });

  // Generate New DRAFT Report (Date Range or Single Activity)
  app.post('/api/reports/generate', requireAdmin, (req: Request, res: Response) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const scopeType = b.scopeType === 'SINGLE_ACTIVITY' ? 'SINGLE_ACTIVITY' : 'DATE_RANGE';
    const reportTitle = String(b.reportTitle ?? '').trim();
    const collegeName = String(b.collegeName ?? '').trim();
    const departmentName = String(b.departmentName ?? '').trim();
    const academicYear = String(b.academicYear ?? '').trim();
    const preparedBy = String(b.preparedBy ?? getAdminUser(req)).trim();
    const coordinatorSignatoryName = String(b.coordinatorSignatoryName ?? '').trim();
    const hodSignatoryName = String(b.hodSignatoryName ?? '').trim();

    if (reportTitle.length < 3 || !collegeName || !departmentName || !academicYear) {
      res.status(400).json({
        error: 'Report title, college name, department name, and academic year are required.',
      });
      return;
    }

    let selected: ActivityRecord[] = [];
    let dateFrom: string | null = null;
    let dateTo: string | null = null;
    let activityId: string | null = null;

    if (scopeType === 'SINGLE_ACTIVITY') {
      activityId = String(b.activityId ?? '').trim();
      const match = activities.find((a) => a.id === activityId);
      if (!match) {
        res.status(404).json({ error: 'Selected activity was not found.' });
        return;
      }
      selected = [match];
      dateFrom = match.date;
      dateTo = match.date;
    } else {
      dateFrom = String(b.dateFrom ?? '').trim();
      dateTo = String(b.dateTo ?? '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateFrom) || !/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
        res.status(400).json({ error: 'Please select valid From and To dates (YYYY-MM-DD).' });
        return;
      }
      if (dateFrom > dateTo) {
        res.status(400).json({ error: 'Start date cannot be later than end date.' });
        return;
      }
      selected = activities
        .filter((a) => a.date >= dateFrom! && a.date <= dateTo!)
        .sort((a, b) => a.date.localeCompare(b.date));
      if (selected.length === 0) {
        res.status(400).json({
          error: `No department activities found between ${dateFrom} and ${dateTo}.`,
        });
        return;
      }
    }

    const seq = nextReportSeq++;
    const now = new Date().toISOString();
    const content = buildDefaultContent(selected.map(mapActivityToEntry), {
      reportTitle,
      collegeName,
      departmentName,
      academicYear,
      preparedBy,
      coordinatorSignatoryName,
      hodSignatoryName,
    });

    const report: StoredReport = {
      id: `rep-${seq}`,
      reportCode: `RPT-CSE-${academicYear.slice(0, 4)}-${String(seq).padStart(3, '0')}`,
      scopeType,
      dateFrom,
      dateTo,
      activityId,
      status: 'DRAFT',
      currentVersion: 1,
      approvedBy: null,
      approvedAt: null,
      createdAt: now,
      updatedAt: now,
      content,
      versions: [
        {
          versionNumber: 1,
          statusAtSave: 'DRAFT',
          savedBy: getAdminUser(req),
          savedAt: now,
          changeNote:
            scopeType === 'SINGLE_ACTIVITY'
              ? `Initial draft generated for "${selected[0].title}".`
              : `Initial draft generated for ${dateFrom} to ${dateTo} (${selected.length} activities).`,
          content: cloneContent(content),
        },
      ],
    };

    reports.unshift(report);
    res.status(201).json({ report });
  });

  // Save Edited Report Sections (always creates a new immutable version snapshot)
  app.put('/api/reports/:id', requireAdmin, (req: Request, res: Response) => {
    const report = reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    const content = req.body?.content as ExportReportContent | undefined;
    const changeNote = String(req.body?.changeNote ?? 'Saved edited report sections.').trim().slice(0, 240);

    if (!content || !content.reportTitle?.trim() || !Array.isArray(content.activities)) {
      res.status(400).json({ error: 'Invalid report content submitted.' });
      return;
    }

    const now = new Date().toISOString();
    const wasFinal = report.status === 'FINAL';
    const nextVersion = report.currentVersion + 1;
    report.content = cloneContent(content);
    report.currentVersion = nextVersion;
    report.updatedAt = now;
    if (wasFinal) {
      report.status = 'DRAFT';
      report.approvedBy = null;
      report.approvedAt = null;
    }

    report.versions.unshift({
      versionNumber: nextVersion,
      statusAtSave: report.status,
      savedBy: getAdminUser(req),
      savedAt: now,
      changeNote: wasFinal ? `${changeNote} (Reset to DRAFT after post-approval edit)` : changeNote,
      content: cloneContent(content),
    });

    res.json({ report });
  });

  // Review Workflow: DRAFT -> UNDER_REVIEW
  app.post('/api/reports/:id/submit-review', requireAdmin, (req: Request, res: Response) => {
    const report = reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    if (report.status !== 'DRAFT') {
      res.status(400).json({ error: 'Only DRAFT reports can be submitted for review.' });
      return;
    }
    const now = new Date().toISOString();
    report.status = 'UNDER_REVIEW';
    report.currentVersion += 1;
    report.updatedAt = now;
    report.versions.unshift({
      versionNumber: report.currentVersion,
      statusAtSave: 'UNDER_REVIEW',
      savedBy: getAdminUser(req),
      savedAt: now,
      changeNote: 'Submitted draft for departmental review.',
      content: cloneContent(report.content),
    });
    res.json({ report });
  });

  // Review Workflow: UNDER_REVIEW -> FINAL (Approve)
  app.post('/api/reports/:id/approve', requireAdmin, (req: Request, res: Response) => {
    const report = reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    if (report.status !== 'UNDER_REVIEW') {
      res.status(400).json({ error: 'Submit the report for review before final approval.' });
      return;
    }
    const now = new Date().toISOString();
    const approver = String(req.body?.approverName ?? getAdminUser(req)).trim() || getAdminUser(req);
    report.status = 'FINAL';
    report.approvedBy = approver;
    report.approvedAt = now;
    report.currentVersion += 1;
    report.updatedAt = now;
    report.versions.unshift({
      versionNumber: report.currentVersion,
      statusAtSave: 'FINAL',
      savedBy: approver,
      savedAt: now,
      changeNote: `Approved as FINAL by ${approver}.`,
      content: cloneContent(report.content),
    });
    res.json({ report });
  });

  // Restore Older Version Snapshot (creates a new DRAFT version; never deletes history)
  app.post('/api/reports/:id/restore/:versionNumber', requireAdmin, (req: Request, res: Response) => {
    const report = reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    const targetNum = Number(req.params.versionNumber);
    const snapshot = report.versions.find((v) => v.versionNumber === targetNum);
    if (!snapshot) {
      res.status(404).json({ error: `Version ${targetNum} not found.` });
      return;
    }
    const now = new Date().toISOString();
    report.content = cloneContent(snapshot.content);
    report.status = 'DRAFT';
    report.approvedBy = null;
    report.approvedAt = null;
    report.currentVersion += 1;
    report.updatedAt = now;
    report.versions.unshift({
      versionNumber: report.currentVersion,
      statusAtSave: 'DRAFT',
      savedBy: getAdminUser(req),
      savedAt: now,
      changeNote: `Restored content from version v${targetNum} as new DRAFT.`,
      content: cloneContent(snapshot.content),
    });
    res.json({ report });
  });

  // Strict Final-Only Export: PDF
  app.get('/api/reports/:id/export/pdf', async (req: Request, res: Response) => {
    const report = reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    if (report.status !== 'FINAL') {
      res.status(403).json({
        error: 'Final PDF download is locked until this report is approved (status must be FINAL).',
      });
      return;
    }
    try {
      const pdfBuffer = await generateReportPdfBuffer(report);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${report.reportCode}-v${report.currentVersion}.pdf"`
      );
      res.send(pdfBuffer);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate PDF document.',
      });
    }
  });

  // Strict Final-Only Export: Word (.docx)
  app.get('/api/reports/:id/export/docx', async (req: Request, res: Response) => {
    const report = reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    if (report.status !== 'FINAL') {
      res.status(403).json({
        error: 'Final Word download is locked until this report is approved (status must be FINAL).',
      });
      return;
    }
    try {
      const docxBuffer = await generateReportDocxBuffer(report);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${report.reportCode}-v${report.currentVersion}.docx"`
      );
      res.send(docxBuffer);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate Word document.',
      });
    }
  });

  // Optional "Draft with AI" endpoint (Gemini API, strictly fact-grounded)
  app.post('/api/reports/draft-ai', requireAdmin, async (req: Request, res: Response) => {
    if (!geminiClient) {
      res.status(503).json({
        error: 'Gemini API key is not configured in Settings > Secrets.',
      });
      return;
    }
    const sectionName = String(req.body?.sectionName ?? 'Report Section').trim().slice(0, 80);
    const notes = String(req.body?.notes ?? '').trim();
    const factsContext = String(req.body?.factsContext ?? '').trim().slice(0, 4000);

    if (notes.length < 5) {
      res.status(400).json({ error: 'Enter at least a few short bullet notes to polish.' });
      return;
    }
    if (notes.length > 3000) {
      res.status(400).json({ error: 'Notes cannot exceed 3,000 characters.' });
      return;
    }

    try {
      const interaction = await geminiClient.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are a careful academic report editor for a Visvesvaraya Technological University (VTU) engineering department. Rewrite the provided rough notes into concise, formal, grammatically crisp institutional prose for the named section. STRICT FACTUALITY RULE: Use ONLY facts, names, dates, venues, counts, and outcomes explicitly present in the user notes or provided reference facts. Never invent, extrapolate, exaggerate, or assume any number, percentage, feedback quote, award, date, or name. Output plain prose text only without markdown headings or bullet asterisks.',
        input: `Section: ${sectionName}\n\nVerified Reference Facts (use only if needed):\n${factsContext || '(None provided)'}\n\nShort Notes to Rewrite:\n${notes}`,
      });

      const draftText = interaction.output_text?.trim();
      if (!draftText) {
        res.status(502).json({ error: 'AI returned an empty response. Please try again.' });
        return;
      }
      res.json({ draft: draftText });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach Gemini API.';
      res.status(502).json({
        error: `Gemini drafting failed: ${message}. Check your GEMINI_API_KEY in Settings > Secrets.`,
      });
    }
  });

  // ── Vite Dev Middleware or Production Static Serving ──
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Department Activity Report Generator running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
