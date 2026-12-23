import type { ProjectFile } from '../types';

export const JAVA_BACKEND_FILES: ProjectFile[] = [
  {
    path: 'pom.xml',
    layer: 'config',
    language: 'xml',
    summary: 'Maven build file with Java 17 and Spring Boot 3.3.5 dependencies.',
    content: `<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>

    <parent>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-parent</artifactId>
        <version>3.3.5</version>
        <relativePath/>
    </parent>

    <groupId>in.edu.vtu</groupId>
    <artifactId>dept-activity-report-generator</artifactId>
    <version>1.0.0</version>
    <name>Department Activity Report Generator</name>
    <description>VTU Java Mini Project using Spring Boot 3, Thymeleaf, JPA, and Supabase</description>

    <properties>
        <java.version>17</java.version>
    </properties>

    <dependencies>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-web</artifactId>
        </dependency>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-thymeleaf</artifactId>
        </dependency>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-data-jpa</artifactId>
        </dependency>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-validation</artifactId>
        </dependency>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-security</artifactId>
        </dependency>
        <dependency>
            <groupId>org.thymeleaf.extras</groupId>
            <artifactId>thymeleaf-extras-springsecurity6</artifactId>
        </dependency>
        <dependency>
            <groupId>org.postgresql</groupId>
            <artifactId>postgresql</artifactId>
            <scope>runtime</scope>
        </dependency>
        <!-- OpenPDF for official PDF export -->
        <dependency>
            <groupId>com.github.librepdf</groupId>
            <artifactId>openpdf</artifactId>
            <version>2.0.3</version>
        </dependency>
        <!-- Apache POI for Microsoft Word (.docx) export -->
        <dependency>
            <groupId>org.apache.poi</groupId>
            <artifactId>poi-ooxml</artifactId>
            <version>5.3.0</version>
        </dependency>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-test</artifactId>
            <scope>test</scope>
        </dependency>
    </dependencies>

    <build>
        <plugins>
            <plugin>
                <groupId>org.springframework.boot</groupId>
                <artifactId>spring-boot-maven-plugin</artifactId>
            </plugin>
        </plugins>
    </build>
</project>
`,
  },
  {
    path: '.env.example',
    layer: 'config',
    language: 'env',
    summary: 'Template of environment variables for Supabase PostgreSQL, Storage, and Admin login.',
    content: `# Supabase PostgreSQL JDBC connection (use the Session pooler host, port 5432, SSL required)
DB_URL=jdbc:postgresql://aws-0-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=require
DB_USERNAME=postgres.YOUR_PROJECT_REF
DB_PASSWORD=YOUR_SUPABASE_DB_PASSWORD

# Supabase Storage (Settings -> API)
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
SUPABASE_BUCKET=activity-photos

# Admin Login Credentials (loaded by Spring Security using BCrypt hashing at startup)
ADMIN_USERNAME=admin
ADMIN_PASSWORD=CHANGE_ME_STRONG_PASSWORD

# Institution Details (University, College & Principal are fixed; Department & HOD are editable per report)
APP_UNIVERSITY_NAME=VISVESVARAYA TECHNOLOGICAL UNIVERSITY, JNANA SANGAMA, BELAGAVI, KARNATAKA
APP_COLLEGE_NAME=B.L.D.E. Association's VACHANA PITAMAHA DR. P. G. HALAKATTI COLLEGE OF ENGINEERING AND TECHNOLOGY, VIJAYAPURA – 586103
APP_COLLEGE_SHORT_NAME=BLDEA's V. P. Dr. P. G. Halakatti College of Engineering and Technology, Vijayapura
APP_PRINCIPAL_NAME=Dr. Manjunath P.
APP_DEPARTMENT_NAME=DEPARTMENT OF CSE (AI & ML)
APP_HOD_NAME=Dr. Sumangala Biradar
APP_ACADEMIC_YEAR=2026 – 2027
SERVER_PORT=8080

# Optional: Gemini API key for "Draft with AI" formal wording assistant (server-side only)
GEMINI_API_KEY=YOUR_GEMINI_API_KEY

# Required for stateless login across restarts & multiple instances (generate 32+ random chars)
# Example: openssl rand -hex 32
AUTH_SESSION_SECRET=CHANGE_ME_AT_LEAST_32_RANDOM_CHARACTERS
COOKIE_SECURE=true
`,
  },
  {
    path: 'database/schema.sql',
    layer: 'database',
    language: 'sql',
    summary: 'Complete Supabase PostgreSQL schema script with constraints, indexes, and updated_at trigger.',
    content: `-- ============================================================================
-- Department Activity Report Generator - Supabase PostgreSQL Schema
-- Run this script inside Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Main activities table
CREATE TABLE IF NOT EXISTS public.activities (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title             VARCHAR(150) NOT NULL CHECK (char_length(trim(title)) >= 3),
    type              VARCHAR(30)  NOT NULL CHECK (
                        type IN ('WORKSHOP', 'SEMINAR', 'FDP', 'HACKATHON', 'INDUSTRIAL_VISIT')
                      ),
    activity_date     DATE         NOT NULL,
    venue             VARCHAR(150) NOT NULL CHECK (char_length(trim(venue)) >= 2),
    coordinator       VARCHAR(120) NOT NULL CHECK (char_length(trim(coordinator)) >= 2),
    resource_person   VARCHAR(150) NOT NULL CHECK (char_length(trim(resource_person)) >= 2),
    participant_count INTEGER      NOT NULL CHECK (participant_count BETWEEN 1 AND 5000),
    objectives        TEXT         NOT NULL CHECK (char_length(trim(objectives)) >= 10),
    description       TEXT         NOT NULL CHECK (char_length(trim(description)) >= 20),
    outcomes          TEXT         NOT NULL CHECK (char_length(trim(outcomes)) >= 10),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 2. Activity photos metadata table (binary files live in Supabase Storage, NOT PostgreSQL or server disk)
CREATE TABLE IF NOT EXISTS public.activity_photos (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    activity_id       BIGINT       NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
    object_path       VARCHAR(300) NOT NULL UNIQUE,
    public_url        VARCHAR(600) NOT NULL,
    original_filename VARCHAR(200) NOT NULL,
    content_type      VARCHAR(80)  NOT NULL CHECK (
                        content_type IN ('image/jpeg', 'image/png', 'image/webp')
                      ),
    size_bytes        BIGINT       NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 4194304),
    uploaded_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 3. Helpful indexes for fast filtering and search
CREATE INDEX IF NOT EXISTS idx_activities_date ON public.activities (activity_date DESC);
CREATE INDEX IF NOT EXISTS idx_activities_type ON public.activities (type);
CREATE INDEX IF NOT EXISTS idx_activities_title_lower ON public.activities (LOWER(title));
CREATE INDEX IF NOT EXISTS idx_photos_activity_id ON public.activity_photos (activity_id);

-- 4. Automatically refresh updated_at on every row modification
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_activities_updated_at ON public.activities;
CREATE TRIGGER trg_activities_updated_at
    BEFORE UPDATE ON public.activities
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- 5. Create the public Supabase Storage bucket for activity photographs
--    (Max 4 MB per file enforced both by bucket policy and Spring Boot service)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'activity-photos',
    'activity-photos',
    true,
    4194304,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- 6. Allow public read access on objects in the activity-photos bucket
--    (Uploads and deletes are performed exclusively by Spring Boot using SUPABASE_SERVICE_ROLE_KEY)
DROP POLICY IF EXISTS "Public Read Activity Photos" ON storage.objects;
CREATE POLICY "Public Read Activity Photos"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'activity-photos');

-- 7. Generated Reports table (supports DRAFT -> UNDER_REVIEW -> FINAL approval lifecycle)
CREATE TABLE IF NOT EXISTS public.reports (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    report_code     VARCHAR(40)  NOT NULL UNIQUE,
    scope_type      VARCHAR(24)  NOT NULL DEFAULT 'SINGLE_ACTIVITY' CHECK (scope_type IN ('DATE_RANGE', 'SINGLE_ACTIVITY')),
    date_from       DATE,
    date_to         DATE,
    activity_id     BIGINT REFERENCES public.activities(id) ON DELETE SET NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'DRAFT'
                    CHECK (status IN ('DRAFT', 'UNDER_REVIEW', 'FINAL')),
    current_version INTEGER      NOT NULL DEFAULT 1,
    report_title    VARCHAR(200) NOT NULL,
    college_name    VARCHAR(200) NOT NULL,
    department_name VARCHAR(200) NOT NULL,
    academic_year   VARCHAR(20)  NOT NULL,
    prepared_by     VARCHAR(150) NOT NULL,
    content_json    TEXT         NOT NULL,
    approved_by     VARCHAR(150),
    approved_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 8. Immutable version history snapshots for every report edit, review, approval, or restore
CREATE TABLE IF NOT EXISTS public.report_versions (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    report_id       BIGINT       NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
    version_number  INTEGER      NOT NULL,
    status_at_save  VARCHAR(20)  NOT NULL CHECK (status_at_save IN ('DRAFT', 'UNDER_REVIEW', 'FINAL')),
    saved_by        VARCHAR(150) NOT NULL,
    change_note     VARCHAR(300) NOT NULL,
    content_json    TEXT         NOT NULL,
    saved_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (report_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_reports_updated_at ON public.reports (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_report_versions_report ON public.report_versions (report_id, version_number DESC);
`,
  },
  {
    path: 'src/main/resources/application.yml',
    layer: 'config',
    language: 'yaml',
    summary: 'Spring Boot configuration tuned for Vercel PORT, stateless auth, and Supabase Session Pooler with SSL.',
    content: `server:
  port: \${PORT:\${SERVER_PORT:8080}}
  forward-headers-strategy: framework

spring:
  application:
    name: dept-activity-report-generator

  datasource:
    url: \${DB_URL}
    username: \${DB_USERNAME}
    password: \${DB_PASSWORD}
    driver-class-name: org.postgresql.Driver
    hikari:
      pool-name: vtu-supabase-pool
      maximum-pool-size: 3
      minimum-idle: 0
      idle-timeout: 30000
      max-lifetime: 300000
      keepalive-time: 120000
      connection-timeout: 20000

  jpa:
    hibernate:
      ddl-auto: validate
    open-in-view: false
    properties:
      hibernate:
        format_sql: false
        jdbc:
          time_zone: Asia/Kolkata

  servlet:
    multipart:
      enabled: true
      max-file-size: 4MB
      max-request-size: 5MB
      file-size-threshold: 5MB

  thymeleaf:
    cache: true
    mode: HTML
    encoding: UTF-8

supabase:
  url: \${SUPABASE_URL}
  service-role-key: \${SUPABASE_SERVICE_ROLE_KEY}
  bucket: \${SUPABASE_BUCKET:activity-photos}

app:
  admin:
    username: \${ADMIN_USERNAME}
    password: \${ADMIN_PASSWORD}
  auth:
    session-secret: \${AUTH_SESSION_SECRET:}
    cookie-secure: \${COOKIE_SECURE:true}
  university-name: \${APP_UNIVERSITY_NAME:VISVESVARAYA TECHNOLOGICAL UNIVERSITY, JNANA SANGAMA, BELAGAVI, KARNATAKA}
  college-name: \${APP_COLLEGE_NAME:B.L.D.E. Association's VACHANA PITAMAHA DR. P. G. HALAKATTI COLLEGE OF ENGINEERING AND TECHNOLOGY, VIJAYAPURA – 586103}
  college-short-name: \${APP_COLLEGE_SHORT_NAME:BLDEA's V. P. Dr. P. G. Halakatti College of Engineering and Technology, Vijayapura}
  principal-name: \${APP_PRINCIPAL_NAME:Dr. Manjunath P.}
  department-name: \${APP_DEPARTMENT_NAME:DEPARTMENT OF CSE (AI & ML)}
  hod-name: \${APP_HOD_NAME:Dr. Sumangala Biradar}
  academic-year: \${APP_ACADEMIC_YEAR:2026 – 2027}
  upload:
    max-total-bytes: 4194304

gemini:
  api-key: \${GEMINI_API_KEY:}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/DeptReportApplication.java',
    layer: 'config',
    language: 'java',
    summary: 'Main Spring Boot entry point enabling typed configuration properties.',
    content: `package in.edu.vtu.deptreport;

import in.edu.vtu.deptreport.config.SupabaseProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(SupabaseProperties.class)
public class DeptReportApplication {

    public static void main(String[] args) {
        SpringApplication.run(DeptReportApplication.class, args);
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/model/ActivityType.java',
    layer: 'model',
    language: 'java',
    summary: 'Type-safe enum of supported VTU department activity categories.',
    content: `package in.edu.vtu.deptreport.model;

public enum ActivityType {
    WORKSHOP("Workshop"),
    SEMINAR("Seminar"),
    FDP("FDP"),
    HACKATHON("Hackathon"),
    INDUSTRIAL_VISIT("Industrial Visit");

    private final String displayName;

    ActivityType(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/model/Activity.java',
    layer: 'model',
    language: 'java',
    summary: 'JPA entity modeling a department activity with encapsulated photo collection.',
    content: `package in.edu.vtu.deptreport.model;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@Entity
@Table(name = "activities")
public class Activity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ActivityType type;

    @Column(name = "activity_date", nullable = false)
    private LocalDate activityDate;

    @Column(nullable = false, length = 150)
    private String venue;

    @Column(nullable = false, length = 120)
    private String coordinator;

    @Column(name = "resource_person", nullable = false, length = 150)
    private String resourcePerson;

    @Column(name = "participant_count", nullable = false)
    private Integer participantCount;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String objectives;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String outcomes;

    @OneToMany(mappedBy = "activity", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("uploadedAt ASC")
    private List<ActivityPhoto> photos = new ArrayList<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    protected Activity() {
        // Required by JPA specification
    }

    public Activity(
            String title,
            ActivityType type,
            LocalDate activityDate,
            String venue,
            String coordinator,
            String resourcePerson,
            Integer participantCount,
            String objectives,
            String description,
            String outcomes) {
        this.title = title;
        this.type = type;
        this.activityDate = activityDate;
        this.venue = venue;
        this.coordinator = coordinator;
        this.resourcePerson = resourcePerson;
        this.participantCount = participantCount;
        this.objectives = objectives;
        this.description = description;
        this.outcomes = outcomes;
    }

    @PrePersist
    protected void onCreate() {
        OffsetDateTime now = OffsetDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    public void updateDetails(
            String title,
            ActivityType type,
            LocalDate activityDate,
            String venue,
            String coordinator,
            String resourcePerson,
            Integer participantCount,
            String objectives,
            String description,
            String outcomes) {
        this.title = title;
        this.type = type;
        this.activityDate = activityDate;
        this.venue = venue;
        this.coordinator = coordinator;
        this.resourcePerson = resourcePerson;
        this.participantCount = participantCount;
        this.objectives = objectives;
        this.description = description;
        this.outcomes = outcomes;
    }

    public void addPhoto(ActivityPhoto photo) {
        photos.add(photo);
        photo.attachTo(this);
    }

    public void removePhoto(ActivityPhoto photo) {
        photos.remove(photo);
        photo.detach();
    }

    public String getAccessionCode() {
        if (id == null || activityDate == null) {
            return "VTU-DRAFT";
        }
        return String.format("VTU-CSE-%d-%03d", activityDate.getYear(), id);
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public ActivityType getType() {
        return type;
    }

    public LocalDate getActivityDate() {
        return activityDate;
    }

    public String getVenue() {
        return venue;
    }

    public String getCoordinator() {
        return coordinator;
    }

    public String getResourcePerson() {
        return resourcePerson;
    }

    public Integer getParticipantCount() {
        return participantCount;
    }

    public String getObjectives() {
        return objectives;
    }

    public String getDescription() {
        return description;
    }

    public String getOutcomes() {
        return outcomes;
    }

    public List<ActivityPhoto> getPhotos() {
        return Collections.unmodifiableList(photos);
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/model/ActivityPhoto.java',
    layer: 'model',
    language: 'java',
    summary: 'JPA entity storing Supabase Storage metadata for each uploaded activity photo.',
    content: `package in.edu.vtu.deptreport.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;

@Entity
@Table(name = "activity_photos")
public class ActivityPhoto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "activity_id", nullable = false)
    private Activity activity;

    @Column(name = "object_path", nullable = false, unique = true, length = 300)
    private String objectPath;

    @Column(name = "public_url", nullable = false, length = 600)
    private String publicUrl;

    @Column(name = "original_filename", nullable = false, length = 200)
    private String originalFilename;

    @Column(name = "content_type", nullable = false, length = 80)
    private String contentType;

    @Column(name = "size_bytes", nullable = false)
    private Long sizeBytes;

    @Column(name = "uploaded_at", nullable = false, updatable = false)
    private OffsetDateTime uploadedAt;

    protected ActivityPhoto() {
        // Required by JPA specification
    }

    public ActivityPhoto(
            String objectPath,
            String publicUrl,
            String originalFilename,
            String contentType,
            Long sizeBytes) {
        this.objectPath = objectPath;
        this.publicUrl = publicUrl;
        this.originalFilename = originalFilename;
        this.contentType = contentType;
        this.sizeBytes = sizeBytes;
    }

    @PrePersist
    protected void onCreate() {
        this.uploadedAt = OffsetDateTime.now();
    }

    void attachTo(Activity activity) {
        this.activity = activity;
    }

    void detach() {
        this.activity = null;
    }

    public String getFormattedSize() {
        if (sizeBytes == null) {
            return "0 KB";
        }
        if (sizeBytes < 1024 * 1024) {
            return String.format("%.1f KB", sizeBytes / 1024.0);
        }
        return String.format("%.2f MB", sizeBytes / (1024.0 * 1024.0));
    }

    public Long getId() {
        return id;
    }

    public Activity getActivity() {
        return activity;
    }

    public String getObjectPath() {
        return objectPath;
    }

    public String getPublicUrl() {
        return publicUrl;
    }

    public String getOriginalFilename() {
        return originalFilename;
    }

    public String getContentType() {
        return contentType;
    }

    public Long getSizeBytes() {
        return sizeBytes;
    }

    public OffsetDateTime getUploadedAt() {
        return uploadedAt;
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/dto/ActivityFormDto.java',
    layer: 'dto',
    language: 'java',
    summary: 'Form-backing DTO with Jakarta Bean Validation annotations and clear messages.',
    content: `package in.edu.vtu.deptreport.dto;

import in.edu.vtu.deptreport.model.Activity;
import in.edu.vtu.deptreport.model.ActivityType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;

public class ActivityFormDto {

    @NotBlank(message = "Activity title is required.")
    @Size(min = 3, max = 150, message = "Title must be between 3 and 150 characters.")
    private String title;

    @NotNull(message = "Please choose an activity type.")
    private ActivityType type;

    @NotNull(message = "Activity date is required.")
    @PastOrPresent(message = "Activity date cannot be in the future.")
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate activityDate;

    @NotBlank(message = "Venue is required.")
    @Size(min = 2, max = 150, message = "Venue must be between 2 and 150 characters.")
    private String venue;

    @NotBlank(message = "Coordinator name is required.")
    @Size(min = 2, max = 120, message = "Coordinator name must be between 2 and 120 characters.")
    private String coordinator;

    @NotBlank(message = "Resource person name is required.")
    @Size(min = 2, max = 150, message = "Resource person must be between 2 and 150 characters.")
    private String resourcePerson;

    @NotNull(message = "Participant count is required.")
    @Min(value = 1, message = "At least 1 participant is required.")
    @Max(value = 5000, message = "Participant count cannot exceed 5,000.")
    private Integer participantCount;

    @NotBlank(message = "Objectives are required.")
    @Size(min = 10, max = 3000, message = "Objectives must be between 10 and 3,000 characters.")
    private String objectives;

    @NotBlank(message = "Detailed description is required.")
    @Size(min = 20, max = 6000, message = "Description must be between 20 and 6,000 characters.")
    private String description;

    @NotBlank(message = "Outcomes are required.")
    @Size(min = 10, max = 3000, message = "Outcomes must be between 10 and 3,000 characters.")
    private String outcomes;

    public static ActivityFormDto fromEntity(Activity activity) {
        ActivityFormDto dto = new ActivityFormDto();
        dto.setTitle(activity.getTitle());
        dto.setType(activity.getType());
        dto.setActivityDate(activity.getActivityDate());
        dto.setVenue(activity.getVenue());
        dto.setCoordinator(activity.getCoordinator());
        dto.setResourcePerson(activity.getResourcePerson());
        dto.setParticipantCount(activity.getParticipantCount());
        dto.setObjectives(activity.getObjectives());
        dto.setDescription(activity.getDescription());
        dto.setOutcomes(activity.getOutcomes());
        return dto;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public ActivityType getType() {
        return type;
    }

    public void setType(ActivityType type) {
        this.type = type;
    }

    public LocalDate getActivityDate() {
        return activityDate;
    }

    public void setActivityDate(LocalDate activityDate) {
        this.activityDate = activityDate;
    }

    public String getVenue() {
        return venue;
    }

    public void setVenue(String venue) {
        this.venue = venue;
    }

    public String getCoordinator() {
        return coordinator;
    }

    public void setCoordinator(String coordinator) {
        this.coordinator = coordinator;
    }

    public String getResourcePerson() {
        return resourcePerson;
    }

    public void setResourcePerson(String resourcePerson) {
        this.resourcePerson = resourcePerson;
    }

    public Integer getParticipantCount() {
        return participantCount;
    }

    public void setParticipantCount(Integer participantCount) {
        this.participantCount = participantCount;
    }

    public String getObjectives() {
        return objectives;
    }

    public void setObjectives(String objectives) {
        this.objectives = objectives;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getOutcomes() {
        return outcomes;
    }

    public void setOutcomes(String outcomes) {
        this.outcomes = outcomes;
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/repository/ActivityRepository.java',
    layer: 'repository',
    language: 'java',
    summary: 'Spring Data JPA repository with parameterized search and aggregate summary queries.',
    content: `package in.edu.vtu.deptreport.repository;

import in.edu.vtu.deptreport.model.Activity;
import in.edu.vtu.deptreport.model.ActivityType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ActivityRepository extends JpaRepository<Activity, Long> {

    @Query("""
            SELECT DISTINCT a FROM Activity a
            LEFT JOIN FETCH a.photos
            WHERE (:type IS NULL OR a.type = :type)
              AND (:keyword IS NULL OR :keyword = '' OR
                   LOWER(a.title) LIKE LOWER(CONCAT('%', :keyword, '%')) OR
                   LOWER(a.venue) LIKE LOWER(CONCAT('%', :keyword, '%')) OR
                   LOWER(a.coordinator) LIKE LOWER(CONCAT('%', :keyword, '%')) OR
                   LOWER(a.resourcePerson) LIKE LOWER(CONCAT('%', :keyword, '%')))
            ORDER BY a.activityDate DESC, a.id DESC
            """)
    List<Activity> searchActivities(
            @Param("keyword") String keyword,
            @Param("type") ActivityType type);

    @Query("""
            SELECT a FROM Activity a
            LEFT JOIN FETCH a.photos
            WHERE a.id = :id
            """)
    Optional<Activity> findByIdWithPhotos(@Param("id") Long id);

    @Query("SELECT COALESCE(SUM(a.participantCount), 0) FROM Activity a")
    Long sumTotalParticipants();

    List<Activity> findTop4ByOrderByActivityDateDescIdDesc();
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/repository/ActivityPhotoRepository.java',
    layer: 'repository',
    language: 'java',
    summary: 'Repository for querying and removing individual activity photo records.',
    content: `package in.edu.vtu.deptreport.repository;

import in.edu.vtu.deptreport.model.ActivityPhoto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ActivityPhotoRepository extends JpaRepository<ActivityPhoto, Long> {

    Optional<ActivityPhoto> findByIdAndActivityId(Long photoId, Long activityId);
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/config/SupabaseProperties.java',
    layer: 'config',
    language: 'java',
    summary: 'Typed record binding Supabase URL, service key, and bucket name from env vars.',
    content: `package in.edu.vtu.deptreport.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "supabase")
public record SupabaseProperties(
        String url,
        String serviceRoleKey,
        String bucket
) {
    public String normalizedBaseUrl() {
        return url != null && url.endsWith("/")
                ? url.substring(0, url.length() - 1)
                : url;
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/config/SecurityConfig.java',
    layer: 'config',
    language: 'java',
    summary: '100% stateless Spring Security config using HMAC-SHA256 signed HttpOnly cookies and cookie CSRF.',
    content: `package in.edu.vtu.deptreport.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.savedrequest.NullRequestCache;

import java.time.Duration;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    public static final String AUTH_COOKIE_NAME = "DEPT_AUTH";

    @Bean
    public StatelessTokenService statelessTokenService(
            @Value("\${app.auth.session-secret:}") String sessionSecret,
            @Value("\${app.admin.password}") String adminPassword) {
        return new StatelessTokenService(sessionSecret, adminPassword);
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            StatelessTokenService tokenService,
            @Value("\${app.auth.cookie-secure:true}") boolean cookieSecure) throws Exception {

        StatelessAuthFilter authFilter = new StatelessAuthFilter(tokenService);

        http
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .requestCache(rc -> rc.requestCache(new NullRequestCache()))
            .csrf(csrf -> csrf.csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse()))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(
                    "/",
                    "/health",
                    "/login",
                    "/activities",
                    "/activities/{id:[0-9]+}",
                    "/css/**",
                    "/js/**",
                    "/images/**",
                    "/error"
                ).permitAll()
                .requestMatchers(
                    "/activities/new",
                    "/activities/*/edit",
                    "/activities/*/delete",
                    "/activities/*/photos/*/delete",
                    "/reports/**"
                ).hasRole("ADMIN")
                .anyRequest().authenticated()
            )
            .addFilterBefore(authFilter, UsernamePasswordAuthenticationFilter.class)
            .formLogin(form -> form
                .loginPage("/login")
                .successHandler((request, response, authentication) -> {
                    String token = tokenService.issueToken(authentication.getName(), "ROLE_ADMIN");
                    ResponseCookie cookie = ResponseCookie.from(AUTH_COOKIE_NAME, token)
                            .httpOnly(true)
                            .secure(cookieSecure)
                            .sameSite("Lax")
                            .path("/")
                            .maxAge(Duration.ofHours(8))
                            .build();
                    response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
                    response.sendRedirect("/activities");
                })
                .failureUrl("/login?error=true")
                .permitAll()
            )
            .logout(logout -> logout
                .logoutUrl("/logout")
                .logoutSuccessHandler((request, response, authentication) -> {
                    ResponseCookie clear = ResponseCookie.from(AUTH_COOKIE_NAME, "")
                            .httpOnly(true)
                            .secure(cookieSecure)
                            .sameSite("Lax")
                            .path("/")
                            .maxAge(0)
                            .build();
                    response.addHeader(HttpHeaders.SET_COOKIE, clear.toString());
                    response.sendRedirect("/?logout=true");
                })
                .deleteCookies(AUTH_COOKIE_NAME, "XSRF-TOKEN")
                .permitAll()
            );

        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public UserDetailsService userDetailsService(
            @Value("\${app.admin.username}") String adminUsername,
            @Value("\${app.admin.password}") String adminPassword,
            PasswordEncoder passwordEncoder) {

        if (adminUsername == null || adminUsername.isBlank()
                || adminPassword == null || adminPassword.isBlank()) {
            throw new IllegalStateException(
                    "ADMIN_USERNAME and ADMIN_PASSWORD environment variables must be set.");
        }

        UserDetails admin = User.builder()
                .username(adminUsername.trim())
                .password(passwordEncoder.encode(adminPassword))
                .roles("ADMIN")
                .build();

        return new InMemoryUserDetailsManager(admin);
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/exception/ResourceNotFoundException.java',
    layer: 'exception',
    language: 'java',
    summary: 'Domain exception thrown when a requested activity or photo does not exist.',
    content: `package in.edu.vtu.deptreport.exception;

public class ResourceNotFoundException extends RuntimeException {
    public ResourceNotFoundException(String message) {
        super(message);
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/exception/StorageException.java',
    layer: 'exception',
    language: 'java',
    summary: 'Domain exception for upload validation errors and Supabase Storage failures.',
    content: `package in.edu.vtu.deptreport.exception;

public class StorageException extends RuntimeException {
    public StorageException(String message) {
        super(message);
    }

    public StorageException(String message, Throwable cause) {
        super(message, cause);
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/exception/GlobalExceptionHandler.java',
    layer: 'exception',
    language: 'java',
    summary: 'Centralized @ControllerAdvice turning technical exceptions into clear user messages.',
    content: `package in.edu.vtu.deptreport.exception;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@ControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(ResourceNotFoundException.class)
    @ResponseStatus(HttpStatus.NOT_FOUND)
    public String handleNotFound(ResourceNotFoundException ex, Model model) {
        model.addAttribute("statusCode", 404);
        model.addAttribute("errorTitle", "Record Not Found");
        model.addAttribute("errorMessage", ex.getMessage());
        return "error";
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public String handleMaxUploadSize(
            MaxUploadSizeExceededException ex,
            HttpServletRequest request,
            RedirectAttributes redirectAttributes) {
        redirectAttributes.addFlashAttribute(
                "errorMessage",
                "Total uploaded photos exceed the 4 MB limit. Please compress or remove some images.");
        String referer = request.getHeader("Referer");
        if (referer != null && referer.startsWith(request.getScheme() + "://" + request.getServerName())) {
            return "redirect:" + referer;
        }
        return "redirect:/activities";
    }

    @ExceptionHandler(StorageException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public String handleStorageError(StorageException ex, Model model) {
        model.addAttribute("statusCode", 400);
        model.addAttribute("errorTitle", "Photo Storage Error");
        model.addAttribute("errorMessage", ex.getMessage());
        return "error";
    }

    @ExceptionHandler({IllegalStateException.class, IllegalArgumentException.class})
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public String handleDomainRule(RuntimeException ex, Model model) {
        model.addAttribute("statusCode", 400);
        model.addAttribute("errorTitle", "Action Not Allowed");
        model.addAttribute("errorMessage", ex.getMessage());
        return "error";
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/service/SupabaseStorageService.java',
    layer: 'service',
    language: 'java',
    summary: 'Service interface decoupling controllers from Supabase Storage HTTP details.',
    content: `package in.edu.vtu.deptreport.service;

import in.edu.vtu.deptreport.model.ActivityPhoto;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface SupabaseStorageService {

    List<ActivityPhoto> uploadPhotos(Long activityId, List<MultipartFile> files);

    void deletePhoto(String objectPath);
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/service/impl/SupabaseStorageServiceImpl.java',
    layer: 'service',
    language: 'java',
    summary: 'Java 17 HttpClient implementation enforcing 4 MB total cap and direct Supabase upload.',
    content: `package in.edu.vtu.deptreport.service.impl;

import in.edu.vtu.deptreport.config.SupabaseProperties;
import in.edu.vtu.deptreport.exception.StorageException;
import in.edu.vtu.deptreport.model.ActivityPhoto;
import in.edu.vtu.deptreport.service.SupabaseStorageService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class SupabaseStorageServiceImpl implements SupabaseStorageService {

    private static final Set<String> ALLOWED_MIME_TYPES = Set.of(
            "image/jpeg",
            "image/png",
            "image/webp"
    );

    private static final Map<String, String> MIME_TO_EXTENSION = Map.of(
            "image/jpeg", ".jpg",
            "image/png", ".png",
            "image/webp", ".webp"
    );

    private final SupabaseProperties properties;
    private final long maxTotalBytes;
    private final HttpClient httpClient;

    public SupabaseStorageServiceImpl(
            SupabaseProperties properties,
            @Value("\${app.upload.max-total-bytes:4194304}") long maxTotalBytes) {
        this.properties = properties;
        this.maxTotalBytes = maxTotalBytes;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();
    }

    @Override
    public List<ActivityPhoto> uploadPhotos(Long activityId, List<MultipartFile> files) {
        if (files == null || files.isEmpty()) {
            return List.of();
        }

        List<MultipartFile> validFiles = files.stream()
                .filter(file -> file != null && !file.isEmpty())
                .toList();

        if (validFiles.isEmpty()) {
            return List.of();
        }

        long totalBytes = validFiles.stream().mapToLong(MultipartFile::getSize).sum();
        if (totalBytes > maxTotalBytes) {
            double totalMb = totalBytes / (1024.0 * 1024.0);
            throw new StorageException(String.format(
                    "Total photo size (%.2f MB) exceeds the 4.00 MB upload limit per submission.",
                    totalMb));
        }

        List<ActivityPhoto> uploaded = new ArrayList<>();

        try {
            for (MultipartFile file : validFiles) {
                String contentType = file.getContentType();
                if (contentType == null || !ALLOWED_MIME_TYPES.contains(contentType)) {
                    throw new StorageException(
                            "Unsupported image format for '" + safeFilename(file.getOriginalFilename())
                                    + "'. Please upload JPEG, PNG, or WEBP files only.");
                }

                byte[] bytes = file.getBytes();
                if (!matchesImageMagicBytes(bytes, contentType)) {
                    throw new StorageException(
                            "File '" + safeFilename(file.getOriginalFilename())
                                    + "' content does not match its declared image type.");
                }

                String extension = MIME_TO_EXTENSION.get(contentType);
                String objectPath = String.format("activities/%d/%s%s",
                        activityId, UUID.randomUUID(), extension);

                uploadToSupabase(objectPath, contentType, bytes);

                String publicUrl = buildPublicUrl(objectPath);
                uploaded.add(new ActivityPhoto(
                        objectPath,
                        publicUrl,
                        safeFilename(file.getOriginalFilename()),
                        contentType,
                        file.getSize()
                ));
            }
            return uploaded;
        } catch (RuntimeException ex) {
            // Roll back any partially uploaded files from this batch
            uploaded.forEach(photo -> safeDeleteQuietly(photo.getObjectPath()));
            throw ex;
        } catch (IOException ex) {
            uploaded.forEach(photo -> safeDeleteQuietly(photo.getObjectPath()));
            throw new StorageException("Could not read uploaded photo bytes.", ex);
        }
    }

    @Override
    public void deletePhoto(String objectPath) {
        if (objectPath == null || objectPath.isBlank()) {
            return;
        }
        String encodedPath = encodePathSegments(objectPath);
        String endpoint = String.format("%s/storage/v1/object/%s/%s",
                properties.normalizedBaseUrl(),
                properties.bucket(),
                encodedPath);

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(endpoint))
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", "Bearer " + properties.serviceRoleKey())
                .header("apikey", properties.serviceRoleKey())
                .DELETE()
                .build();

        try {
            HttpResponse<String> response =
                    httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 400 && response.statusCode() != 404) {
                throw new StorageException(
                        "Failed to remove photo from Supabase Storage (HTTP " + response.statusCode() + ").");
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new StorageException("Photo deletion request was interrupted.", ex);
        } catch (IOException ex) {
            throw new StorageException("Unable to reach Supabase Storage to delete photo.", ex);
        }
    }

    private void uploadToSupabase(String objectPath, String contentType, byte[] bytes) {
        String encodedPath = encodePathSegments(objectPath);
        String endpoint = String.format("%s/storage/v1/object/%s/%s",
                properties.normalizedBaseUrl(),
                properties.bucket(),
                encodedPath);

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(endpoint))
                .timeout(Duration.ofSeconds(30))
                .header("Authorization", "Bearer " + properties.serviceRoleKey())
                .header("apikey", properties.serviceRoleKey())
                .header("Content-Type", contentType)
                .header("x-upsert", "false")
                .POST(HttpRequest.BodyPublishers.ofByteArray(bytes))
                .build();

        try {
            HttpResponse<String> response =
                    httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new StorageException(
                        "Supabase Storage rejected upload (HTTP " + response.statusCode() + ").");
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new StorageException("Photo upload was interrupted.", ex);
        } catch (IOException ex) {
            throw new StorageException("Network error while uploading photo to Supabase Storage.", ex);
        }
    }

    private String buildPublicUrl(String objectPath) {
        return String.format("%s/storage/v1/object/public/%s/%s",
                properties.normalizedBaseUrl(),
                properties.bucket(),
                encodePathSegments(objectPath));
    }

    private String encodePathSegments(String path) {
        return Arrays.stream(path.split("/"))
                .map(segment -> URLEncoder.encode(segment, StandardCharsets.UTF_8).replace("+", "%20"))
                .collect(Collectors.joining("/"));
    }

    private String safeFilename(String rawName) {
        if (rawName == null || rawName.isBlank()) {
            return "activity-photo";
        }
        String base = rawName.replace("\\\\", "/");
        int lastSlash = base.lastIndexOf('/');
        String fileOnly = lastSlash >= 0 ? base.substring(lastSlash + 1) : base;
        String cleaned = fileOnly.replaceAll("[^a-zA-Z0-9._ -]", "_");
        return cleaned.length() > 180 ? cleaned.substring(cleaned.length() - 180) : cleaned;
    }

    private boolean matchesImageMagicBytes(byte[] data, String contentType) {
        if (data.length < 12) {
            return false;
        }
        return switch (contentType) {
            case "image/jpeg" -> (data[0] & 0xFF) == 0xFF
                    && (data[1] & 0xFF) == 0xD8
                    && (data[2] & 0xFF) == 0xFF;
            case "image/png" -> (data[0] & 0xFF) == 0x89
                    && data[1] == 'P' && data[2] == 'N' && data[3] == 'G';
            case "image/webp" -> data[0] == 'R' && data[1] == 'I' && data[2] == 'F' && data[3] == 'F'
                    && data[8] == 'W' && data[9] == 'E' && data[10] == 'B' && data[11] == 'P';
            default -> false;
        };
    }

    private void safeDeleteQuietly(String objectPath) {
        try {
            deletePhoto(objectPath);
        } catch (RuntimeException ignored) {
            // Best-effort cleanup after batch failure
        }
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/service/ActivityService.java',
    layer: 'service',
    language: 'java',
    summary: 'Business-logic service interface for CRUD, search, photos, and dashboard metrics.',
    content: `package in.edu.vtu.deptreport.service;

import in.edu.vtu.deptreport.dto.ActivityFormDto;
import in.edu.vtu.deptreport.model.Activity;
import in.edu.vtu.deptreport.model.ActivityType;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface ActivityService {

    List<Activity> search(String keyword, ActivityType type);

    List<Activity> findRecentActivities();

    Activity findById(Long id);

    Activity create(ActivityFormDto dto, List<MultipartFile> photos);

    Activity update(Long id, ActivityFormDto dto, List<MultipartFile> newPhotos);

    void delete(Long id);

    void deletePhoto(Long activityId, Long photoId);

    long countActivities();

    long countTotalParticipants();
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/service/impl/ActivityServiceImpl.java',
    layer: 'service',
    language: 'java',
    summary: 'Transactional service orchestrating JPA repositories and Supabase Storage.',
    content: `package in.edu.vtu.deptreport.service.impl;

import in.edu.vtu.deptreport.dto.ActivityFormDto;
import in.edu.vtu.deptreport.exception.ResourceNotFoundException;
import in.edu.vtu.deptreport.model.Activity;
import in.edu.vtu.deptreport.model.ActivityPhoto;
import in.edu.vtu.deptreport.model.ActivityType;
import in.edu.vtu.deptreport.repository.ActivityPhotoRepository;
import in.edu.vtu.deptreport.repository.ActivityRepository;
import in.edu.vtu.deptreport.service.ActivityService;
import in.edu.vtu.deptreport.service.SupabaseStorageService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.List;

@Service
public class ActivityServiceImpl implements ActivityService {

    private final ActivityRepository activityRepository;
    private final ActivityPhotoRepository photoRepository;
    private final SupabaseStorageService storageService;

    public ActivityServiceImpl(
            ActivityRepository activityRepository,
            ActivityPhotoRepository photoRepository,
            SupabaseStorageService storageService) {
        this.activityRepository = activityRepository;
        this.photoRepository = photoRepository;
        this.storageService = storageService;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Activity> search(String keyword, ActivityType type) {
        String cleanKeyword = keyword == null ? "" : keyword.trim();
        return activityRepository.searchActivities(cleanKeyword, type);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Activity> findRecentActivities() {
        return activityRepository.findTop4ByOrderByActivityDateDescIdDesc();
    }

    @Override
    @Transactional(readOnly = true)
    public Activity findById(Long id) {
        return activityRepository.findByIdWithPhotos(id)
                .orElseThrow(() -> new ResourceNotFoundException("Activity not found with ID: " + id));
    }

    @Override
    @Transactional
    public Activity create(ActivityFormDto dto, List<MultipartFile> photos) {
        Activity activity = new Activity(
                dto.getTitle().trim(),
                dto.getType(),
                dto.getActivityDate(),
                dto.getVenue().trim(),
                dto.getCoordinator().trim(),
                dto.getResourcePerson().trim(),
                dto.getParticipantCount(),
                dto.getObjectives().trim(),
                dto.getDescription().trim(),
                dto.getOutcomes().trim()
        );

        Activity saved = activityRepository.saveAndFlush(activity);
        List<ActivityPhoto> uploadedPhotos = storageService.uploadPhotos(saved.getId(), photos);
        uploadedPhotos.forEach(saved::addPhoto);
        return activityRepository.save(saved);
    }

    @Override
    @Transactional
    public Activity update(Long id, ActivityFormDto dto, List<MultipartFile> newPhotos) {
        Activity activity = findById(id);
        activity.updateDetails(
                dto.getTitle().trim(),
                dto.getType(),
                dto.getActivityDate(),
                dto.getVenue().trim(),
                dto.getCoordinator().trim(),
                dto.getResourcePerson().trim(),
                dto.getParticipantCount(),
                dto.getObjectives().trim(),
                dto.getDescription().trim(),
                dto.getOutcomes().trim()
        );

        List<ActivityPhoto> uploadedPhotos = storageService.uploadPhotos(activity.getId(), newPhotos);
        uploadedPhotos.forEach(activity::addPhoto);
        return activityRepository.save(activity);
    }

    @Override
    @Transactional
    public void delete(Long id) {
        Activity activity = findById(id);
        List<String> storagePaths = new ArrayList<>();
        for (ActivityPhoto photo : activity.getPhotos()) {
            storagePaths.add(photo.getObjectPath());
        }
        activityRepository.delete(activity);
        for (String path : storagePaths) {
            storageService.deletePhoto(path);
        }
    }

    @Override
    @Transactional
    public void deletePhoto(Long activityId, Long photoId) {
        ActivityPhoto photo = photoRepository.findByIdAndActivityId(photoId, activityId)
                .orElseThrow(() -> new ResourceNotFoundException("Photo not found."));
        String objectPath = photo.getObjectPath();
        Activity activity = photo.getActivity();
        activity.removePhoto(photo);
        photoRepository.delete(photo);
        storageService.deletePhoto(objectPath);
    }

    @Override
    @Transactional(readOnly = true)
    public long countActivities() {
        return activityRepository.count();
    }

    @Override
    @Transactional(readOnly = true)
    public long countTotalParticipants() {
        Long sum = activityRepository.sumTotalParticipants();
        return sum == null ? 0L : sum;
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/controller/HomeController.java',
    layer: 'controller',
    language: 'java',
    summary: 'Landing controller providing summary statistics and recent activities.',
    content: `package in.edu.vtu.deptreport.controller;

import in.edu.vtu.deptreport.service.ActivityService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseBody;

import java.util.Map;

@Controller
public class HomeController {

    private final ActivityService activityService;
    private final String departmentName;
    private final String collegeName;
    private final String academicYear;

    public HomeController(
            ActivityService activityService,
            @Value("\${app.department-name}") String departmentName,
            @Value("\${app.college-name}") String collegeName,
            @Value("\${app.academic-year}") String academicYear) {
        this.activityService = activityService;
        this.departmentName = departmentName;
        this.collegeName = collegeName;
        this.academicYear = academicYear;
    }

    @GetMapping("/")
    public String home(Model model) {
        model.addAttribute("departmentName", departmentName);
        model.addAttribute("collegeName", collegeName);
        model.addAttribute("academicYear", academicYear);
        model.addAttribute("totalActivities", activityService.countActivities());
        model.addAttribute("totalParticipants", activityService.countTotalParticipants());
        model.addAttribute("recentActivities", activityService.findRecentActivities());
        return "index";
    }

    @GetMapping("/health")
    @ResponseBody
    public ResponseEntity<Map<String, String>> health() {
        return ResponseEntity.ok(Map.of("status", "ok"));
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/controller/AuthController.java',
    layer: 'controller',
    language: 'java',
    summary: 'Controller serving the custom Thymeleaf admin login screen.',
    content: `package in.edu.vtu.deptreport.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class AuthController {

    @GetMapping("/login")
    public String loginPage() {
        return "login";
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/controller/ActivityController.java',
    layer: 'controller',
    language: 'java',
    summary: 'MVC controller handling search, CRUD forms, Bean Validation, photo uploads, and printable reports.',
    content: `package in.edu.vtu.deptreport.controller;

import in.edu.vtu.deptreport.dto.ActivityFormDto;
import in.edu.vtu.deptreport.exception.StorageException;
import in.edu.vtu.deptreport.model.Activity;
import in.edu.vtu.deptreport.model.ActivityType;
import in.edu.vtu.deptreport.service.ActivityService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.util.List;

@Controller
@RequestMapping("/activities")
public class ActivityController {

    private final ActivityService activityService;
    private final String departmentName;
    private final String collegeName;
    private final String academicYear;

    public ActivityController(
            ActivityService activityService,
            @Value("\${app.department-name}") String departmentName,
            @Value("\${app.college-name}") String collegeName,
            @Value("\${app.academic-year}") String academicYear) {
        this.activityService = activityService;
        this.departmentName = departmentName;
        this.collegeName = collegeName;
        this.academicYear = academicYear;
    }

    @ModelAttribute("activityTypes")
    public ActivityType[] activityTypes() {
        return ActivityType.values();
    }

    @GetMapping
    public String list(
            @RequestParam(name = "q", required = false) String query,
            @RequestParam(name = "type", required = false) ActivityType type,
            Model model) {
        model.addAttribute("activities", activityService.search(query, type));
        model.addAttribute("query", query == null ? "" : query);
        model.addAttribute("selectedType", type);
        model.addAttribute("departmentName", departmentName);
        return "activities/list";
    }

    @GetMapping("/{id}")
    public String viewReport(@PathVariable Long id, Model model) {
        Activity activity = activityService.findById(id);
        model.addAttribute("activity", activity);
        model.addAttribute("departmentName", departmentName);
        model.addAttribute("collegeName", collegeName);
        model.addAttribute("academicYear", academicYear);
        return "activities/view";
    }

    @GetMapping("/new")
    public String showCreateForm(Model model) {
        model.addAttribute("activityForm", new ActivityFormDto());
        model.addAttribute("isEdit", false);
        model.addAttribute("activityId", null);
        model.addAttribute("existingPhotos", List.of());
        return "activities/form";
    }

    @PostMapping
    public String create(
            @Valid @ModelAttribute("activityForm") ActivityFormDto form,
            BindingResult bindingResult,
            @RequestParam(name = "photos", required = false) List<MultipartFile> photos,
            Model model,
            RedirectAttributes redirectAttributes) {
        if (bindingResult.hasErrors()) {
            model.addAttribute("isEdit", false);
            model.addAttribute("existingPhotos", List.of());
            return "activities/form";
        }
        try {
            Activity created = activityService.create(form, photos);
            redirectAttributes.addFlashAttribute(
                    "successMessage", "Activity report saved successfully.");
            return "redirect:/activities/" + created.getId();
        } catch (StorageException ex) {
            model.addAttribute("uploadError", ex.getMessage());
            model.addAttribute("isEdit", false);
            model.addAttribute("existingPhotos", List.of());
            return "activities/form";
        }
    }

    @GetMapping("/{id}/edit")
    public String showEditForm(@PathVariable Long id, Model model) {
        Activity activity = activityService.findById(id);
        model.addAttribute("activityForm", ActivityFormDto.fromEntity(activity));
        model.addAttribute("isEdit", true);
        model.addAttribute("activityId", id);
        model.addAttribute("existingPhotos", activity.getPhotos());
        return "activities/form";
    }

    @PostMapping("/{id}")
    public String update(
            @PathVariable Long id,
            @Valid @ModelAttribute("activityForm") ActivityFormDto form,
            BindingResult bindingResult,
            @RequestParam(name = "photos", required = false) List<MultipartFile> newPhotos,
            Model model,
            RedirectAttributes redirectAttributes) {
        if (bindingResult.hasErrors()) {
            Activity existing = activityService.findById(id);
            model.addAttribute("isEdit", true);
            model.addAttribute("activityId", id);
            model.addAttribute("existingPhotos", existing.getPhotos());
            return "activities/form";
        }
        try {
            Activity updated = activityService.update(id, form, newPhotos);
            redirectAttributes.addFlashAttribute(
                    "successMessage", "Activity report updated successfully.");
            return "redirect:/activities/" + updated.getId();
        } catch (StorageException ex) {
            Activity existing = activityService.findById(id);
            model.addAttribute("uploadError", ex.getMessage());
            model.addAttribute("isEdit", true);
            model.addAttribute("activityId", id);
            model.addAttribute("existingPhotos", existing.getPhotos());
            return "activities/form";
        }
    }

    @PostMapping("/{id}/delete")
    public String delete(@PathVariable Long id, RedirectAttributes redirectAttributes) {
        activityService.delete(id);
        redirectAttributes.addFlashAttribute(
                "successMessage", "Activity and its cloud photographs were deleted.");
        return "redirect:/activities";
    }

    @PostMapping("/{activityId}/photos/{photoId}/delete")
    public String deletePhoto(
            @PathVariable Long activityId,
            @PathVariable Long photoId,
            RedirectAttributes redirectAttributes) {
        activityService.deletePhoto(activityId, photoId);
        redirectAttributes.addFlashAttribute(
                "successMessage", "Photograph removed from Supabase Storage.");
        return "redirect:/activities/" + activityId + "/edit";
    }
}
`,
  },
];
