import type { ProjectFile } from '../types';

export const JAVA_REPORT_FILES: ProjectFile[] = [
  {
    path: 'src/main/java/in/edu/vtu/deptreport/model/ReportStatus.java',
    layer: 'model',
    language: 'java',
    summary: 'Enum enforcing the DRAFT -> UNDER_REVIEW -> FINAL approval lifecycle.',
    content: `package in.edu.vtu.deptreport.model;

public enum ReportStatus {
    DRAFT("Draft"),
    UNDER_REVIEW("Under Review"),
    FINAL("Final Approved");

    private final String displayName;

    ReportStatus(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/model/Report.java',
    layer: 'model',
    language: 'java',
    summary: 'JPA entity storing a generated department report, workflow status, and version counter.',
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
@Table(name = "reports")
public class Report {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "report_code", nullable = false, unique = true, length = 40)
    private String reportCode;

    @Column(name = "scope_type", nullable = false, length = 24)
    private String scopeType;

    @Column(name = "date_from")
    private LocalDate dateFrom;

    @Column(name = "date_to")
    private LocalDate dateTo;

    @Column(name = "activity_id")
    private Long activityId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ReportStatus status = ReportStatus.DRAFT;

    @Column(name = "current_version", nullable = false)
    private Integer currentVersion = 1;

    @Column(name = "report_title", nullable = false, length = 200)
    private String reportTitle;

    @Column(name = "college_name", nullable = false, length = 200)
    private String collegeName;

    @Column(name = "department_name", nullable = false, length = 200)
    private String departmentName;

    @Column(name = "academic_year", nullable = false, length = 20)
    private String academicYear;

    @Column(name = "prepared_by", nullable = false, length = 150)
    private String preparedBy;

    @Column(name = "content_json", nullable = false, columnDefinition = "TEXT")
    private String contentJson;

    @Column(name = "approved_by", length = 150)
    private String approvedBy;

    @Column(name = "approved_at")
    private OffsetDateTime approvedAt;

    @OneToMany(mappedBy = "report", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("versionNumber DESC")
    private List<ReportVersion> versions = new ArrayList<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    protected Report() {}

    public Report(
            String reportCode,
            String scopeType,
            LocalDate dateFrom,
            LocalDate dateTo,
            Long activityId,
            String reportTitle,
            String collegeName,
            String departmentName,
            String academicYear,
            String preparedBy,
            String contentJson) {
        this.reportCode = reportCode;
        this.scopeType = scopeType;
        this.dateFrom = dateFrom;
        this.dateTo = dateTo;
        this.activityId = activityId;
        this.reportTitle = reportTitle;
        this.collegeName = collegeName;
        this.departmentName = departmentName;
        this.academicYear = academicYear;
        this.preparedBy = preparedBy;
        this.contentJson = contentJson;
        this.status = ReportStatus.DRAFT;
        this.currentVersion = 1;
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

    public void addVersion(ReportVersion version) {
        versions.add(version);
        version.attachTo(this);
    }

    public void recordEdit(String newTitle, String newContentJson, String savedBy, String changeNote) {
        boolean wasFinal = this.status == ReportStatus.FINAL;
        this.reportTitle = newTitle;
        this.contentJson = newContentJson;
        this.currentVersion += 1;
        if (wasFinal) {
            this.status = ReportStatus.DRAFT;
            this.approvedBy = null;
            this.approvedAt = null;
        }
        String note = wasFinal ? changeNote + " (Reset to DRAFT after post-approval edit)" : changeNote;
        addVersion(new ReportVersion(this.currentVersion, this.status, savedBy, note, newContentJson));
    }

    public void submitForReview(String submittedBy) {
        if (this.status != ReportStatus.DRAFT) {
            throw new IllegalStateException("Only DRAFT reports can be submitted for review.");
        }
        this.status = ReportStatus.UNDER_REVIEW;
        this.currentVersion += 1;
        addVersion(new ReportVersion(
                this.currentVersion,
                ReportStatus.UNDER_REVIEW,
                submittedBy,
                "Submitted draft for departmental review.",
                this.contentJson));
    }

    public void approveFinal(String approverName) {
        if (this.status != ReportStatus.UNDER_REVIEW) {
            throw new IllegalStateException("Submit the report for review before final approval.");
        }
        this.status = ReportStatus.FINAL;
        this.approvedBy = approverName;
        this.approvedAt = OffsetDateTime.now();
        this.currentVersion += 1;
        addVersion(new ReportVersion(
                this.currentVersion,
                ReportStatus.FINAL,
                approverName,
                "Approved as FINAL by " + approverName + ".",
                this.contentJson));
    }

    public void restoreFrom(ReportVersion snapshot, String restoredBy) {
        this.contentJson = snapshot.getContentJson();
        this.status = ReportStatus.DRAFT;
        this.approvedBy = null;
        this.approvedAt = null;
        this.currentVersion += 1;
        addVersion(new ReportVersion(
                this.currentVersion,
                ReportStatus.DRAFT,
                restoredBy,
                "Restored content from version v" + snapshot.getVersionNumber() + " as new DRAFT.",
                snapshot.getContentJson()));
    }

    public boolean isFinalApproved() {
        return this.status == ReportStatus.FINAL;
    }

    public Long getId() { return id; }
    public String getReportCode() { return reportCode; }
    public String getScopeType() { return scopeType; }
    public LocalDate getDateFrom() { return dateFrom; }
    public LocalDate getDateTo() { return dateTo; }
    public Long getActivityId() { return activityId; }
    public ReportStatus getStatus() { return status; }
    public Integer getCurrentVersion() { return currentVersion; }
    public String getReportTitle() { return reportTitle; }
    public String getCollegeName() { return collegeName; }
    public String getDepartmentName() { return departmentName; }
    public String getAcademicYear() { return academicYear; }
    public String getPreparedBy() { return preparedBy; }
    public String getContentJson() { return contentJson; }
    public String getApprovedBy() { return approvedBy; }
    public OffsetDateTime getApprovedAt() { return approvedAt; }
    public List<ReportVersion> getVersions() { return Collections.unmodifiableList(versions); }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/model/ReportVersion.java',
    layer: 'model',
    language: 'java',
    summary: 'Immutable snapshot record for tracking every report revision and approval.',
    content: `package in.edu.vtu.deptreport.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
@Table(name = "report_versions")
public class ReportVersion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "report_id", nullable = false)
    private Report report;

    @Column(name = "version_number", nullable = false)
    private Integer versionNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "status_at_save", nullable = false, length = 20)
    private ReportStatus statusAtSave;

    @Column(name = "saved_by", nullable = false, length = 150)
    private String savedBy;

    @Column(name = "change_note", nullable = false, length = 300)
    private String changeNote;

    @Column(name = "content_json", nullable = false, columnDefinition = "TEXT")
    private String contentJson;

    @Column(name = "saved_at", nullable = false, updatable = false)
    private OffsetDateTime savedAt;

    protected ReportVersion() {}

    public ReportVersion(
            Integer versionNumber,
            ReportStatus statusAtSave,
            String savedBy,
            String changeNote,
            String contentJson) {
        this.versionNumber = versionNumber;
        this.statusAtSave = statusAtSave;
        this.savedBy = savedBy;
        this.changeNote = changeNote;
        this.contentJson = contentJson;
    }

    @PrePersist
    protected void onCreate() {
        this.savedAt = OffsetDateTime.now();
    }

    void attachTo(Report report) {
        this.report = report;
    }

    public Long getId() { return id; }
    public Integer getVersionNumber() { return versionNumber; }
    public ReportStatus getStatusAtSave() { return statusAtSave; }
    public String getSavedBy() { return savedBy; }
    public String getChangeNote() { return changeNote; }
    public String getContentJson() { return contentJson; }
    public OffsetDateTime getSavedAt() { return savedAt; }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/dto/ReportContentDto.java',
    layer: 'dto',
    language: 'java',
    summary: 'Structured DTO holding every editable section of a VTU department report.',
    content: `package in.edu.vtu.deptreport.dto;

import java.util.ArrayList;
import java.util.List;

public class ReportContentDto {

    private String reportTitle;
    private String reportSubtitle;
    private String universityName;
    private String collegeName;
    private String collegeShortName;
    private String principalName;
    private String departmentName;
    private String academicYear;
    private String preparedBy;
    private String usn;
    private String certificateText;
    private String acknowledgementText;
    private String abstractText;
    private String overallOutcomes;
    private String conclusion;
    private String referencesText;
    private String coordinatorSignatoryName;
    private String coordinatorSignatoryTitle;
    private String hodSignatoryName;
    private String hodSignatoryTitle;
    private List<ReportActivitySectionDto> activities = new ArrayList<>();

    public String getReportTitle() { return reportTitle; }
    public void setReportTitle(String reportTitle) { this.reportTitle = reportTitle; }
    public String getReportSubtitle() { return reportSubtitle; }
    public void setReportSubtitle(String reportSubtitle) { this.reportSubtitle = reportSubtitle; }
    public String getUniversityName() { return universityName; }
    public void setUniversityName(String universityName) { this.universityName = universityName; }
    public String getCollegeName() { return collegeName; }
    public void setCollegeName(String collegeName) { this.collegeName = collegeName; }
    public String getCollegeShortName() { return collegeShortName; }
    public void setCollegeShortName(String collegeShortName) { this.collegeShortName = collegeShortName; }
    public String getPrincipalName() { return principalName; }
    public void setPrincipalName(String principalName) { this.principalName = principalName; }
    public String getDepartmentName() { return departmentName; }
    public void setDepartmentName(String departmentName) { this.departmentName = departmentName; }
    public String getAcademicYear() { return academicYear; }
    public void setAcademicYear(String academicYear) { this.academicYear = academicYear; }
    public String getPreparedBy() { return preparedBy; }
    public void setPreparedBy(String preparedBy) { this.preparedBy = preparedBy; }
    public String getUsn() { return usn; }
    public void setUsn(String usn) { this.usn = usn; }
    public String getCertificateText() { return certificateText; }
    public void setCertificateText(String certificateText) { this.certificateText = certificateText; }
    public String getAcknowledgementText() { return acknowledgementText; }
    public void setAcknowledgementText(String acknowledgementText) { this.acknowledgementText = acknowledgementText; }
    public String getAbstractText() { return abstractText; }
    public void setAbstractText(String abstractText) { this.abstractText = abstractText; }
    public String getOverallOutcomes() { return overallOutcomes; }
    public void setOverallOutcomes(String overallOutcomes) { this.overallOutcomes = overallOutcomes; }
    public String getConclusion() { return conclusion; }
    public void setConclusion(String conclusion) { this.conclusion = conclusion; }
    public String getReferencesText() { return referencesText; }
    public void setReferencesText(String referencesText) { this.referencesText = referencesText; }
    public String getCoordinatorSignatoryName() { return coordinatorSignatoryName; }
    public void setCoordinatorSignatoryName(String v) { this.coordinatorSignatoryName = v; }
    public String getCoordinatorSignatoryTitle() { return coordinatorSignatoryTitle; }
    public void setCoordinatorSignatoryTitle(String v) { this.coordinatorSignatoryTitle = v; }
    public String getHodSignatoryName() { return hodSignatoryName; }
    public void setHodSignatoryName(String v) { this.hodSignatoryName = v; }
    public String getHodSignatoryTitle() { return hodSignatoryTitle; }
    public void setHodSignatoryTitle(String v) { this.hodSignatoryTitle = v; }
    public List<ReportActivitySectionDto> getActivities() { return activities; }
    public void setActivities(List<ReportActivitySectionDto> activities) { this.activities = activities; }

    public static class ReportActivitySectionDto {
        private Long activityId;
        private String accessionNo;
        private String title;
        private String type;
        private String date;
        private String venue;
        private String coordinator;
        private String resourcePerson;
        private Integer participantCount;
        private String objectives;
        private String description;
        private String outcomes;
        private List<ReportPhotoCaptionDto> photos = new ArrayList<>();

        public Long getActivityId() { return activityId; }
        public void setActivityId(Long activityId) { this.activityId = activityId; }
        public String getAccessionNo() { return accessionNo; }
        public void setAccessionNo(String accessionNo) { this.accessionNo = accessionNo; }
        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }
        public String getType() { return type; }
        public void setType(String type) { this.type = type; }
        public String getDate() { return date; }
        public void setDate(String date) { this.date = date; }
        public String getVenue() { return venue; }
        public void setVenue(String venue) { this.venue = venue; }
        public String getCoordinator() { return coordinator; }
        public void setCoordinator(String coordinator) { this.coordinator = coordinator; }
        public String getResourcePerson() { return resourcePerson; }
        public void setResourcePerson(String resourcePerson) { this.resourcePerson = resourcePerson; }
        public Integer getParticipantCount() { return participantCount; }
        public void setParticipantCount(Integer participantCount) { this.participantCount = participantCount; }
        public String getObjectives() { return objectives; }
        public void setObjectives(String objectives) { this.objectives = objectives; }
        public String getDescription() { return description; }
        public void setDescription(String description) { this.description = description; }
        public String getOutcomes() { return outcomes; }
        public void setOutcomes(String outcomes) { this.outcomes = outcomes; }
        public List<ReportPhotoCaptionDto> getPhotos() { return photos; }
        public void setPhotos(List<ReportPhotoCaptionDto> photos) { this.photos = photos; }
    }

    public static class ReportPhotoCaptionDto {
        private Long photoId;
        private String fileName;
        private String publicUrl;
        private String caption;

        public Long getPhotoId() { return photoId; }
        public void setPhotoId(Long photoId) { this.photoId = photoId; }
        public String getFileName() { return fileName; }
        public void setFileName(String fileName) { this.fileName = fileName; }
        public String getPublicUrl() { return publicUrl; }
        public void setPublicUrl(String publicUrl) { this.publicUrl = publicUrl; }
        public String getCaption() { return caption; }
        public void setCaption(String caption) { this.caption = caption; }
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/dto/ReportGenerateDto.java',
    layer: 'dto',
    language: 'java',
    summary: 'Validated form DTO for generating a draft report by date range or activity.',
    content: `package in.edu.vtu.deptreport.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;

public class ReportGenerateDto {

    private String scopeType = "DATE_RANGE";

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate dateFrom;

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate dateTo;

    private Long activityId;

    @NotBlank(message = "Report title is required.")
    @Size(min = 3, max = 200, message = "Report title must be 3 to 200 characters.")
    private String reportTitle;

    private String reportSubtitle;

    // College, University, and Principal are fixed server-side
    private String collegeName;

    @NotBlank(message = "Department name is required.")
    private String departmentName;

    @NotBlank(message = "Academic year is required.")
    private String academicYear;

    @NotBlank(message = "Prepared by name is required.")
    private String preparedBy;

    private String coordinatorSignatoryName;
    private String hodSignatoryName;

    public String getScopeType() { return scopeType; }
    public void setScopeType(String scopeType) { this.scopeType = scopeType; }
    public LocalDate getDateFrom() { return dateFrom; }
    public void setDateFrom(LocalDate dateFrom) { this.dateFrom = dateFrom; }
    public LocalDate getDateTo() { return dateTo; }
    public void setDateTo(LocalDate dateTo) { this.dateTo = dateTo; }
    public Long getActivityId() { return activityId; }
    public void setActivityId(Long activityId) { this.activityId = activityId; }
    public String getReportTitle() { return reportTitle; }
    public void setReportTitle(String reportTitle) { this.reportTitle = reportTitle; }
    public String getReportSubtitle() { return reportSubtitle; }
    public void setReportSubtitle(String reportSubtitle) { this.reportSubtitle = reportSubtitle; }
    public String getCollegeName() { return collegeName; }
    public void setCollegeName(String collegeName) { this.collegeName = collegeName; }
    public String getDepartmentName() { return departmentName; }
    public void setDepartmentName(String departmentName) { this.departmentName = departmentName; }
    public String getAcademicYear() { return academicYear; }
    public void setAcademicYear(String academicYear) { this.academicYear = academicYear; }
    public String getPreparedBy() { return preparedBy; }
    public void setPreparedBy(String preparedBy) { this.preparedBy = preparedBy; }
    public String getCoordinatorSignatoryName() { return coordinatorSignatoryName; }
    public void setCoordinatorSignatoryName(String v) { this.coordinatorSignatoryName = v; }
    public String getHodSignatoryName() { return hodSignatoryName; }
    public void setHodSignatoryName(String v) { this.hodSignatoryName = v; }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/repository/ReportRepository.java',
    layer: 'repository',
    language: 'java',
    summary: 'JPA repository fetching reports with version history.',
    content: `package in.edu.vtu.deptreport.repository;

import in.edu.vtu.deptreport.model.Report;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ReportRepository extends JpaRepository<Report, Long> {

    List<Report> findAllByOrderByUpdatedAtDesc();

    @Query("""
            SELECT DISTINCT r FROM Report r
            LEFT JOIN FETCH r.versions
            WHERE r.id = :id
            """)
    Optional<Report> findByIdWithVersions(@Param("id") Long id);
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/repository/ReportVersionRepository.java',
    layer: 'repository',
    language: 'java',
    summary: 'JPA repository for reading specific historical report snapshots.',
    content: `package in.edu.vtu.deptreport.repository;

import in.edu.vtu.deptreport.model.ReportVersion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ReportVersionRepository extends JpaRepository<ReportVersion, Long> {

    Optional<ReportVersion> findByReportIdAndVersionNumber(Long reportId, Integer versionNumber);
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/service/GeminiDraftService.java',
    layer: 'service',
    language: 'java',
    summary: 'Service interface for strictly fact-grounded Gemini drafting.',
    content: `package in.edu.vtu.deptreport.service;

public interface GeminiDraftService {

    String draftFormalText(String sectionName, String shortNotes, String verifiedFactsContext);
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/service/impl/GeminiDraftServiceImpl.java',
    layer: 'service',
    language: 'java',
    summary: 'Java 17 HttpClient calling Gemini Interactions API using GEMINI_API_KEY env var.',
    content: `package in.edu.vtu.deptreport.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.edu.vtu.deptreport.service.GeminiDraftService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;

@Service
public class GeminiDraftServiceImpl implements GeminiDraftService {

    private static final String ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
    private static final String MODEL = "gemini-helium";

    private static final String SYSTEM_INSTRUCTION =
            "You are a careful academic report editor for a VTU engineering department. "
                    + "Rewrite the provided short notes into formal institutional prose. "
                    + "STRICT FACTUALITY RULE: Use ONLY facts, names, dates, venues, participant counts, "
                    + "and outcomes explicitly provided in the notes or verified facts. "
                    + "Never invent numbers, percentages, awards, quotes, or details. "
                    + "Return plain prose text only.";

    private final String apiKey;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    public GeminiDraftServiceImpl(
            @Value("\${gemini.api-key:}") String apiKey,
            ObjectMapper objectMapper) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();
    }

    @Override
    public String draftFormalText(String sectionName, String shortNotes, String verifiedFactsContext) {
        if (apiKey.isEmpty()) {
            throw new IllegalStateException("GEMINI_API_KEY environment variable is not configured.");
        }
        if (shortNotes == null || shortNotes.trim().length() < 5) {
            throw new IllegalArgumentException("Please enter short notes before clicking Draft with AI.");
        }

        String prompt = "Section: " + sectionName
                + "\\n\\nVerified Reference Facts:\\n" + (verifiedFactsContext == null ? "" : verifiedFactsContext)
                + "\\n\\nShort Notes to Rewrite:\\n" + shortNotes.trim();

        Map<String, Object> body = Map.of(
                "model", MODEL,
                "store", false,
                "system_instruction", SYSTEM_INSTRUCTION,
                "input", prompt
        );

        try {
            String json = objectMapper.writeValueAsString(body);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(ENDPOINT))
                    .timeout(Duration.ofSeconds(45))
                    .header("Content-Type", "application/json")
                    .header("x-goog-api-key", apiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();

            HttpResponse<String> response =
                    httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IllegalStateException(
                        "Gemini API returned HTTP " + response.statusCode() + ".");
            }

            JsonNode root = objectMapper.readTree(response.body());
            String text = root.path("output_text").asText("").trim();
            if (text.isEmpty()) {
                throw new IllegalStateException("Gemini API returned empty text.");
            }
            return text;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("AI drafting request was interrupted.", ex);
        } catch (IOException ex) {
            throw new IllegalStateException("Unable to reach Gemini API.", ex);
        }
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/service/ReportExportService.java',
    layer: 'service',
    language: 'java',
    summary: 'Service interface for exporting approved FINAL reports to OpenPDF and Apache POI Word.',
    content: `package in.edu.vtu.deptreport.service;

import in.edu.vtu.deptreport.dto.ReportContentDto;
import in.edu.vtu.deptreport.model.Report;

public interface ReportExportService {

    byte[] exportPdf(Report report, ReportContentDto content);

    byte[] exportWord(Report report, ReportContentDto content);
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/service/impl/ReportExportServiceImpl.java',
    layer: 'service',
    language: 'java',
    summary: 'OpenPDF & Apache POI implementation for Department Activity Reports in the bordered serif VTU/BLDEACET format.',
    content: `package in.edu.vtu.deptreport.service.impl;

import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.Image;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.ColumnText;
import com.lowagie.text.pdf.PdfContentByte;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfPageEventHelper;
import com.lowagie.text.pdf.PdfWriter;
import in.edu.vtu.deptreport.config.SupabaseProperties;
import in.edu.vtu.deptreport.dto.ReportContentDto;
import in.edu.vtu.deptreport.dto.ReportContentDto.ReportActivitySectionDto;
import in.edu.vtu.deptreport.dto.ReportContentDto.ReportPhotoCaptionDto;
import in.edu.vtu.deptreport.model.Report;
import in.edu.vtu.deptreport.service.ReportExportService;
import org.apache.poi.util.Units;
import org.apache.poi.xwpf.usermodel.ParagraphAlignment;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.apache.poi.xwpf.usermodel.XWPFTableRow;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTBorder;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTPageBorders;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTSectPr;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.STBorder;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.STPageBorderOffset;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;

@Service
public class ReportExportServiceImpl implements ReportExportService {

    private static final Color RED_ACCENT = new Color(165, 28, 48);
    private static final Color EMERALD_ACCENT = new Color(22, 101, 52);
    private static final Color BORDER_INK = new Color(90, 90, 90);
    private static final Color INK = new Color(17, 24, 39);
    private static final Color HEADER_FILL = new Color(243, 244, 246);

    private final SupabaseProperties supabaseProperties;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public ReportExportServiceImpl(SupabaseProperties supabaseProperties) {
        this.supabaseProperties = supabaseProperties;
    }

    @Override
    public byte[] exportPdf(Report report, ReportContentDto content) {
        if (!report.isFinalApproved()) {
            throw new IllegalStateException("Final PDF export is blocked until status is FINAL.");
        }

        List<ReportActivitySectionDto> activities = content.getActivities() == null
                ? List.of() : content.getActivities();
        boolean hasRefs = content.getReferencesText() != null && !content.getReferencesText().isBlank();
        int totalParticipants = activities.stream()
                .mapToInt(a -> a.getParticipantCount() == null ? 0 : a.getParticipantCount())
                .sum();
        String periodText = "DATE_RANGE".equalsIgnoreCase(report.getScopeType())
                ? report.getDateFrom() + " to " + report.getDateTo()
                : (activities.isEmpty() ? safe(report.getDateFrom() == null ? "" : report.getDateFrom().toString())
                        : safe(activities.get(0).getDate()));

        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 58, 58, 58, 62);
            PdfWriter writer = PdfWriter.getInstance(doc, out);
            writer.setPageEvent(new BorderedPageNumberEvent());
            doc.open();

            Font times10 = FontFactory.getFont(FontFactory.TIMES_ROMAN, 10, INK);
            Font times10Bold = FontFactory.getFont(FontFactory.TIMES_BOLD, 10, INK);
            Font times11 = FontFactory.getFont(FontFactory.TIMES_ROMAN, 11, INK);
            Font times11Bold = FontFactory.getFont(FontFactory.TIMES_BOLD, 11, INK);
            Font times12 = FontFactory.getFont(FontFactory.TIMES_ROMAN, 12, INK);
            Font times12Bold = FontFactory.getFont(FontFactory.TIMES_BOLD, 12, INK);
            Font times14Bold = FontFactory.getFont(FontFactory.TIMES_BOLD, 14, INK);
            Font times16Bold = FontFactory.getFont(FontFactory.TIMES_BOLD, 16, INK);
            Font times10Italic = FontFactory.getFont(FontFactory.TIMES_ITALIC, 10, INK);
            Font redCollege = FontFactory.getFont(FontFactory.TIMES_BOLD, 13.5f, RED_ACCENT);
            Font redDept = FontFactory.getFont(FontFactory.TIMES_BOLD, 12, RED_ACCENT);
            Font emeraldHead = FontFactory.getFont(FontFactory.TIMES_BOLD, 14, EMERALD_ACCENT);
            Font subBlue = FontFactory.getFont(FontFactory.TIMES_BOLD, 10.5f, new Color(30, 58, 138));

            // 1. Cover Page
            Paragraph uni = new Paragraph(safe(content.getUniversityName()), times12);
            uni.setAlignment(Element.ALIGN_CENTER);
            uni.setSpacingBefore(18);
            uni.setSpacingAfter(28);
            doc.add(uni);

            Paragraph label = new Paragraph("DEPARTMENT ACTIVITY REPORT", times12Bold);
            label.setAlignment(Element.ALIGN_CENTER);
            label.setSpacingAfter(6);
            doc.add(label);

            if (content.getReportSubtitle() != null && !content.getReportSubtitle().isBlank()) {
                Paragraph sub = new Paragraph(content.getReportSubtitle(), times11);
                sub.setAlignment(Element.ALIGN_CENTER);
                sub.setSpacingAfter(14);
                doc.add(sub);
            }

            Paragraph title = new Paragraph(safe(content.getReportTitle()), times16Bold);
            title.setAlignment(Element.ALIGN_CENTER);
            title.setSpacingBefore(12);
            title.setSpacingAfter(12);
            doc.add(title);

            Paragraph periodP = new Paragraph("Reporting Period: " + periodText, times11);
            periodP.setAlignment(Element.ALIGN_CENTER);
            periodP.setSpacingAfter(4);
            doc.add(periodP);

            Paragraph codeP = new Paragraph("Reference Code: " + safe(report.getReportCode()), times10Italic);
            codeP.setAlignment(Element.ALIGN_CENTER);
            codeP.setSpacingAfter(34);
            doc.add(codeP);

            PdfPTable meta = new PdfPTable(new float[]{2.4f, 3.6f});
            meta.setWidthPercentage(76);
            addCoverMetaRow(meta, "PREPARED BY", ": " + safe(content.getPreparedBy()).toUpperCase(), times11);
            addCoverMetaRow(meta, "COORDINATOR", ": " + safe(content.getCoordinatorSignatoryName()), times11);
            addCoverMetaRow(meta, "TOTAL ACTIVITIES", ": " + activities.size() + " (" + totalParticipants + " Participants)", times11);
            doc.add(meta);

            Paragraph coverDept = new Paragraph(safe(content.getDepartmentName()).toUpperCase(), times12Bold);
            coverDept.setAlignment(Element.ALIGN_CENTER);
            coverDept.setSpacingBefore(95);
            doc.add(coverDept);

            Paragraph coverCollege = new Paragraph(safe(content.getCollegeName()), times11);
            coverCollege.setAlignment(Element.ALIGN_CENTER);
            coverCollege.setSpacingBefore(4);
            doc.add(coverCollege);

            Paragraph coverYear = new Paragraph("Academic Year: " + safe(content.getAcademicYear()), times11);
            coverYear.setAlignment(Element.ALIGN_CENTER);
            coverYear.setSpacingBefore(6);
            doc.add(coverYear);

            // 2. Certificate Page
            doc.newPage();
            Paragraph cCollege = new Paragraph(safe(content.getCollegeShortName()), redCollege);
            cCollege.setAlignment(Element.ALIGN_CENTER);
            cCollege.setSpacingBefore(18);
            cCollege.setSpacingAfter(56);
            doc.add(cCollege);

            Paragraph cDept = new Paragraph(safe(content.getDepartmentName()).toUpperCase(), redDept);
            cDept.setAlignment(Element.ALIGN_CENTER);
            cDept.setSpacingAfter(56);
            doc.add(cDept);

            Paragraph cHead = new Paragraph("CERTIFICATE", emeraldHead);
            cHead.setAlignment(Element.ALIGN_CENTER);
            cHead.setSpacingAfter(40);
            doc.add(cHead);

            Paragraph cBody = new Paragraph(safe(content.getCertificateText()), times12);
            cBody.setAlignment(Element.ALIGN_JUSTIFIED);
            cBody.setLeading(22);
            cBody.setSpacingAfter(120);
            doc.add(cBody);

            PdfPTable sig = new PdfPTable(2);
            sig.setWidthPercentage(100);
            sig.addCell(signatureCell(
                    safeOr(content.getCoordinatorSignatoryTitle(), "Faculty Coordinator") + ": ____________",
                    content.getCoordinatorSignatoryName(), times11));
            sig.addCell(signatureCell(
                    safeOr(content.getHodSignatoryTitle(), "Head of Department") + ": ____________",
                    content.getHodSignatoryName(), times11));
            doc.add(sig);

            // 3. Acknowledgement Page
            doc.newPage();
            Paragraph ackHead = new Paragraph("ACKNOWLEDGEMENT", emeraldHead);
            ackHead.setAlignment(Element.ALIGN_CENTER);
            ackHead.setSpacingBefore(12);
            ackHead.setSpacingAfter(34);
            doc.add(ackHead);

            for (String para : safe(content.getAcknowledgementText()).split("\\n\\n+")) {
                if (!para.isBlank()) {
                    Paragraph p = new Paragraph(para.trim(), times11);
                    p.setAlignment(Element.ALIGN_JUSTIFIED);
                    p.setLeading(19);
                    p.setSpacingAfter(14);
                    doc.add(p);
                }
            }

            Paragraph ackSign = new Paragraph(
                    safe(content.getPreparedBy()) + "\\n" + safe(content.getDepartmentName()),
                    times11);
            ackSign.setAlignment(Element.ALIGN_RIGHT);
            ackSign.setSpacingBefore(56);
            doc.add(ackSign);

            // 4. Index (Table of Contents)
            doc.newPage();
            Paragraph idxTitle = new Paragraph(safe(content.getReportTitle()).toUpperCase(), times14Bold);
            idxTitle.setAlignment(Element.ALIGN_CENTER);
            idxTitle.setSpacingAfter(6);
            doc.add(idxTitle);

            if (content.getReportSubtitle() != null && !content.getReportSubtitle().isBlank()) {
                Paragraph idxSub = new Paragraph(content.getReportSubtitle(), subBlue);
                idxSub.setAlignment(Element.ALIGN_CENTER);
                idxSub.setSpacingAfter(18);
                doc.add(idxSub);
            }

            Paragraph idxHeading = new Paragraph("INDEX (TABLE OF CONTENTS)", times12Bold);
            idxHeading.setSpacingAfter(12);
            doc.add(idxHeading);

            PdfPTable toc = new PdfPTable(new float[]{1.1f, 4.7f, 1.4f});
            toc.setWidthPercentage(100);
            addTocHeader(toc, "Sl. No.", times11Bold);
            addTocHeader(toc, "Contents", times11Bold);
            addTocHeader(toc, "Page No.", times11Bold);
            addTocRow(toc, "1", "Abstract", "5", times11);
            addTocRow(toc, "2", "Summary of Activities", "5", times11);
            int curPage = 6;
            for (int i = 0; i < activities.size(); i++) {
                addTocRow(toc, "3." + (i + 1), safe(activities.get(i).getTitle()), String.valueOf(curPage++), times11);
            }
            addTocRow(toc, "4", "Consolidated Outcomes", String.valueOf(curPage), times11);
            addTocRow(toc, "5", "Conclusion", String.valueOf(curPage), times11);
            if (hasRefs) {
                addTocRow(toc, "6", "References", String.valueOf(curPage), times11);
            }
            doc.add(toc);

            // 5. Abstract & Summary of Activities
            doc.newPage();
            doc.add(new Paragraph("1. Abstract", times12Bold));
            Paragraph abs = new Paragraph(safe(content.getAbstractText()), times11);
            abs.setAlignment(Element.ALIGN_JUSTIFIED);
            abs.setLeading(18);
            abs.setSpacingBefore(6);
            abs.setSpacingAfter(20);
            doc.add(abs);

            doc.add(new Paragraph("2. Summary of Activities", times12Bold));
            PdfPTable sumTbl = new PdfPTable(new float[]{0.8f, 3.2f, 1.4f, 1.3f, 1.1f});
            sumTbl.setWidthPercentage(100);
            sumTbl.setSpacingBefore(8);
            addTocHeader(sumTbl, "Sl.", times10Bold);
            addTocHeader(sumTbl, "Activity Title", times10Bold);
            addTocHeader(sumTbl, "Type", times10Bold);
            addTocHeader(sumTbl, "Date", times10Bold);
            addTocHeader(sumTbl, "Participants", times10Bold);
            for (int i = 0; i < activities.size(); i++) {
                ReportActivitySectionDto a = activities.get(i);
                addSummaryRow(sumTbl,
                        String.valueOf(i + 1),
                        safe(a.getTitle()),
                        safe(a.getType()),
                        safe(a.getDate()),
                        String.valueOf(a.getParticipantCount() == null ? 0 : a.getParticipantCount()),
                        times10);
            }
            addSummaryRow(sumTbl, "", "Total (" + activities.size() + " activities)", "", "", String.valueOf(totalParticipants), times10Bold);
            doc.add(sumTbl);

            // 6. Activity-Wise Details
            for (int i = 0; i < activities.size(); i++) {
                ReportActivitySectionDto activity = activities.get(i);
                doc.newPage();
                doc.add(new Paragraph("3." + (i + 1) + " " + safe(activity.getTitle()), times12Bold));

                PdfPTable detailTbl = new PdfPTable(new float[]{2.1f, 4.4f});
                detailTbl.setWidthPercentage(100);
                detailTbl.setSpacingBefore(10);
                detailTbl.setSpacingAfter(12);
                addDetailRow(detailTbl, "Activity Type", safe(activity.getType()), times10Bold, times10);
                addDetailRow(detailTbl, "Date", safe(activity.getDate()), times10Bold, times10);
                addDetailRow(detailTbl, "Venue", safe(activity.getVenue()), times10Bold, times10);
                addDetailRow(detailTbl, "Faculty Coordinator", safe(activity.getCoordinator()), times10Bold, times10);
                addDetailRow(detailTbl, "Resource Person", safe(activity.getResourcePerson()), times10Bold, times10);
                addDetailRow(detailTbl, "Participants", String.valueOf(activity.getParticipantCount() == null ? 0 : activity.getParticipantCount()), times10Bold, times10);
                doc.add(detailTbl);

                doc.add(new Paragraph("Objectives", times11Bold));
                Paragraph obj = new Paragraph(safe(activity.getObjectives()), times11);
                obj.setAlignment(Element.ALIGN_JUSTIFIED);
                obj.setLeading(17);
                obj.setSpacingAfter(10);
                doc.add(obj);

                doc.add(new Paragraph("Description", times11Bold));
                Paragraph desc = new Paragraph(safe(activity.getDescription()), times11);
                desc.setAlignment(Element.ALIGN_JUSTIFIED);
                desc.setLeading(17);
                desc.setSpacingAfter(10);
                doc.add(desc);

                doc.add(new Paragraph("Outcomes", times11Bold));
                Paragraph actOut = new Paragraph(safe(activity.getOutcomes()), times11);
                actOut.setAlignment(Element.ALIGN_JUSTIFIED);
                actOut.setLeading(17);
                actOut.setSpacingAfter(10);
                doc.add(actOut);

                if (activity.getPhotos() != null && !activity.getPhotos().isEmpty()) {
                    for (int pIdx = 0; pIdx < activity.getPhotos().size(); pIdx++) {
                        ReportPhotoCaptionDto ph = activity.getPhotos().get(pIdx);
                        byte[] imgBytes = fetchPhotoBytesSafely(ph.getPublicUrl());
                        if (imgBytes != null) {
                            Image img = Image.getInstance(imgBytes);
                            img.scaleToFit(360, 200);
                            img.setAlignment(Element.ALIGN_CENTER);
                            img.setSpacingBefore(10);
                            doc.add(img);
                        }
                        Paragraph cap = new Paragraph(
                                "Figure 3." + (i + 1) + "." + (pIdx + 1) + ": " + safe(ph.getCaption()), times10Italic);
                        cap.setAlignment(Element.ALIGN_CENTER);
                        cap.setSpacingAfter(10);
                        doc.add(cap);
                    }
                }
            }

            // 7. Consolidated Outcomes, Conclusion, References & Signatures
            doc.newPage();
            doc.add(new Paragraph("4. Consolidated Outcomes", times12Bold));
            Paragraph outP = new Paragraph(safe(content.getOverallOutcomes()), times11);
            outP.setAlignment(Element.ALIGN_JUSTIFIED);
            outP.setLeading(18);
            outP.setSpacingBefore(6);
            outP.setSpacingAfter(18);
            doc.add(outP);

            doc.add(new Paragraph("5. Conclusion", times12Bold));
            Paragraph concl = new Paragraph(safe(content.getConclusion()), times11);
            concl.setAlignment(Element.ALIGN_JUSTIFIED);
            concl.setLeading(18);
            concl.setSpacingBefore(6);
            concl.setSpacingAfter(18);
            doc.add(concl);

            if (hasRefs) {
                doc.add(new Paragraph("6. References", times12Bold));
                Paragraph refs = new Paragraph(safe(content.getReferencesText()), times11);
                refs.setLeading(18);
                refs.setSpacingBefore(6);
                refs.setSpacingAfter(28);
                doc.add(refs);
            }

            PdfPTable finalSig = new PdfPTable(2);
            finalSig.setWidthPercentage(100);
            finalSig.setSpacingBefore(48);
            finalSig.addCell(signatureCell(
                    safeOr(content.getCoordinatorSignatoryTitle(), "Faculty Coordinator") + ": ____________",
                    content.getCoordinatorSignatoryName(), times11));
            finalSig.addCell(signatureCell(
                    safeOr(content.getHodSignatoryTitle(), "Head of Department") + ": ____________",
                    content.getHodSignatoryName(), times11));
            doc.add(finalSig);

            doc.close();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("PDF generation failed: " + ex.getMessage(), ex);
        }
    }

    @Override
    public byte[] exportWord(Report report, ReportContentDto content) {
        if (!report.isFinalApproved()) {
            throw new IllegalStateException("Final Word export is blocked until status is FINAL.");
        }

        List<ReportActivitySectionDto> activities = content.getActivities() == null
                ? List.of() : content.getActivities();
        boolean hasRefs = content.getReferencesText() != null && !content.getReferencesText().isBlank();
        int totalParticipants = activities.stream()
                .mapToInt(a -> a.getParticipantCount() == null ? 0 : a.getParticipantCount())
                .sum();
        String periodText = "DATE_RANGE".equalsIgnoreCase(report.getScopeType())
                ? report.getDateFrom() + " to " + report.getDateTo()
                : (activities.isEmpty() ? safe(report.getDateFrom() == null ? "" : report.getDateFrom().toString())
                        : safe(activities.get(0).getDate()));

        try (XWPFDocument doc = new XWPFDocument();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            CTSectPr sectPr = doc.getDocument().getBody().addNewSectPr();
            CTPageBorders borders = sectPr.addNewPgBorders();
            borders.setOffsetFrom(STPageBorderOffset.PAGE);
            applyBorder(borders.addNewTop());
            applyBorder(borders.addNewBottom());
            applyBorder(borders.addNewLeft());
            applyBorder(borders.addNewRight());

            // 1. Cover Page
            addSerifParagraph(doc, safe(content.getUniversityName()), 12, false, ParagraphAlignment.CENTER, "111827", 240);
            addSerifParagraph(doc, "DEPARTMENT ACTIVITY REPORT", 12, true, ParagraphAlignment.CENTER, "111827", 120);
            if (content.getReportSubtitle() != null && !content.getReportSubtitle().isBlank()) {
                addSerifParagraph(doc, content.getReportSubtitle(), 11, false, ParagraphAlignment.CENTER, "111827", 160);
            }
            addSerifParagraph(doc, safe(content.getReportTitle()), 16, true, ParagraphAlignment.CENTER, "111827", 200);
            addSerifParagraph(doc, "Reporting Period: " + periodText, 11, false, ParagraphAlignment.CENTER, "111827", 80);
            addSerifParagraph(doc, "Reference Code: " + safe(report.getReportCode()), 10, false, ParagraphAlignment.CENTER, "4B5563", 320);
            addSerifParagraph(doc, "PREPARED BY : " + safe(content.getPreparedBy()).toUpperCase(), 11, false, ParagraphAlignment.CENTER, "111827", 80);
            addSerifParagraph(doc, "COORDINATOR : " + safe(content.getCoordinatorSignatoryName()), 11, false, ParagraphAlignment.CENTER, "111827", 80);
            addSerifParagraph(doc, "TOTAL ACTIVITIES : " + activities.size() + " (" + totalParticipants + " Participants)", 11, false, ParagraphAlignment.CENTER, "111827", 420);
            addSerifParagraph(doc, safe(content.getDepartmentName()).toUpperCase(), 12, true, ParagraphAlignment.CENTER, "111827", 80);
            addSerifParagraph(doc, safe(content.getCollegeName()), 11, false, ParagraphAlignment.CENTER, "111827", 80);
            addSerifParagraph(doc, "Academic Year: " + safe(content.getAcademicYear()), 11, false, ParagraphAlignment.CENTER, "111827", 120);
            doc.createParagraph().setPageBreak(true);

            // 2. Certificate Page
            addSerifParagraph(doc, safe(content.getCollegeShortName()), 13, true, ParagraphAlignment.CENTER, "A51C30", 360);
            addSerifParagraph(doc, safe(content.getDepartmentName()).toUpperCase(), 12, true, ParagraphAlignment.CENTER, "A51C30", 360);
            addSerifParagraph(doc, "CERTIFICATE", 14, true, ParagraphAlignment.CENTER, "166534", 320);
            addSerifParagraph(doc, safe(content.getCertificateText()), 12, false, ParagraphAlignment.BOTH, "111827", 600);
            addWordSignatures(doc, content);
            doc.createParagraph().setPageBreak(true);

            // 3. Acknowledgement Page
            addSerifParagraph(doc, "ACKNOWLEDGEMENT", 14, true, ParagraphAlignment.CENTER, "166534", 320);
            for (String para : safe(content.getAcknowledgementText()).split("\\n\\n+")) {
                if (!para.isBlank()) {
                    addSerifParagraph(doc, para.trim(), 11, false, ParagraphAlignment.BOTH, "111827", 180);
                }
            }
            addSerifParagraph(doc, safe(content.getPreparedBy()), 11, false, ParagraphAlignment.RIGHT, "111827", 40);
            addSerifParagraph(doc, safe(content.getDepartmentName()), 11, false, ParagraphAlignment.RIGHT, "111827", 120);
            doc.createParagraph().setPageBreak(true);

            // 4. Index
            addSerifParagraph(doc, safe(content.getReportTitle()).toUpperCase(), 14, true, ParagraphAlignment.CENTER, "111827", 100);
            addSerifParagraph(doc, "INDEX (TABLE OF CONTENTS)", 12, true, ParagraphAlignment.LEFT, "111827", 160);
            XWPFTable toc = doc.createTable();
            XWPFTableRow head = toc.getRow(0);
            head.getCell(0).setText("Sl. No.");
            head.addNewTableCell().setText("Contents");
            head.addNewTableCell().setText("Page No.");
            addWordRow(toc, "1", "Abstract", "5");
            addWordRow(toc, "2", "Summary of Activities", "5");
            int curPage = 6;
            for (int i = 0; i < activities.size(); i++) {
                addWordRow(toc, "3." + (i + 1), safe(activities.get(i).getTitle()), String.valueOf(curPage++));
            }
            addWordRow(toc, "4", "Consolidated Outcomes", String.valueOf(curPage));
            addWordRow(toc, "5", "Conclusion", String.valueOf(curPage));
            if (hasRefs) {
                addWordRow(toc, "6", "References", String.valueOf(curPage));
            }
            doc.createParagraph().setPageBreak(true);

            // 5. Abstract & Summary Table
            addSerifParagraph(doc, "1. Abstract", 12, true, ParagraphAlignment.LEFT, "111827", 120);
            addSerifParagraph(doc, safe(content.getAbstractText()), 11, false, ParagraphAlignment.BOTH, "111827", 240);
            addSerifParagraph(doc, "2. Summary of Activities", 12, true, ParagraphAlignment.LEFT, "111827", 120);
            XWPFTable sum = doc.createTable();
            XWPFTableRow sHead = sum.getRow(0);
            sHead.getCell(0).setText("Sl.");
            sHead.addNewTableCell().setText("Activity Title");
            sHead.addNewTableCell().setText("Type");
            sHead.addNewTableCell().setText("Date");
            sHead.addNewTableCell().setText("Participants");
            for (int i = 0; i < activities.size(); i++) {
                ReportActivitySectionDto a = activities.get(i);
                XWPFTableRow sr = sum.createRow();
                sr.getCell(0).setText(String.valueOf(i + 1));
                sr.getCell(1).setText(safe(a.getTitle()));
                sr.getCell(2).setText(safe(a.getType()));
                sr.getCell(3).setText(safe(a.getDate()));
                sr.getCell(4).setText(String.valueOf(a.getParticipantCount() == null ? 0 : a.getParticipantCount()));
            }
            XWPFTableRow tot = sum.createRow();
            tot.getCell(0).setText("");
            tot.getCell(1).setText("Total (" + activities.size() + " activities)");
            tot.getCell(2).setText("");
            tot.getCell(3).setText("");
            tot.getCell(4).setText(String.valueOf(totalParticipants));

            // 6. Activity-Wise Details
            for (int i = 0; i < activities.size(); i++) {
                ReportActivitySectionDto activity = activities.get(i);
                doc.createParagraph().setPageBreak(true);
                addSerifParagraph(doc, "3." + (i + 1) + " " + safe(activity.getTitle()), 12, true, ParagraphAlignment.LEFT, "111827", 140);
                XWPFTable tbl = doc.createTable();
                tbl.getRow(0).getCell(0).setText("Activity Type");
                tbl.getRow(0).addNewTableCell().setText(safe(activity.getType()));
                addWordPair(tbl, "Date", safe(activity.getDate()));
                addWordPair(tbl, "Venue", safe(activity.getVenue()));
                addWordPair(tbl, "Faculty Coordinator", safe(activity.getCoordinator()));
                addWordPair(tbl, "Resource Person", safe(activity.getResourcePerson()));
                addWordPair(tbl, "Participants", String.valueOf(activity.getParticipantCount() == null ? 0 : activity.getParticipantCount()));
                addSerifParagraph(doc, "Objectives", 11, true, ParagraphAlignment.LEFT, "111827", 60);
                addSerifParagraph(doc, safe(activity.getObjectives()), 11, false, ParagraphAlignment.BOTH, "111827", 140);
                addSerifParagraph(doc, "Description", 11, true, ParagraphAlignment.LEFT, "111827", 60);
                addSerifParagraph(doc, safe(activity.getDescription()), 11, false, ParagraphAlignment.BOTH, "111827", 140);
                addSerifParagraph(doc, "Outcomes", 11, true, ParagraphAlignment.LEFT, "111827", 60);
                addSerifParagraph(doc, safe(activity.getOutcomes()), 11, false, ParagraphAlignment.BOTH, "111827", 140);
                if (activity.getPhotos() != null) {
                    for (int pIdx = 0; pIdx < activity.getPhotos().size(); pIdx++) {
                        ReportPhotoCaptionDto ph = activity.getPhotos().get(pIdx);
                        byte[] imgBytes = fetchPhotoBytesSafely(ph.getPublicUrl());
                        if (imgBytes != null) {
                            int picType = detectWordPictureType(imgBytes);
                            if (picType != -1) {
                                XWPFParagraph imgPara = doc.createParagraph();
                                imgPara.setAlignment(ParagraphAlignment.CENTER);
                                imgPara.createRun().addPicture(
                                        new ByteArrayInputStream(imgBytes),
                                        picType,
                                        safe(ph.getFileName()),
                                        Units.toEMU(360),
                                        Units.toEMU(200));
                            }
                        }
                        addSerifParagraph(doc, "Figure 3." + (i + 1) + "." + (pIdx + 1) + ": " + safe(ph.getCaption()),
                                10, false, ParagraphAlignment.CENTER, "111827", 120);
                    }
                }
            }

            // 7. Consolidated Outcomes, Conclusion, References & Signatures
            doc.createParagraph().setPageBreak(true);
            addSerifParagraph(doc, "4. Consolidated Outcomes", 12, true, ParagraphAlignment.LEFT, "111827", 120);
            addSerifParagraph(doc, safe(content.getOverallOutcomes()), 11, false, ParagraphAlignment.BOTH, "111827", 240);
            addSerifParagraph(doc, "5. Conclusion", 12, true, ParagraphAlignment.LEFT, "111827", 120);
            addSerifParagraph(doc, safe(content.getConclusion()), 11, false, ParagraphAlignment.BOTH, "111827", 240);
            if (hasRefs) {
                addSerifParagraph(doc, "6. References", 12, true, ParagraphAlignment.LEFT, "111827", 120);
                addSerifParagraph(doc, safe(content.getReferencesText()), 11, false, ParagraphAlignment.LEFT, "111827", 240);
            }
            addWordSignatures(doc, content);

            doc.write(out);
            return out.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Word export failed: " + ex.getMessage(), ex);
        }
    }

    private void applyBorder(CTBorder border) {
        border.setVal(STBorder.SINGLE);
        border.setSz(BigInteger.valueOf(6));
        border.setSpace(BigInteger.valueOf(18));
        border.setColor("5A5A5A");
    }

    private void addCoverMetaRow(PdfPTable table, String label, String value, Font font) {
        PdfPCell c1 = new PdfPCell(new Phrase(label, font));
        c1.setBorder(Rectangle.NO_BORDER);
        c1.setPaddingBottom(8);
        PdfPCell c2 = new PdfPCell(new Phrase(value, font));
        c2.setBorder(Rectangle.NO_BORDER);
        c2.setPaddingBottom(8);
        table.addCell(c1);
        table.addCell(c2);
    }

    private void addTocHeader(PdfPTable table, String text, Font font) {
        PdfPCell cell = new PdfPCell(new Phrase(text, font));
        cell.setBackgroundColor(HEADER_FILL);
        cell.setBorderColor(BORDER_INK);
        cell.setPadding(6);
        table.addCell(cell);
    }

    private void addTocRow(PdfPTable table, String sl, String title, String page, Font font) {
        for (String val : new String[]{sl, title, page}) {
            PdfPCell cell = new PdfPCell(new Phrase(val, font));
            cell.setBorderColor(BORDER_INK);
            cell.setPadding(6);
            table.addCell(cell);
        }
    }

    private void addSummaryRow(PdfPTable table, String sl, String title, String type, String date, String count, Font font) {
        for (String val : new String[]{sl, title, type, date, count}) {
            PdfPCell cell = new PdfPCell(new Phrase(val, font));
            cell.setBorderColor(BORDER_INK);
            cell.setPadding(5);
            table.addCell(cell);
        }
    }

    private void addDetailRow(PdfPTable table, String key, String val, Font keyFont, Font valFont) {
        PdfPCell k = new PdfPCell(new Phrase(key, keyFont));
        k.setBackgroundColor(HEADER_FILL);
        k.setBorderColor(BORDER_INK);
        k.setPadding(6);
        PdfPCell v = new PdfPCell(new Phrase(val, valFont));
        v.setBorderColor(BORDER_INK);
        v.setPadding(6);
        table.addCell(k);
        table.addCell(v);
    }

    private PdfPCell signatureCell(String heading, String name, Font font) {
        PdfPCell c = new PdfPCell();
        c.setBorder(Rectangle.NO_BORDER);
        c.addElement(new Paragraph(heading, font));
        Paragraph n = new Paragraph(safe(name), font);
        n.setSpacingBefore(6);
        c.addElement(n);
        return c;
    }

    private void addSerifParagraph(XWPFDocument doc, String text, int size, boolean bold,
                                   ParagraphAlignment align, String hexColor, int spacingAfter) {
        XWPFParagraph p = doc.createParagraph();
        p.setAlignment(align);
        p.setSpacingAfter(spacingAfter);
        XWPFRun r = p.createRun();
        r.setText(text == null ? "" : text);
        r.setBold(bold);
        r.setFontFamily("Times New Roman");
        r.setFontSize(size);
        r.setColor(hexColor);
    }

    private void addWordRow(XWPFTable table, String c1, String c2, String c3) {
        XWPFTableRow row = table.createRow();
        row.getCell(0).setText(c1);
        row.getCell(1).setText(c2);
        row.getCell(2).setText(c3);
    }

    private void addWordPair(XWPFTable table, String key, String val) {
        XWPFTableRow row = table.createRow();
        row.getCell(0).setText(key);
        row.getCell(1).setText(val);
    }

    private void addWordSignatures(XWPFDocument doc, ReportContentDto content) {
        XWPFTable sig = doc.createTable(1, 2);
        sig.getRow(0).getCell(0).setText(
                safeOr(content.getCoordinatorSignatoryTitle(), "Faculty Coordinator") + ": ____________\\n" + safe(content.getCoordinatorSignatoryName()));
        sig.getRow(0).getCell(1).setText(
                safeOr(content.getHodSignatoryTitle(), "Head of Department") + ": ____________\\n" + safe(content.getHodSignatoryName()));
    }

    private String safe(String value) {
        return value == null ? "" : value;
    }

    private String safeOr(String value, String fallback) {
        return (value == null || value.isBlank()) ? fallback : value;
    }

    private int detectWordPictureType(byte[] data) {
        if (data.length < 4) return -1;
        if ((data[0] & 0xFF) == 0x89 && data[1] == 'P' && data[2] == 'N' && data[3] == 'G') {
            return XWPFDocument.PICTURE_TYPE_PNG;
        }
        if ((data[0] & 0xFF) == 0xFF && (data[1] & 0xFF) == 0xD8 && (data[2] & 0xFF) == 0xFF) {
            return XWPFDocument.PICTURE_TYPE_JPEG;
        }
        return -1;
    }

    private byte[] fetchPhotoBytesSafely(String url) {
        try {
            if (url == null || url.isBlank()) return null;
            URI target = URI.create(url.trim());
            URI allowed = URI.create(supabaseProperties.normalizedBaseUrl());
            if (!"https".equalsIgnoreCase(target.getScheme())
                    || target.getHost() == null
                    || !target.getHost().equalsIgnoreCase(allowed.getHost())
                    || target.getPath() == null
                    || !target.getPath().startsWith("/storage/v1/object/public/")) {
                return null;
            }
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(target)
                    .timeout(Duration.ofSeconds(10))
                    .GET()
                    .build();
            HttpResponse<byte[]> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
            if (resp.statusCode() != 200 || resp.body().length > 4_194_304) return null;
            return resp.body();
        } catch (Exception ignored) {
            return null;
        }
    }

    private static class BorderedPageNumberEvent extends PdfPageEventHelper {
        private Font pageFont;

        @Override
        public void onOpenDocument(PdfWriter writer, Document document) {
            pageFont = FontFactory.getFont(FontFactory.TIMES_ROMAN, 10, INK);
        }

        @Override
        public void onEndPage(PdfWriter writer, Document document) {
            PdfContentByte cb = writer.getDirectContent();
            float inset = 34f;
            Rectangle rect = new Rectangle(
                    inset,
                    inset,
                    document.getPageSize().getWidth() - inset,
                    document.getPageSize().getHeight() - inset);
            rect.setBorder(Rectangle.BOX);
            rect.setBorderWidth(0.9f);
            rect.setBorderColor(BORDER_INK);
            cb.rectangle(rect);

            ColumnText.showTextAligned(
                    cb,
                    Element.ALIGN_CENTER,
                    new Phrase(String.valueOf(writer.getPageNumber()), pageFont),
                    document.getPageSize().getWidth() / 2f,
                    inset + 12f,
                    0);
        }
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/service/ReportService.java',
    layer: 'service',
    language: 'java',
    summary: 'Service interface for generating drafts, editing, version history, and approval lifecycle.',
    content: `package in.edu.vtu.deptreport.service;

import in.edu.vtu.deptreport.dto.ReportContentDto;
import in.edu.vtu.deptreport.dto.ReportGenerateDto;
import in.edu.vtu.deptreport.model.Report;

import java.util.List;

public interface ReportService {

    List<Report> findAll();

    Report findById(Long id);

    ReportContentDto parseContent(Report report);

    Report generateDraft(ReportGenerateDto dto, String username);

    Report saveEdits(Long id, ReportContentDto content, String changeNote, String username);

    Report submitForReview(Long id, String username);

    Report approveFinal(Long id, String approverName);

    Report restoreVersion(Long id, Integer versionNumber, String username);
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/service/impl/ReportServiceImpl.java',
    layer: 'service',
    language: 'java',
    summary: 'Transactional implementation managing report generation, versioning, and state transitions.',
    content: `package in.edu.vtu.deptreport.service.impl;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.edu.vtu.deptreport.dto.ReportContentDto;
import in.edu.vtu.deptreport.dto.ReportContentDto.ReportActivitySectionDto;
import in.edu.vtu.deptreport.dto.ReportContentDto.ReportPhotoCaptionDto;
import in.edu.vtu.deptreport.dto.ReportGenerateDto;
import in.edu.vtu.deptreport.exception.ResourceNotFoundException;
import in.edu.vtu.deptreport.model.Activity;
import in.edu.vtu.deptreport.model.ActivityPhoto;
import in.edu.vtu.deptreport.model.Report;
import in.edu.vtu.deptreport.model.ReportStatus;
import in.edu.vtu.deptreport.model.ReportVersion;
import in.edu.vtu.deptreport.repository.ActivityRepository;
import in.edu.vtu.deptreport.repository.ReportRepository;
import in.edu.vtu.deptreport.repository.ReportVersionRepository;
import in.edu.vtu.deptreport.service.ReportService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ReportServiceImpl implements ReportService {

    public static final String FIXED_UNIVERSITY_NAME =
            "VISVESVARAYA TECHNOLOGICAL UNIVERSITY, JNANA SANGAMA, BELAGAVI, KARNATAKA";
    public static final String FIXED_COLLEGE_NAME =
            "B.L.D.E. Association's VACHANA PITAMAHA DR. P. G. HALAKATTI COLLEGE OF ENGINEERING AND TECHNOLOGY, VIJAYAPURA – 586103";
    public static final String FIXED_COLLEGE_SHORT_NAME =
            "BLDEA's V. P. Dr. P. G. Halakatti College of Engineering and Technology, Vijayapura";
    public static final String FIXED_PRINCIPAL_NAME = "Dr. Manjunath P.";
    public static final String DEFAULT_DEPARTMENT_NAME = "DEPARTMENT OF CSE (AI & ML)";
    public static final String DEFAULT_HOD_NAME = "Dr. Sumangala Biradar";

    private final ReportRepository reportRepository;
    private final ReportVersionRepository versionRepository;
    private final ActivityRepository activityRepository;
    private final ObjectMapper objectMapper;

    public ReportServiceImpl(
            ReportRepository reportRepository,
            ReportVersionRepository versionRepository,
            ActivityRepository activityRepository,
            ObjectMapper objectMapper) {
        this.reportRepository = reportRepository;
        this.versionRepository = versionRepository;
        this.activityRepository = activityRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Report> findAll() {
        return reportRepository.findAllByOrderByUpdatedAtDesc();
    }

    @Override
    @Transactional(readOnly = true)
    public Report findById(Long id) {
        return reportRepository.findByIdWithVersions(id)
                .orElseThrow(() -> new ResourceNotFoundException("Report not found with ID: " + id));
    }

    @Override
    public ReportContentDto parseContent(Report report) {
        try {
            ReportContentDto content = objectMapper.readValue(report.getContentJson(), ReportContentDto.class);
            // Enforce locked institutional fields on read as well
            content.setUniversityName(FIXED_UNIVERSITY_NAME);
            content.setCollegeName(FIXED_COLLEGE_NAME);
            content.setCollegeShortName(FIXED_COLLEGE_SHORT_NAME);
            content.setPrincipalName(FIXED_PRINCIPAL_NAME);
            return content;
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Could not parse saved report content.", ex);
        }
    }

    @Override
    @Transactional
    public Report generateDraft(ReportGenerateDto dto, String username) {
        String scope = "SINGLE_ACTIVITY".equalsIgnoreCase(dto.getScopeType()) ? "SINGLE_ACTIVITY" : "DATE_RANGE";
        List<Activity> selected;
        LocalDate fromDate;
        LocalDate toDate;
        Long singleActivityId = null;

        if ("SINGLE_ACTIVITY".equals(scope)) {
            if (dto.getActivityId() == null) {
                throw new IllegalArgumentException("Please select an activity for a single-activity report.");
            }
            Activity act = activityRepository.findByIdWithPhotos(dto.getActivityId())
                    .orElseThrow(() -> new ResourceNotFoundException("Selected activity not found."));
            selected = List.of(act);
            fromDate = act.getActivityDate();
            toDate = act.getActivityDate();
            singleActivityId = act.getId();
        } else {
            if (dto.getDateFrom() == null || dto.getDateTo() == null) {
                throw new IllegalArgumentException("Please choose both From Date and To Date.");
            }
            if (dto.getDateFrom().isAfter(dto.getDateTo())) {
                throw new IllegalArgumentException("From Date cannot be after To Date.");
            }
            fromDate = dto.getDateFrom();
            toDate = dto.getDateTo();
            selected = activityRepository.search("", null).stream()
                    .filter(a -> !a.getActivityDate().isBefore(fromDate) && !a.getActivityDate().isAfter(toDate))
                    .sorted(Comparator.comparing(Activity::getActivityDate))
                    .map(a -> activityRepository.findByIdWithPhotos(a.getId()).orElse(a))
                    .collect(Collectors.toList());
            if (selected.isEmpty()) {
                throw new IllegalArgumentException("No activities found between " + fromDate + " and " + toDate + ".");
            }
        }

        String dept = (dto.getDepartmentName() == null || dto.getDepartmentName().isBlank())
                ? DEFAULT_DEPARTMENT_NAME
                : dto.getDepartmentName().trim();
        String academicYear = (dto.getAcademicYear() == null || dto.getAcademicYear().isBlank())
                ? "2026 – 2027"
                : dto.getAcademicYear().trim();

        ReportContentDto content = buildInitialContent(selected, scope, fromDate, toDate, dto, dept, academicYear);
        String json = writeJson(content);
        String yearPrefix = academicYear.substring(0, Math.min(4, academicYear.length()));
        String uniqueSuffix = UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase();
        String code = String.format("RPT-BLDEA-%s-%s", yearPrefix, uniqueSuffix);

        Report report = new Report(
                code,
                scope,
                fromDate,
                toDate,
                singleActivityId,
                content.getReportTitle(),
                FIXED_COLLEGE_NAME,
                dept,
                academicYear,
                dto.getPreparedBy().trim(),
                json);
        report.addVersion(new ReportVersion(1, ReportStatus.DRAFT, username, "Initial department report draft.", json));
        return reportRepository.save(report);
    }

    @Override
    @Transactional
    public Report saveEdits(Long id, ReportContentDto incoming, String changeNote, String username) {
        Report report = findById(id);
        ReportContentDto merged = parseContent(report);

        // Lock University, College, and Principal
        merged.setUniversityName(FIXED_UNIVERSITY_NAME);
        merged.setCollegeName(FIXED_COLLEGE_NAME);
        merged.setCollegeShortName(FIXED_COLLEGE_SHORT_NAME);
        merged.setPrincipalName(FIXED_PRINCIPAL_NAME);

        // Merge editable fields (including Department Name and HOD Name)
        if (incoming.getReportTitle() != null && !incoming.getReportTitle().isBlank()) {
            merged.setReportTitle(incoming.getReportTitle().trim());
        }
        if (incoming.getReportSubtitle() != null) merged.setReportSubtitle(incoming.getReportSubtitle().trim());
        if (incoming.getDepartmentName() != null && !incoming.getDepartmentName().isBlank()) {
            merged.setDepartmentName(incoming.getDepartmentName().trim());
        }
        if (incoming.getAcademicYear() != null && !incoming.getAcademicYear().isBlank()) {
            merged.setAcademicYear(incoming.getAcademicYear().trim());
        }
        if (incoming.getPreparedBy() != null && !incoming.getPreparedBy().isBlank()) {
            merged.setPreparedBy(incoming.getPreparedBy().trim());
        }
        if (incoming.getUsn() != null) merged.setUsn(incoming.getUsn().trim());
        if (incoming.getCertificateText() != null) merged.setCertificateText(incoming.getCertificateText());
        if (incoming.getAcknowledgementText() != null) merged.setAcknowledgementText(incoming.getAcknowledgementText());
        if (incoming.getAbstractText() != null) merged.setAbstractText(incoming.getAbstractText());
        if (incoming.getOverallOutcomes() != null) merged.setOverallOutcomes(incoming.getOverallOutcomes());
        if (incoming.getConclusion() != null) merged.setConclusion(incoming.getConclusion());
        if (incoming.getReferencesText() != null) merged.setReferencesText(incoming.getReferencesText());
        if (incoming.getCoordinatorSignatoryName() != null && !incoming.getCoordinatorSignatoryName().isBlank()) {
            merged.setCoordinatorSignatoryName(incoming.getCoordinatorSignatoryName().trim());
        }
        if (incoming.getCoordinatorSignatoryTitle() != null && !incoming.getCoordinatorSignatoryTitle().isBlank()) {
            merged.setCoordinatorSignatoryTitle(incoming.getCoordinatorSignatoryTitle().trim());
        }
        if (incoming.getHodSignatoryName() != null && !incoming.getHodSignatoryName().isBlank()) {
            merged.setHodSignatoryName(incoming.getHodSignatoryName().trim());
        }
        if (incoming.getHodSignatoryTitle() != null && !incoming.getHodSignatoryTitle().isBlank()) {
            merged.setHodSignatoryTitle(incoming.getHodSignatoryTitle().trim());
        }

        if (incoming.getActivities() != null && merged.getActivities() != null) {
            for (int i = 0; i < Math.min(incoming.getActivities().size(), merged.getActivities().size()); i++) {
                ReportActivitySectionDto incAct = incoming.getActivities().get(i);
                ReportActivitySectionDto curAct = merged.getActivities().get(i);
                if (incAct == null) continue;
                if (incAct.getObjectives() != null) curAct.setObjectives(incAct.getObjectives());
                if (incAct.getDescription() != null) curAct.setDescription(incAct.getDescription());
                if (incAct.getOutcomes() != null) curAct.setOutcomes(incAct.getOutcomes());
                if (incAct.getPhotos() != null && curAct.getPhotos() != null) {
                    for (int p = 0; p < Math.min(incAct.getPhotos().size(), curAct.getPhotos().size()); p++) {
                        ReportPhotoCaptionDto incPh = incAct.getPhotos().get(p);
                        if (incPh != null && incPh.getCaption() != null) {
                            curAct.getPhotos().get(p).setCaption(incPh.getCaption());
                        }
                    }
                }
            }
        }

        String note = (changeNote == null || changeNote.isBlank()) ? "Updated report sections." : changeNote.trim();
        report.recordEdit(merged.getReportTitle(), writeJson(merged), username, note);
        return reportRepository.save(report);
    }

    @Override
    @Transactional
    public Report submitForReview(Long id, String username) {
        Report report = findById(id);
        report.submitForReview(username);
        return reportRepository.save(report);
    }

    @Override
    @Transactional
    public Report approveFinal(Long id, String approverName) {
        Report report = findById(id);
        report.approveFinal(approverName);
        return reportRepository.save(report);
    }

    @Override
    @Transactional
    public Report restoreVersion(Long id, Integer versionNumber, String username) {
        Report report = findById(id);
        ReportVersion snapshot = versionRepository
                .findByReportIdAndVersionNumber(id, versionNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Version v" + versionNumber + " not found."));
        report.restoreFrom(snapshot, username);
        return reportRepository.save(report);
    }

    private ReportContentDto buildInitialContent(
            List<Activity> selected,
            String scope,
            LocalDate fromDate,
            LocalDate toDate,
            ReportGenerateDto dto,
            String dept,
            String academicYear) {
        int totalParticipants = selected.stream().mapToInt(Activity::getParticipantCount).sum();
        String periodText = "DATE_RANGE".equals(scope)
                ? fromDate + " to " + toDate
                : selected.get(0).getActivityDate().toString();
        String defaultTitle = "DATE_RANGE".equals(scope)
                ? dept + " Activity Report (" + periodText + ")"
                : selected.get(0).getTitle();
        String title = (dto.getReportTitle() == null || dto.getReportTitle().isBlank())
                ? defaultTitle
                : dto.getReportTitle().trim();
        String preparedBy = dto.getPreparedBy().trim();
        String coordinator = (dto.getCoordinatorSignatoryName() == null || dto.getCoordinatorSignatoryName().isBlank())
                ? selected.get(0).getCoordinator()
                : dto.getCoordinatorSignatoryName().trim();
        String hod = (dto.getHodSignatoryName() == null || dto.getHodSignatoryName().isBlank())
                ? DEFAULT_HOD_NAME
                : dto.getHodSignatoryName().trim();

        ReportContentDto content = new ReportContentDto();
        content.setReportTitle(title);
        content.setReportSubtitle(dto.getReportSubtitle() == null ? "" : dto.getReportSubtitle().trim());
        content.setUniversityName(FIXED_UNIVERSITY_NAME);
        content.setCollegeName(FIXED_COLLEGE_NAME);
        content.setCollegeShortName(FIXED_COLLEGE_SHORT_NAME);
        content.setPrincipalName(FIXED_PRINCIPAL_NAME);
        content.setDepartmentName(dept);
        content.setAcademicYear(academicYear);
        content.setPreparedBy(preparedBy);
        content.setCertificateText(String.format(
                "This is to certify that the Department Activity Report entitled \\"%s\\" compiles %d departmental academic %s conducted by the %s during the period %s (Academic Year %s), with a total participation of %d attendees. The report documents the summary, objectives, activity-wise details, photographic evidence, consolidated outcomes, and conclusion as per the guidelines prescribed by the department.",
                title, selected.size(), selected.size() == 1 ? "activity" : "activities", dept, periodText, academicYear, totalParticipants));
        content.setAcknowledgementText(String.format(
                "We would like to express our sincere gratitude to the Faculty Coordinator, %s, and all organizing faculty members for their dedication and coordination in conducting these departmental activities.\\n\\n"
                        + "We are thankful to the Head of the Department, %s, for continuous encouragement and support toward practical, industry-aligned academic initiatives under the %s.\\n\\n"
                        + "We express our deep sense of gratitude to our respected Principal, %s, for kind support, inspiration, and for providing an excellent academic environment at the college.\\n\\n"
                        + "We also thank the management of %s, resource persons, staff, and student participants for contributing to the success of these activities.",
                coordinator, hod, dept, FIXED_PRINCIPAL_NAME, FIXED_COLLEGE_SHORT_NAME));
        content.setAbstractText(String.format(
                "This report documents %d %s organized by the %s between %s during the academic year %s, engaging a total of %d participants. Each section presents the verified objectives, session details, resource person information, photographic documentation, and learning outcomes.",
                selected.size(), selected.size() == 1 ? "activity" : "activities", dept, periodText, academicYear, totalParticipants));
        content.setOverallOutcomes(selected.stream()
                .map(a -> "• " + a.getTitle() + ": " + a.getOutcomes())
                .collect(Collectors.joining("\\n")));
        content.setConclusion(String.format(
                "Across the reporting period (%s), the %s successfully conducted %d %s with %d total participants. All documented objectives and departmental academic outcomes were fulfilled.",
                periodText, dept, selected.size(), selected.size() == 1 ? "activity" : "activities", totalParticipants));
        content.setReferencesText("");
        content.setCoordinatorSignatoryName(coordinator);
        content.setCoordinatorSignatoryTitle("Faculty Coordinator");
        content.setHodSignatoryName(hod);
        content.setHodSignatoryTitle("Head of Department");

        List<ReportActivitySectionDto> sections = selected.stream().map(act -> {
            ReportActivitySectionDto s = new ReportActivitySectionDto();
            s.setActivityId(act.getId());
            s.setAccessionNo(act.getAccessionCode());
            s.setTitle(act.getTitle());
            s.setType(act.getType().getDisplayName());
            s.setDate(act.getActivityDate().toString());
            s.setVenue(act.getVenue());
            s.setCoordinator(act.getCoordinator());
            s.setResourcePerson(act.getResourcePerson());
            s.setParticipantCount(act.getParticipantCount());
            s.setObjectives(act.getObjectives());
            s.setDescription(act.getDescription());
            s.setOutcomes(act.getOutcomes());
            for (ActivityPhoto ph : act.getPhotos()) {
                ReportPhotoCaptionDto pc = new ReportPhotoCaptionDto();
                pc.setPhotoId(ph.getId());
                pc.setFileName(ph.getOriginalFilename());
                pc.setPublicUrl(ph.getPublicUrl());
                pc.setCaption(ph.getOriginalFilename());
                s.getPhotos().add(pc);
            }
            return s;
        }).collect(Collectors.toList());
        content.setActivities(sections);
        return content;
    }

    private String writeJson(ReportContentDto content) {
        try {
            return objectMapper.writeValueAsString(content);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Failed to serialize report content.", ex);
        }
    }
}
`,
  },
  {
    path: 'src/main/java/in/edu/vtu/deptreport/controller/ReportController.java',
    layer: 'controller',
    language: 'java',
    summary: 'MVC controller handling report generation, edit/save, review, approval, restore, AI draft, and FINAL-only PDF/Word downloads.',
    content: `package in.edu.vtu.deptreport.controller;

import in.edu.vtu.deptreport.dto.ReportContentDto;
import in.edu.vtu.deptreport.dto.ReportGenerateDto;
import in.edu.vtu.deptreport.model.Report;
import in.edu.vtu.deptreport.service.ActivityService;
import in.edu.vtu.deptreport.service.GeminiDraftService;
import in.edu.vtu.deptreport.service.ReportExportService;
import in.edu.vtu.deptreport.service.ReportService;
import jakarta.validation.Valid;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.util.Map;

@Controller
@RequestMapping("/reports")
public class ReportController {

    private final ReportService reportService;
    private final ActivityService activityService;
    private final ReportExportService exportService;
    private final GeminiDraftService geminiDraftService;

    public ReportController(
            ReportService reportService,
            ActivityService activityService,
            ReportExportService exportService,
            GeminiDraftService geminiDraftService) {
        this.reportService = reportService;
        this.activityService = activityService;
        this.exportService = exportService;
        this.geminiDraftService = geminiDraftService;
    }

    @GetMapping
    public String listReports(Model model) {
        ReportGenerateDto form = new ReportGenerateDto();
        form.setDepartmentName("DEPARTMENT OF CSE (AI & ML)");
        form.setHodSignatoryName("Dr. Sumangala Biradar");
        form.setAcademicYear("2026 – 2027");
        model.addAttribute("reports", reportService.findAll());
        model.addAttribute("generateForm", form);
        model.addAttribute("activities", activityService.search("", null));
        model.addAttribute("fixedUniversity", "VISVESVARAYA TECHNOLOGICAL UNIVERSITY, JNANA SANGAMA, BELAGAVI, KARNATAKA");
        model.addAttribute("fixedCollege", "B.L.D.E. Association's VACHANA PITAMAHA DR. P. G. HALAKATTI COLLEGE OF ENGINEERING AND TECHNOLOGY, VIJAYAPURA – 586103");
        model.addAttribute("fixedPrincipal", "Dr. Manjunath P.");
        return "reports/list";
    }

    @PostMapping("/generate")
    public String generate(
            @Valid @ModelAttribute("generateForm") ReportGenerateDto dto,
            BindingResult bindingResult,
            Authentication auth,
            Model model,
            RedirectAttributes redirectAttributes) {
        if (bindingResult.hasErrors()) {
            model.addAttribute("reports", reportService.findAll());
            model.addAttribute("activities", activityService.search("", null));
            return "reports/list";
        }
        try {
            Report report = reportService.generateDraft(dto, auth.getName());
            redirectAttributes.addFlashAttribute("successMessage", "Draft report generated.");
            return "redirect:/reports/" + report.getId();
        } catch (IllegalArgumentException | IllegalStateException ex) {
            model.addAttribute("errorMessage", ex.getMessage());
            model.addAttribute("reports", reportService.findAll());
            model.addAttribute("activities", activityService.search("", null));
            return "reports/list";
        }
    }

    @GetMapping("/{id}")
    public String viewReport(@PathVariable Long id, Model model) {
        Report report = reportService.findById(id);
        model.addAttribute("report", report);
        model.addAttribute("content", reportService.parseContent(report));
        return "reports/preview";
    }

    @PostMapping("/{id}/save")
    public String saveEdits(
            @PathVariable Long id,
            @ModelAttribute("content") ReportContentDto content,
            @RequestParam(name = "changeNote", required = false) String changeNote,
            Authentication auth,
            RedirectAttributes redirectAttributes) {
        reportService.saveEdits(id, content, changeNote, auth.getName());
        redirectAttributes.addFlashAttribute("successMessage", "New report version saved.");
        return "redirect:/reports/" + id;
    }

    @PostMapping("/{id}/submit-review")
    public String submitReview(
            @PathVariable Long id,
            Authentication auth,
            RedirectAttributes redirectAttributes) {
        try {
            reportService.submitForReview(id, auth.getName());
            redirectAttributes.addFlashAttribute("successMessage", "Report submitted for review.");
        } catch (IllegalStateException ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/reports/" + id;
    }

    @PostMapping("/{id}/approve")
    public String approve(
            @PathVariable Long id,
            @RequestParam(name = "approverName", required = false) String approverName,
            Authentication auth,
            RedirectAttributes redirectAttributes) {
        try {
            String approver = (approverName == null || approverName.isBlank()) ? auth.getName() : approverName.trim();
            reportService.approveFinal(id, approver);
            redirectAttributes.addFlashAttribute("successMessage", "Report approved as FINAL.");
        } catch (IllegalStateException ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/reports/" + id;
    }

    @PostMapping("/{id}/restore/{versionNumber}")
    public String restore(
            @PathVariable Long id,
            @PathVariable Integer versionNumber,
            Authentication auth,
            RedirectAttributes redirectAttributes) {
        reportService.restoreVersion(id, versionNumber, auth.getName());
        redirectAttributes.addFlashAttribute("successMessage", "Restored version v" + versionNumber + " as new DRAFT.");
        return "redirect:/reports/" + id;
    }

    @GetMapping("/{id}/export/pdf")
    public ResponseEntity<byte[]> exportPdf(@PathVariable Long id) {
        Report report = reportService.findById(id);
        if (!report.isFinalApproved()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        byte[] bytes = exportService.exportPdf(report, reportService.parseContent(report));
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename(report.getReportCode() + "-v" + report.getCurrentVersion() + ".pdf")
                .build());
        return new ResponseEntity<>(bytes, headers, HttpStatus.OK);
    }

    @GetMapping("/{id}/export/docx")
    public ResponseEntity<byte[]> exportWord(@PathVariable Long id) {
        Report report = reportService.findById(id);
        if (!report.isFinalApproved()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        byte[] bytes = exportService.exportWord(report, reportService.parseContent(report));
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType(
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"));
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename(report.getReportCode() + "-v" + report.getCurrentVersion() + ".docx")
                .build());
        return new ResponseEntity<>(bytes, headers, HttpStatus.OK);
    }

    @PostMapping("/ai-draft")
    @ResponseBody
    public ResponseEntity<Map<String, String>> aiDraft(@RequestBody Map<String, String> payload) {
        try {
            String sectionName = payload.getOrDefault("sectionName", "Report Section");
            String notes = payload.getOrDefault("notes", "");
            String context = payload.getOrDefault("factsContext", "");
            String text = geminiDraftService.draftFormalText(sectionName, notes, context);
            return ResponseEntity.ok(Map.of("draft", text));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("error", ex.getMessage()));
        }
    }
}
`,
  },
  {
    path: 'src/main/resources/templates/reports/list.html',
    layer: 'templates',
    language: 'html',
    summary: 'Thymeleaf page to generate a DRAFT report by date range or activity and list saved reports.',
    content: `<!doctype html>
<html lang="en" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{layout :: head('Reports')}"></head>
<body>
<div th:replace="~{layout :: topbar}"></div>

<main class="container">
    <div class="section-heading">
        <div>
            <p class="kicker">Report Builder &amp; Approval Flow</p>
            <h1 class="page-title">Generated Department Reports</h1>
        </div>
    </div>

    <div th:if="\${successMessage}" class="alert alert-success" th:text="\${successMessage}"></div>
    <div th:if="\${errorMessage}" class="alert alert-error" th:text="\${errorMessage}"></div>

    <form th:action="@{/reports/generate}" th:object="\${generateForm}" method="post" class="paper-panel form-stack">
        <h2>Generate New Department Report Draft</h2>
        <div class="field" style="background:#f5f5f4;padding:0.75rem;border:1px solid #d6d3d1">
            <p class="muted" style="margin:0;font-size:0.85rem"><strong>Fixed Institutional Header (locked across all reports):</strong></p>
            <p style="margin:0.25rem 0 0;font-size:0.9rem" th:text="\${fixedUniversity}">VTU</p>
            <p style="margin:0.15rem 0 0;font-size:0.9rem" th:text="\${fixedCollege}">BLDEACET</p>
            <p style="margin:0.15rem 0 0;font-size:0.85rem"><strong>Principal:</strong> <span th:text="\${fixedPrincipal}">Dr. Manjunath P.</span></p>
        </div>
        <div class="form-row-2">
            <div class="field">
                <label>Report Scope *</label>
                <select th:field="*{scopeType}">
                    <option value="DATE_RANGE">Date Range (Multiple Activities)</option>
                    <option value="SINGLE_ACTIVITY">Single Activity</option>
                </select>
            </div>
            <div class="field">
                <label>Select Activity (for Single Activity scope)</label>
                <select th:field="*{activityId}">
                    <option value="">Choose an activity...</option>
                    <option th:each="a : \${activities}" th:value="\${a.id}" th:text="\${a.activityDate} + ' — ' + \${a.title}"></option>
                </select>
            </div>
            <div class="field">
                <label>From Date (for Date Range)</label>
                <input type="date" th:field="*{dateFrom}" />
            </div>
            <div class="field">
                <label>To Date (for Date Range)</label>
                <input type="date" th:field="*{dateTo}" />
            </div>
            <div class="field">
                <label>Report Title *</label>
                <input type="text" th:field="*{reportTitle}" required />
            </div>
            <div class="field">
                <label>Subtitle (optional)</label>
                <input type="text" th:field="*{reportSubtitle}" placeholder="e.g., Semester Departmental Activities" />
            </div>
            <div class="field">
                <label>Department Name (Editable) *</label>
                <input type="text" th:field="*{departmentName}" required />
            </div>
            <div class="field">
                <label>HOD Name (Editable) *</label>
                <input type="text" th:field="*{hodSignatoryName}" required />
            </div>
            <div class="field">
                <label>Prepared By *</label>
                <input type="text" th:field="*{preparedBy}" required />
            </div>
            <div class="field">
                <label>Faculty Coordinator</label>
                <input type="text" th:field="*{coordinatorSignatoryName}" />
            </div>
            <div class="field">
                <label>Academic Year *</label>
                <input type="text" th:field="*{academicYear}" placeholder="2026 – 2027" required />
            </div>
        </div>
        <button type="submit" class="btn-primary">Generate Department DRAFT</button>
    </form>

    <section class="recent-section" style="margin-top:2rem">
        <h2>Saved Reports</h2>
        <div class="card-grid">
            <a th:each="r : \${reports}" th:href="@{/reports/{id}(id=\${r.id})}" class="activity-card tilt-card">
                <div class="card-body">
                    <p class="card-meta">
                        <span th:text="\${r.reportCode}">RPT-001</span>
                        <span aria-hidden="true">·</span>
                        <span th:text="\${r.status.displayName}">Draft</span>
                        <span aria-hidden="true">·</span>
                        <span th:text="'v' + \${r.currentVersion}">v1</span>
                    </p>
                    <h3 th:text="\${r.reportTitle}">Report Title</h3>
                    <p class="card-sub" th:text="\${r.academicYear} + ' · ' + \${r.preparedBy}"></p>
                </div>
            </a>
        </div>
    </section>
</main>

<div th:replace="~{layout :: footer}"></div>
</body>
</html>
`,
  },
  {
    path: 'src/main/resources/templates/reports/preview.html',
    layer: 'templates',
    language: 'html',
    summary: 'Thymeleaf report editor, Draft with AI helper, approval controls, FINAL-only export links, and version history.',
    content: `<!doctype html>
<html lang="en" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{layout :: head(\${report.reportTitle})}"></head>
<body>
<div th:replace="~{layout :: topbar}"></div>

<main class="container report-wrapper">
    <div class="report-toolbar">
        <div>
            <p class="kicker" th:text="\${report.reportCode} + ' · v' + \${report.currentVersion} + ' · ' + \${report.status.name()}"></p>
            <h1 class="page-title" th:text="\${report.reportTitle}">Report</h1>
        </div>
        <div class="cta-row">
            <a th:if="\${report.finalApproved}" th:href="@{/reports/{id}/export/pdf(id=\${report.id})}" class="btn-primary">Download Final PDF</a>
            <a th:if="\${report.finalApproved}" th:href="@{/reports/{id}/export/docx(id=\${report.id})}" class="btn-outline">Download Final Word</a>
            <span th:unless="\${report.finalApproved}" class="muted">Approve as FINAL to unlock downloads</span>
        </div>
    </div>

    <div th:if="\${successMessage}" class="alert alert-success" th:text="\${successMessage}"></div>
    <div th:if="\${errorMessage}" class="alert alert-error" th:text="\${errorMessage}"></div>

    <div class="cta-row" style="margin-bottom:1.5rem">
        <form th:if="\${report.status.name() == 'DRAFT'}" th:action="@{/reports/{id}/submit-review(id=\${report.id})}" method="post">
            <button type="submit" class="btn-primary">Submit for Review</button>
        </form>
        <form th:if="\${report.status.name() == 'UNDER_REVIEW'}" th:action="@{/reports/{id}/approve(id=\${report.id})}" method="post" class="cta-row">
            <input type="text" name="approverName" placeholder="Approver name (HOD)" style="width:220px" />
            <button type="submit" class="btn-primary">Approve Final</button>
        </form>
    </div>

    <form th:action="@{/reports/{id}/save(id=\${report.id})}" th:object="\${content}" method="post" class="paper-panel form-stack">
        <div class="field" style="background:#f5f5f4;padding:0.75rem;border:1px solid #d6d3d1">
            <p class="muted" style="margin:0;font-size:0.85rem"><strong>Fixed Institutional Header (locked):</strong></p>
            <p style="margin:0.2rem 0 0;font-size:0.88rem" th:text="*{universityName}">VTU</p>
            <p style="margin:0.1rem 0 0;font-size:0.88rem" th:text="*{collegeName}">BLDEACET</p>
            <p style="margin:0.1rem 0 0;font-size:0.85rem"><strong>Principal:</strong> <span th:text="*{principalName}">Dr. Manjunath P.</span></p>
        </div>
        <div class="form-row-2">
            <div class="field"><label>Report Title</label><input th:field="*{reportTitle}" /></div>
            <div class="field"><label>Subtitle</label><input th:field="*{reportSubtitle}" /></div>
            <div class="field"><label>Department Name (Editable)</label><input th:field="*{departmentName}" /></div>
            <div class="field"><label>HOD Name (Editable)</label><input th:field="*{hodSignatoryName}" /></div>
            <div class="field"><label>Prepared By</label><input th:field="*{preparedBy}" /></div>
            <div class="field"><label>Academic Year</label><input th:field="*{academicYear}" /></div>
            <div class="field"><label>Faculty Coordinator</label><input th:field="*{coordinatorSignatoryName}" /></div>
        </div>
        <div class="field">
            <label>Certificate Text</label>
            <textarea rows="3" th:field="*{certificateText}" data-ai-target="certificateText"></textarea>
            <button type="button" class="text-link" onclick="draftWithAi('Certificate', 'certificateText')">Draft with AI (Gemini)</button>
        </div>
        <div class="field">
            <label>Acknowledgement</label>
            <textarea rows="5" th:field="*{acknowledgementText}" data-ai-target="acknowledgementText"></textarea>
            <button type="button" class="text-link" onclick="draftWithAi('Acknowledgement', 'acknowledgementText')">Draft with AI (Gemini)</button>
        </div>
        <div class="field">
            <label>Abstract</label>
            <textarea rows="4" th:field="*{abstractText}" data-ai-target="abstractText"></textarea>
            <button type="button" class="text-link" onclick="draftWithAi('Abstract', 'abstractText')">Draft with AI (Gemini)</button>
        </div>

        <div th:each="act, iter : *{activities}" class="paper-panel" style="padding:1rem;margin:0.5rem 0;border:1px solid var(--border)">
            <h3 th:text="'3.' + \${iter.index + 1} + ' ' + \${act.title}">Activity</h3>
            <p class="muted" th:text="\${act.date} + ' · ' + \${act.venue} + ' · ' + \${act.participantCount} + ' participants'"></p>
            <div class="field">
                <label>Objectives</label>
                <textarea rows="3" th:field="*{activities[__\${iter.index}__].objectives}"></textarea>
            </div>
            <div class="field">
                <label>Detailed Description</label>
                <textarea rows="4" th:field="*{activities[__\${iter.index}__].description}"></textarea>
            </div>
            <div class="field">
                <label>Outcomes</label>
                <textarea rows="3" th:field="*{activities[__\${iter.index}__].outcomes}"></textarea>
            </div>
            <div th:each="ph, pIter : *{activities[__\${iter.index}__].photos}" class="field">
                <label th:text="'Figure 3.' + \${iter.index + 1} + '.' + \${pIter.index + 1} + ' Caption (' + \${ph.fileName} + ')'">Caption</label>
                <input type="text" th:field="*{activities[__\${iter.index}__].photos[__\${pIter.index}__].caption}" />
            </div>
        </div>

        <div class="field">
            <label>Outcomes Summary</label>
            <textarea rows="3" th:field="*{overallOutcomes}" data-ai-target="overallOutcomes"></textarea>
            <button type="button" class="text-link" onclick="draftWithAi('Outcomes', 'overallOutcomes')">Draft with AI (Gemini)</button>
        </div>
        <div class="field">
            <label>Conclusion</label>
            <textarea rows="3" th:field="*{conclusion}" data-ai-target="conclusion"></textarea>
            <button type="button" class="text-link" onclick="draftWithAi('Conclusion', 'conclusion')">Draft with AI (Gemini)</button>
        </div>
        <div class="field">
            <label>References (optional)</label>
            <textarea rows="3" th:field="*{referencesText}"></textarea>
        </div>
        <div class="field">
            <label>Revision Note</label>
            <input type="text" name="changeNote" placeholder="Describe edits for version history..." />
        </div>
        <button type="submit" class="btn-primary">Save New Version</button>
    </form>

    <section class="paper-panel" style="margin-top:2rem">
        <h2>Version History</h2>
        <div th:each="v : \${report.versions}" style="display:flex;justify-content:space-between;padding:0.75rem 0;border-bottom:1px solid var(--border)">
            <div>
                <strong th:text="'v' + \${v.versionNumber} + ' · ' + \${v.statusAtSave.displayName}"></strong>
                <span class="muted" th:text="' — ' + \${v.savedBy} + ' · ' + \${v.changeNote}"></span>
            </div>
            <form th:if="\${v.versionNumber != report.currentVersion}" th:action="@{/reports/{id}/restore/{ver}(id=\${report.id}, ver=\${v.versionNumber})}" method="post">
                <button type="submit" class="text-link" style="background:none;border:none;cursor:pointer">Restore</button>
            </form>
        </div>
    </section>
</main>

<script th:inline="javascript">
function readCookie(name) {
  const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : '';
}
async function draftWithAi(sectionName, fieldName) {
  const el = document.querySelector('[data-ai-target="' + fieldName + '"]');
  if (!el || !el.value.trim()) { alert('Type short bullet notes first.'); return; }
  const xsrf = readCookie('XSRF-TOKEN');
  const resp = await fetch('/reports/ai-draft', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(xsrf ? { 'X-XSRF-TOKEN': xsrf } : {}) },
    body: JSON.stringify({ sectionName, notes: el.value, factsContext: '' })
  });
  const data = await resp.json();
  if (resp.ok && data.draft) el.value = data.draft;
  else alert(data.error || 'Could not draft with AI.');
}
</script>
<div th:replace="~{layout :: footer}"></div>
</body>
</html>
`,
  },
];
