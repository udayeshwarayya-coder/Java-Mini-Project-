export type ActivityType =
  | 'WORKSHOP'
  | 'SEMINAR'
  | 'FDP'
  | 'HACKATHON'
  | 'INDUSTRIAL_VISIT';

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  WORKSHOP: 'Workshop',
  SEMINAR: 'Seminar',
  FDP: 'FDP',
  HACKATHON: 'Hackathon',
  INDUSTRIAL_VISIT: 'Industrial Visit',
};

export const ACTIVITY_TYPES: ActivityType[] = [
  'WORKSHOP',
  'SEMINAR',
  'FDP',
  'HACKATHON',
  'INDUSTRIAL_VISIT',
];

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB total per upload

export interface ActivityPhoto {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  url: string;
  storagePath: string;
  caption?: string;
}

export interface Activity {
  id: string;
  accessionNo: string;
  title: string;
  type: ActivityType;
  date: string; // YYYY-MM-DD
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

export interface ActivityFormInput {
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
  removedPhotoIds?: string[];
}

export interface AuthStatus {
  needsSetup: boolean;
  authenticated: boolean;
  username: string | null;
  usesEnvPassword: boolean;
}

export interface ProjectFile {
  path: string;
  layer:
    | 'config'
    | 'database'
    | 'model'
    | 'dto'
    | 'repository'
    | 'service'
    | 'controller'
    | 'exception'
    | 'templates'
    | 'static';
  language: 'java' | 'xml' | 'sql' | 'yaml' | 'html' | 'css' | 'js' | 'env' | 'markdown';
  summary: string;
  content: string;
}

export type ReportStatus = 'DRAFT' | 'UNDER_REVIEW' | 'FINAL';

export type ReportScopeType = 'DATE_RANGE' | 'SINGLE_ACTIVITY';

export interface ReportPhotoItem {
  id: string;
  fileName: string;
  url: string;
  caption: string;
}

export interface ReportActivityEntry {
  activityId: string;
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
  photos: ReportPhotoItem[];
}

export interface ReportContent {
  reportTitle: string;
  collegeName: string;
  departmentName: string;
  academicYear: string;
  preparedBy: string;
  certificateText: string;
  overallOutcomes: string;
  conclusion: string;
  coordinatorSignatoryName: string;
  coordinatorSignatoryTitle: string;
  hodSignatoryName: string;
  hodSignatoryTitle: string;
  activities: ReportActivityEntry[];
}

export interface ReportVersion {
  versionNumber: number;
  statusAtSave: ReportStatus;
  savedBy: string;
  savedAt: string;
  changeNote: string;
  content: ReportContent;
}

export interface DepartmentReport {
  id: string;
  reportCode: string;
  scopeType: ReportScopeType;
  dateFrom: string | null;
  dateTo: string | null;
  activityId: string | null;
  status: ReportStatus;
  currentVersion: number;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  content: ReportContent;
  versions: ReportVersion[];
}

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  DRAFT: 'Draft',
  UNDER_REVIEW: 'Under Review',
  FINAL: 'Final Approved',
};

