import { JAVA_BACKEND_FILES } from './javaBackendFiles';
import { JAVA_DEPLOY_FILES } from './javaDeployFiles';
import { JAVA_REPORT_FILES } from './javaReportFiles';
import { JAVA_TEMPLATE_FILES } from './javaTemplateFiles';
import type { ProjectFile } from '../types';

export const JAVA_PROJECT_FILES: ProjectFile[] = [
  ...JAVA_DEPLOY_FILES,
  ...JAVA_BACKEND_FILES,
  ...JAVA_REPORT_FILES,
  ...JAVA_TEMPLATE_FILES,
];

export const FOLDER_STRUCTURE_TEXT = `dept-activity-report-generator/
├── Dockerfile.vercel                 (NEW: multi-stage Java 17 Maven build)
├── .dockerignore                     (NEW: excludes secrets, target/, IDE files)
├── pom.xml                           (OpenPDF + Apache POI + Spring Boot 3.3.5)
├── .env.example                      (Updated: AUTH_SESSION_SECRET, COOKIE_SECURE)
├── README.md
├── database/
│   └── schema.sql                    (activities, activity_photos, reports, report_versions)
└── src/
    └── main/
        ├── java/
        │   └── in/edu/vtu/deptreport/
        │       ├── DeptReportApplication.java
        │       ├── config/
        │       │   ├── SecurityConfig.java          (Updated: STATELESS cookie auth)
        │       │   ├── StatelessAuthFilter.java     (NEW: verifies DEPT_AUTH cookie)
        │       │   ├── StatelessTokenService.java   (NEW: HMAC-SHA256 token signer)
        │       │   └── SupabaseProperties.java
        │       ├── controller/
        │       │   ├── ActivityController.java
        │       │   ├── AuthController.java
        │       │   ├── HomeController.java          (Updated: GET /health)
        │       │   └── ReportController.java        (Updated: safe error handling)
        │       ├── dto/
        │       │   ├── ActivityFormDto.java
        │       │   ├── ReportContentDto.java
        │       │   └── ReportGenerateDto.java
        │       ├── exception/
        │       │   ├── GlobalExceptionHandler.java  (Updated: domain rule handler)
        │       │   ├── ResourceNotFoundException.java
        │       │   └── StorageException.java
        │       ├── model/
        │       │   ├── Activity.java
        │       │   ├── ActivityPhoto.java
        │       │   ├── ActivityType.java
        │       │   ├── Report.java
        │       │   ├── ReportStatus.java
        │       │   └── ReportVersion.java
        │       ├── repository/
        │       │   ├── ActivityPhotoRepository.java
        │       │   ├── ActivityRepository.java
        │       │   ├── ReportRepository.java        (Updated: SELECT DISTINCT)
        │       │   └── ReportVersionRepository.java
        │       └── service/
        │           ├── ActivityService.java
        │           ├── GeminiDraftService.java
        │           ├── ReportExportService.java
        │           ├── ReportService.java
        │           ├── SupabaseStorageService.java
        │           └── impl/
        │               ├── ActivityServiceImpl.java
        │               ├── GeminiDraftServiceImpl.java
        │               ├── ReportExportServiceImpl.java  (Updated: SSRF guard, PNG/JPG, Page X of Y)
        │               ├── ReportServiceImpl.java        (Updated: UUID code, safe edit merge)
        │               └── SupabaseStorageServiceImpl.java (Updated: %20 URL encoding)
        └── resources/
            ├── application.yml       (Updated: PORT, session pooler Hikari, stateless auth)
            ├── static/
            │   ├── css/
            │   │   └── styles.css
            │   └── js/
            │       └── effects3d.js
            └── templates/
                ├── layout.html
                ├── index.html
                ├── login.html
                ├── error.html
                ├── activities/
                │   ├── list.html
                │   ├── form.html
                │   └── view.html
                └── reports/
                    ├── list.html
                    └── preview.html                 (Updated: XSRF cookie, full section edits)`;

export const SUPABASE_SCHEMA_SQL =
  JAVA_BACKEND_FILES.find((f) => f.path === 'database/schema.sql')?.content ?? '';

export const ENV_EXAMPLE_CONTENT =
  JAVA_BACKEND_FILES.find((f) => f.path === '.env.example')?.content ?? '';
