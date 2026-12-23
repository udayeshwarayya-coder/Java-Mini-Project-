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

const VTU_UNIVERSITY_FULL =
  'VISVESVARAYA TECHNOLOGICAL UNIVERSITY, JNANA SANGAMA, BELAGAVI, KARNATAKA';
const COLLEGE_NAME_FULL =
  'B.L.D.E. Association’s VACHANA PITAMAHA DR. P. G. HALAKATTI COLLEGE OF ENGINEERING AND TECHNOLOGY, VIJAYAPURA – 586103';
const COLLEGE_NAME_SHORT =
  'BLDEA’s V. P. Dr. P. G. Halakatti College of Engineering and Technology, Vijayapura';
const PRINCIPAL_NAME = 'Dr. Manjunath P.';
const DEFAULT_DEPARTMENT_NAME = 'DEPARTMENT OF CSE (AI & ML)';
const DEFAULT_HOD_NAME = 'Dr. Sumangala Biradar';
const DEFAULT_ACADEMIC_YEAR = '2026 – 2027';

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

function typeLabel(raw: string): string {
  const map: Record<string, string> = {
    WORKSHOP: 'Workshop',
    SEMINAR: 'Seminar',
    FDP: 'FDP',
    HACKATHON: 'Hackathon',
    INDUSTRIAL_VISIT: 'Industrial Visit',
  };
  return map[raw] ?? raw;
}

function buildDefaultContent(
  selectedActivities: ExportActivityEntry[],
  opts: {
    reportTitle: string;
    reportSubtitle?: string;
    departmentName: string;
    academicYear: string;
    preparedBy: string;
    dateFrom?: string | null;
    dateTo?: string | null;
    coordinatorSignatoryName?: string;
    hodSignatoryName?: string;
  }
): ExportReportContent {
  const dept = opts.departmentName.trim() || DEFAULT_DEPARTMENT_NAME;
  const hod = opts.hodSignatoryName?.trim() || DEFAULT_HOD_NAME;
  const academicYear = opts.academicYear.trim() || DEFAULT_ACADEMIC_YEAR;
  const primaryCoordinator =
    opts.coordinatorSignatoryName?.trim() || selectedActivities[0]?.coordinator || 'Faculty Coordinator';
  const preparedBy = opts.preparedBy.trim() || primaryCoordinator;
  const totalParticipants = selectedActivities.reduce((sum, a) => sum + a.participantCount, 0);
  const count = selectedActivities.length;
  const rangeLabel =
    opts.dateFrom && opts.dateTo && opts.dateFrom !== opts.dateTo
      ? `${opts.dateFrom} to ${opts.dateTo}`
      : selectedActivities[0]?.date || academicYear;
  const subtitle =
    opts.reportSubtitle?.trim() ||
    (count === 1
      ? `${typeLabel(selectedActivities[0].type)} · ${selectedActivities[0].date}`
      : `${count} Documented Activities · ${rangeLabel}`);

  const certificateText = `This is to certify that the Department Activity Report entitled "${opts.reportTitle}" compiles ${count} documented academic ${count === 1 ? 'activity' : 'activities'} conducted by the ${dept}, ${COLLEGE_NAME_SHORT}, during the academic year ${academicYear} (${rangeLabel}), with a total recorded participation of ${totalParticipants} participants. The report presents the abstract, summary of activities, detailed proceedings, photographic evidence, outcomes, and conclusion as per the guidelines prescribed by the department.`;

  const acknowledgementText = [
    `We express our sincere gratitude to the faculty coordinators and resource persons for their dedication, guidance, and contributions in organizing the ${count === 1 ? 'activity' : 'activities'} documented in this report.`,
    `We are thankful to the Head of the Department, ${hod}, for continuous support and for encouraging the ${dept} to conduct practical academic and technical programs.`,
    `We express our deep sense of gratitude to our respected Principal, ${PRINCIPAL_NAME}, for kind support, inspiration, and for providing an excellent academic environment at the college.`,
    `We also thank the management of ${COLLEGE_NAME_FULL}, for providing the facilities and a supportive environment for learning, and we are grateful to all teaching and non-teaching staff of the department for their assistance in preparing this report.`,
  ].join('\n\n');

  const abstractText =
    count === 1
      ? `This Department Activity Report documents the ${typeLabel(selectedActivities[0].type)} titled "${selectedActivities[0].title}", conducted on ${selectedActivities[0].date} at ${selectedActivities[0].venue} with ${selectedActivities[0].participantCount} recorded participants. Coordinated by ${selectedActivities[0].coordinator} with resource person ${selectedActivities[0].resourcePerson}, the report summarizes the objectives, proceedings, photographic evidence, and outcomes.`
      : `This Department Activity Report compiles ${count} academic and technical activities conducted by the ${dept} between ${rangeLabel} during Academic Year ${academicYear}, engaging a total of ${totalParticipants} recorded participants. Each activity entry documents its date, venue, coordinator, resource person, objectives, description, photographic evidence, and outcomes.`;

  const overallOutcomes =
    count === 1
      ? selectedActivities[0].outcomes
      : selectedActivities
          .map((a, idx) => `${idx + 1}. ${a.title}: ${a.outcomes}`)
          .join('\n\n');

  const conclusion = `Across ${count} documented ${count === 1 ? 'activity' : 'activities'} conducted during Academic Year ${academicYear} (${rangeLabel}), the ${dept} recorded ${totalParticipants} participants across technical and academic programs. All planned objectives and documented outcomes are preserved in this report.`;

  return {
    reportTitle: opts.reportTitle,
    reportSubtitle: subtitle,
    universityName: VTU_UNIVERSITY_FULL,
    collegeName: COLLEGE_NAME_FULL,
    collegeShortName: COLLEGE_NAME_SHORT,
    principalName: PRINCIPAL_NAME,
    departmentName: dept,
    academicYear,
    preparedBy,
    usn: '',
    certificateText,
    acknowledgementText,
    abstractText,
    overallOutcomes,
    conclusion,
    referencesText: '',
    coordinatorSignatoryName: primaryCoordinator,
    coordinatorSignatoryTitle: 'Faculty Coordinator',
    hodSignatoryName: hod,
    hodSignatoryTitle: 'Head of Department',
    activities: selectedActivities,
  };
}

// ── Start completely empty (no pre-existing example activities or reports) ──
let nextSequence = 1;
const activities: ActivityRecord[] = [];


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

  // ── Empty Reports Store (no pre-existing example reports) ──
  let nextReportSeq = 1;
  const reports: StoredReport[] = [];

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

  // Generate New Department DRAFT Report (Date Range OR Single Activity; VTU/BLDEACET/Principal locked; Dept & HOD editable)
  app.post('/api/reports/generate', requireAdmin, (req: Request, res: Response) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const rawScope = String(b.scopeType ?? 'DATE_RANGE').toUpperCase();
    const scopeType: 'DATE_RANGE' | 'SINGLE_ACTIVITY' =
      rawScope === 'SINGLE_ACTIVITY' ? 'SINGLE_ACTIVITY' : 'DATE_RANGE';

    let selected: ActivityRecord[] = [];
    let dateFrom: string | null = null;
    let dateTo: string | null = null;
    let activityId: string | null = null;

    if (scopeType === 'SINGLE_ACTIVITY') {
      const requestedId = String(b.activityId ?? '').trim();
      const match = activities.find((a) => a.id === requestedId);
      if (!match) {
        res.status(404).json({ error: 'Please select an existing activity for this report.' });
        return;
      }
      selected = [match];
      dateFrom = match.date;
      dateTo = match.date;
      activityId = match.id;
    } else {
      const from = String(b.dateFrom ?? '').trim();
      const to = String(b.dateTo ?? '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) {
        res.status(400).json({ error: 'Please provide a valid start and end date range.' });
        return;
      }
      selected = activities
        .filter((a) => a.date >= from && a.date <= to)
        .sort((a, b) => a.date.localeCompare(b.date));
      if (selected.length === 0) {
        res.status(400).json({
          error: `No activities found between ${from} and ${to}. Add activities in that range first.`,
        });
        return;
      }
      dateFrom = from;
      dateTo = to;
    }

    const defaultTitle =
      scopeType === 'SINGLE_ACTIVITY'
        ? selected[0].title
        : `Department Activity Report (${dateFrom} to ${dateTo})`;
    const reportTitle = String(b.reportTitle ?? defaultTitle).trim() || defaultTitle;
    const reportSubtitle = String(b.reportSubtitle ?? '').trim();
    const departmentName =
      String(b.departmentName ?? DEFAULT_DEPARTMENT_NAME).trim() || DEFAULT_DEPARTMENT_NAME;
    const academicYear =
      String(b.academicYear ?? DEFAULT_ACADEMIC_YEAR).trim() || DEFAULT_ACADEMIC_YEAR;
    const coordinatorSignatoryName =
      String(b.coordinatorSignatoryName ?? selected[0].coordinator).trim() ||
      selected[0].coordinator;
    const preparedBy = String(b.preparedBy ?? coordinatorSignatoryName).trim() || coordinatorSignatoryName;
    const hodSignatoryName =
      String(b.hodSignatoryName ?? DEFAULT_HOD_NAME).trim() || DEFAULT_HOD_NAME;

    if (reportTitle.length < 3) {
      res.status(400).json({ error: 'Report title must be at least 3 characters.' });
      return;
    }

    const seq = nextReportSeq++;
    const now = new Date().toISOString();
    const content = buildDefaultContent(selected.map(mapActivityToEntry), {
      reportTitle,
      reportSubtitle,
      departmentName,
      academicYear,
      preparedBy,
      dateFrom,
      dateTo,
      coordinatorSignatoryName,
      hodSignatoryName,
    });
    const uniqueCode = crypto.randomBytes(3).toString('hex').toUpperCase();

    const report: StoredReport = {
      id: `rep-${seq}-${uniqueCode.toLowerCase()}`,
      reportCode: `RPT-${academicYear.slice(0, 4)}-${uniqueCode}`,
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
              : `Initial draft generated for ${selected.length} activities (${dateFrom} to ${dateTo}).`,
          content: cloneContent(content),
        },
      ],
    };

    reports.unshift(report);
    res.status(201).json({ report });
  });

  // Save Edited Report Sections (keeps VTU/College/Principal locked; Dept & HOD remain editable)
  app.put('/api/reports/:id', requireAdmin, (req: Request, res: Response) => {
    const report = reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    const incoming = req.body?.content as ExportReportContent | undefined;
    const changeNote = String(req.body?.changeNote ?? 'Saved edited report sections.').trim().slice(0, 240);

    if (!incoming || !incoming.reportTitle?.trim() || !Array.isArray(incoming.activities)) {
      res.status(400).json({ error: 'Invalid report content submitted.' });
      return;
    }

    const sanitized: ExportReportContent = {
      ...cloneContent(incoming),
      universityName: VTU_UNIVERSITY_FULL,
      collegeName: COLLEGE_NAME_FULL,
      collegeShortName: COLLEGE_NAME_SHORT,
      principalName: PRINCIPAL_NAME,
      departmentName: incoming.departmentName?.trim() || DEFAULT_DEPARTMENT_NAME,
      hodSignatoryName: incoming.hodSignatoryName?.trim() || DEFAULT_HOD_NAME,
      hodSignatoryTitle: 'Head of Department',
      coordinatorSignatoryTitle: incoming.coordinatorSignatoryTitle?.trim() || 'Faculty Coordinator',
    };

    const now = new Date().toISOString();
    const wasFinal = report.status === 'FINAL';
    const nextVersion = report.currentVersion + 1;
    report.content = sanitized;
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
      content: cloneContent(sanitized),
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
