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
    private String collegeName;
    private String departmentName;
    private String academicYear;
    private String preparedBy;
    private String certificateText;
    private String overallOutcomes;
    private String conclusion;
    private String coordinatorSignatoryName;
    private String coordinatorSignatoryTitle;
    private String hodSignatoryName;
    private String hodSignatoryTitle;
    private List<ReportActivitySectionDto> activities = new ArrayList<>();

    public String getReportTitle() { return reportTitle; }
    public void setReportTitle(String reportTitle) { this.reportTitle = reportTitle; }
    public String getCollegeName() { return collegeName; }
    public void setCollegeName(String collegeName) { this.collegeName = collegeName; }
    public String getDepartmentName() { return departmentName; }
    public void setDepartmentName(String departmentName) { this.departmentName = departmentName; }
    public String getAcademicYear() { return academicYear; }
    public void setAcademicYear(String academicYear) { this.academicYear = academicYear; }
    public String getPreparedBy() { return preparedBy; }
    public void setPreparedBy(String preparedBy) { this.preparedBy = preparedBy; }
    public String getCertificateText() { return certificateText; }
    public void setCertificateText(String certificateText) { this.certificateText = certificateText; }
    public String getOverallOutcomes() { return overallOutcomes; }
    public void setOverallOutcomes(String overallOutcomes) { this.overallOutcomes = overallOutcomes; }
    public String getConclusion() { return conclusion; }
    public void setConclusion(String conclusion) { this.conclusion = conclusion; }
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

    @NotBlank(message = "Select a report scope.")
    private String scopeType = "DATE_RANGE";

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate dateFrom;

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate dateTo;

    private Long activityId;

    @NotBlank(message = "Report title is required.")
    @Size(min = 3, max = 200, message = "Report title must be 3 to 200 characters.")
    private String reportTitle;

    @NotBlank(message = "College name is required.")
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
    summary: 'Full OpenPDF & Apache POI implementation with cover, certificate, TOC, summary table, photos, outcomes, conclusion, signatures, and page numbers.',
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
import com.lowagie.text.pdf.PdfTemplate;
import com.lowagie.text.pdf.PdfWriter;
import in.edu.vtu.deptreport.config.SupabaseProperties;
import in.edu.vtu.deptreport.dto.ReportContentDto;
import in.edu.vtu.deptreport.dto.ReportContentDto.ReportActivitySectionDto;
import in.edu.vtu.deptreport.dto.ReportContentDto.ReportPhotoCaptionDto;
import in.edu.vtu.deptreport.model.Report;
import in.edu.vtu.deptreport.service.ReportExportService;
import org.apache.poi.util.Units;
import org.apache.poi.xwpf.model.XWPFHeaderFooterPolicy;
import org.apache.poi.xwpf.usermodel.ParagraphAlignment;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFFooter;
import org.apache.poi.xwpf.usermodel.XWPFHeader;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.apache.poi.xwpf.usermodel.XWPFTableRow;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTSectPr;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;

@Service
public class ReportExportServiceImpl implements ReportExportService {

    private static final Color NAVY = new Color(30, 58, 138);
    private static final Color INK = new Color(28, 25, 23);
    private static final Color MUTED = new Color(87, 83, 78);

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

        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 54, 54, 62, 62);
            PdfWriter writer = PdfWriter.getInstance(doc, out);
            writer.setPageEvent(new AcademicPageEvents(report, content));
            doc.open();

            Font titleFont = FontFactory.getFont(FontFactory.TIMES_BOLD, 24, INK);
            Font h1Font = FontFactory.getFont(FontFactory.TIMES_BOLD, 16, NAVY);
            Font h2Font = FontFactory.getFont(FontFactory.TIMES_BOLD, 12, NAVY);
            Font bodyFont = FontFactory.getFont(FontFactory.HELVETICA, 10.5f, INK);
            Font mutedFont = FontFactory.getFont(FontFactory.HELVETICA, 9.5f, MUTED);
            Font captionFont = FontFactory.getFont(FontFactory.TIMES_ITALIC, 9, MUTED);

            // 1. Cover Page
            Paragraph college = new Paragraph(safe(content.getCollegeName()).toUpperCase(), h1Font);
            college.setAlignment(Element.ALIGN_CENTER);
            college.setSpacingBefore(90);
            doc.add(college);

            Paragraph dept = new Paragraph(safe(content.getDepartmentName()), bodyFont);
            dept.setAlignment(Element.ALIGN_CENTER);
            dept.setSpacingAfter(65);
            doc.add(dept);

            Paragraph title = new Paragraph(safe(content.getReportTitle()), titleFont);
            title.setAlignment(Element.ALIGN_CENTER);
            title.setSpacingAfter(18);
            doc.add(title);

            Paragraph ay = new Paragraph("Academic Year: " + safe(content.getAcademicYear()), bodyFont);
            ay.setAlignment(Element.ALIGN_CENTER);
            doc.add(ay);

            Paragraph ref = new Paragraph(
                    "Ref: " + report.getReportCode() + "  |  Version " + report.getCurrentVersion() + " (FINAL)",
                    mutedFont);
            ref.setAlignment(Element.ALIGN_CENTER);
            ref.setSpacingAfter(110);
            doc.add(ref);

            Paragraph prepared = new Paragraph("Submitted by: " + safe(content.getPreparedBy()), bodyFont);
            prepared.setAlignment(Element.ALIGN_CENTER);
            doc.add(prepared);

            // 2. Certificate Page
            doc.newPage();
            Paragraph certHead = new Paragraph("CERTIFICATE", h1Font);
            certHead.setAlignment(Element.ALIGN_CENTER);
            certHead.setSpacingBefore(60);
            certHead.setSpacingAfter(30);
            doc.add(certHead);

            Paragraph certBody = new Paragraph(safe(content.getCertificateText()), bodyFont);
            certBody.setAlignment(Element.ALIGN_JUSTIFIED);
            certBody.setLeading(18);
            certBody.setSpacingAfter(90);
            doc.add(certBody);
            doc.add(buildPdfSignatureTable(content, bodyFont, mutedFont));

            // 3. Table of Contents
            List<ReportActivitySectionDto> pdfActivities = content.getActivities() == null
                    ? List.of() : content.getActivities();
            doc.newPage();
            doc.add(new Paragraph("Table of Contents", h1Font));
            doc.add(new Paragraph(" "));
            doc.add(new Paragraph("Certificate .............................................................. Page 2", bodyFont));
            doc.add(new Paragraph("Table of Contents .................................................. Page 3", bodyFont));
            doc.add(new Paragraph("Summary of Activities ............................................ Page 4", bodyFont));
            int pNum = 5;
            for (int i = 0; i < pdfActivities.size(); i++) {
                ReportActivitySectionDto a = pdfActivities.get(i);
                doc.add(new Paragraph((i + 1) + ". " + safe(a.getTitle()) + " — Page " + pNum++, bodyFont));
            }
            doc.add(new Paragraph("Consolidated Outcomes & Conclusion — Page " + pNum, bodyFont));

            // 4. Summary Table
            doc.newPage();
            doc.add(new Paragraph("Summary of Activities", h1Font));
            doc.add(new Paragraph(" "));
            PdfPTable table = new PdfPTable(new float[]{0.8f, 1.8f, 4.0f, 1.8f, 2.5f, 1.3f});
            table.setWidthPercentage(100);
            Font thFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8.5f, Color.WHITE);
            for (String h : new String[]{"#", "Date", "Activity Title", "Type", "Coordinator", "Count"}) {
                PdfPCell c = new PdfPCell(new Phrase(h, thFont));
                c.setBackgroundColor(NAVY);
                c.setPadding(6);
                table.addCell(c);
            }
            for (int i = 0; i < pdfActivities.size(); i++) {
                ReportActivitySectionDto a = pdfActivities.get(i);
                table.addCell(bodyCell(String.valueOf(i + 1), mutedFont));
                table.addCell(bodyCell(a.getDate(), mutedFont));
                table.addCell(bodyCell(a.getTitle(), bodyFont));
                table.addCell(bodyCell(a.getType(), mutedFont));
                table.addCell(bodyCell(a.getCoordinator(), mutedFont));
                table.addCell(bodyCell(a.getParticipantCount() == null ? "0" : String.valueOf(a.getParticipantCount()), bodyFont));
            }
            doc.add(table);

            // 5. Activity-wise Details & Photos
            for (int i = 0; i < pdfActivities.size(); i++) {
                ReportActivitySectionDto a = pdfActivities.get(i);
                doc.newPage();
                doc.add(new Paragraph("ACTIVITY " + (i + 1) + "  ·  " + safe(a.getAccessionNo()), h2Font));
                Paragraph actTitle = new Paragraph(safe(a.getTitle()), h1Font);
                actTitle.setSpacingAfter(8);
                doc.add(actTitle);

                doc.add(new Paragraph(
                        "Date: " + safe(a.getDate()) + "  |  Venue: " + safe(a.getVenue())
                                + "  |  Participants: " + (a.getParticipantCount() == null ? 0 : a.getParticipantCount())
                                + "\\nCoordinator: " + safe(a.getCoordinator())
                                + "  |  Resource Person: " + safe(a.getResourcePerson()),
                        mutedFont));
                doc.add(new Paragraph(" "));

                doc.add(new Paragraph("Objectives", h2Font));
                doc.add(new Paragraph(safe(a.getObjectives()), bodyFont));
                doc.add(new Paragraph(" "));

                doc.add(new Paragraph("Detailed Description", h2Font));
                doc.add(new Paragraph(safe(a.getDescription()), bodyFont));
                doc.add(new Paragraph(" "));

                doc.add(new Paragraph("Outcomes", h2Font));
                doc.add(new Paragraph(safe(a.getOutcomes()), bodyFont));
                doc.add(new Paragraph(" "));

                if (a.getPhotos() != null && !a.getPhotos().isEmpty()) {
                    doc.add(new Paragraph("Photographic Evidence", h2Font));
                    for (int pIdx = 0; pIdx < a.getPhotos().size(); pIdx++) {
                        ReportPhotoCaptionDto ph = a.getPhotos().get(pIdx);
                        byte[] imgBytes = fetchPhotoBytesSafely(ph.getPublicUrl());
                        if (imgBytes != null) {
                            Image img = Image.getInstance(imgBytes);
                            img.scaleToFit(360, 210);
                            img.setSpacingBefore(6);
                            doc.add(img);
                        }
                        Paragraph cap = new Paragraph(
                                "Fig. " + (i + 1) + "." + (pIdx + 1) + " — " + safe(ph.getCaption()),
                                captionFont);
                        cap.setSpacingAfter(8);
                        doc.add(cap);
                    }
                }
            }

            // 6. Consolidated Outcomes, Conclusion & Signatures
            doc.newPage();
            doc.add(new Paragraph("Consolidated Outcomes", h1Font));
            doc.add(new Paragraph(content.getOverallOutcomes(), bodyFont));
            doc.add(new Paragraph(" "));
            doc.add(new Paragraph("Conclusion", h1Font));
            Paragraph concl = new Paragraph(content.getConclusion(), bodyFont);
            concl.setSpacingAfter(70);
            doc.add(concl);
            doc.add(buildPdfSignatureTable(content, bodyFont, mutedFont));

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

        try (XWPFDocument doc = new XWPFDocument();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            CTSectPr sectPr = doc.getDocument().getBody().addNewSectPr();
            XWPFHeaderFooterPolicy policy = new XWPFHeaderFooterPolicy(doc, sectPr);

            XWPFHeader header = policy.createHeader(XWPFHeaderFooterPolicy.DEFAULT);
            XWPFRun hRun = header.createParagraph().createRun();
            hRun.setText(content.getDepartmentName() + "  ·  " + content.getAcademicYear());
            hRun.setFontFamily("Calibri");
            hRun.setFontSize(9);

            XWPFFooter footer = policy.createFooter(XWPFHeaderFooterPolicy.DEFAULT);
            XWPFParagraph fPara = footer.createParagraph();
            fPara.setAlignment(ParagraphAlignment.RIGHT);
            XWPFRun fRun = fPara.createRun();
            fRun.setText("Ref: " + report.getReportCode() + " (v" + report.getCurrentVersion() + ")  |  Page ");
            fRun.setFontSize(9);
            fPara.getCTP().addNewFldSimple().setInstr("PAGE");
            XWPFRun ofRun = fPara.createRun();
            ofRun.setText(" of ");
            ofRun.setFontSize(9);
            fPara.getCTP().addNewFldSimple().setInstr("NUMPAGES");

            // Cover Page
            addHeading(doc, content.getCollegeName().toUpperCase(), 16, ParagraphAlignment.CENTER);
            addParagraph(doc, content.getDepartmentName(), 12, ParagraphAlignment.CENTER, false);
            addHeading(doc, content.getReportTitle(), 24, ParagraphAlignment.CENTER);
            addParagraph(doc, "Academic Year: " + content.getAcademicYear(), 11, ParagraphAlignment.CENTER, false);
            addParagraph(doc, "Submitted by: " + content.getPreparedBy(), 12, ParagraphAlignment.CENTER, true);
            doc.createParagraph().setPageBreak(true);

            // Certificate Page
            addHeading(doc, "CERTIFICATE", 18, ParagraphAlignment.CENTER);
            addParagraph(doc, content.getCertificateText(), 11, ParagraphAlignment.BOTH, false);
            addWordSignatures(doc, content);
            doc.createParagraph().setPageBreak(true);

            // Summary Table
            addHeading(doc, "Summary of Activities", 16, ParagraphAlignment.LEFT);
            XWPFTable table = doc.createTable();
            XWPFTableRow head = table.getRow(0);
            head.getCell(0).setText("#");
            head.addNewTableCell().setText("Date");
            head.addNewTableCell().setText("Title");
            head.addNewTableCell().setText("Type");
            head.addNewTableCell().setText("Coordinator");
            head.addNewTableCell().setText("Count");

            List<ReportActivitySectionDto> activities = content.getActivities() == null
                    ? List.of() : content.getActivities();
            for (int i = 0; i < activities.size(); i++) {
                ReportActivitySectionDto a = activities.get(i);
                XWPFTableRow row = table.createRow();
                row.getCell(0).setText(String.valueOf(i + 1));
                row.getCell(1).setText(safe(a.getDate()));
                row.getCell(2).setText(safe(a.getTitle()));
                row.getCell(3).setText(safe(a.getType()));
                row.getCell(4).setText(safe(a.getCoordinator()));
                row.getCell(5).setText(a.getParticipantCount() == null ? "0" : String.valueOf(a.getParticipantCount()));
            }

            // Activity-wise details
            for (int i = 0; i < activities.size(); i++) {
                ReportActivitySectionDto a = activities.get(i);
                doc.createParagraph().setPageBreak(true);
                addHeading(doc, (i + 1) + ". " + safe(a.getTitle()), 15, ParagraphAlignment.LEFT);
                addParagraph(doc,
                        "Date: " + safe(a.getDate()) + " | Venue: " + safe(a.getVenue())
                                + " | Participants: " + (a.getParticipantCount() == null ? 0 : a.getParticipantCount()),
                        10, ParagraphAlignment.LEFT, false);
                addHeading(doc, "Objectives", 12, ParagraphAlignment.LEFT);
                addParagraph(doc, safe(a.getObjectives()), 11, ParagraphAlignment.BOTH, false);
                addHeading(doc, "Detailed Description", 12, ParagraphAlignment.LEFT);
                addParagraph(doc, safe(a.getDescription()), 11, ParagraphAlignment.BOTH, false);
                addHeading(doc, "Outcomes", 12, ParagraphAlignment.LEFT);
                addParagraph(doc, safe(a.getOutcomes()), 11, ParagraphAlignment.BOTH, false);

                if (a.getPhotos() != null) {
                    for (int pIdx = 0; pIdx < a.getPhotos().size(); pIdx++) {
                        ReportPhotoCaptionDto ph = a.getPhotos().get(pIdx);
                        byte[] imgBytes = fetchPhotoBytesSafely(ph.getPublicUrl());
                        if (imgBytes != null) {
                            int picType = detectWordPictureType(imgBytes);
                            if (picType != -1) {
                                XWPFParagraph imgPara = doc.createParagraph();
                                imgPara.createRun().addPicture(
                                        new ByteArrayInputStream(imgBytes),
                                        picType,
                                        safe(ph.getFileName()),
                                        Units.toEMU(380),
                                        Units.toEMU(240));
                            }
                        }
                        addParagraph(doc, "Fig. " + (i + 1) + "." + (pIdx + 1) + " — " + safe(ph.getCaption()),
                                9, ParagraphAlignment.LEFT, false);
                    }
                }
            }

            // Final page
            doc.createParagraph().setPageBreak(true);
            addHeading(doc, "Consolidated Outcomes", 16, ParagraphAlignment.LEFT);
            addParagraph(doc, content.getOverallOutcomes(), 11, ParagraphAlignment.BOTH, false);
            addHeading(doc, "Conclusion", 16, ParagraphAlignment.LEFT);
            addParagraph(doc, content.getConclusion(), 11, ParagraphAlignment.BOTH, false);
            addWordSignatures(doc, content);

            doc.write(out);
            return out.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Word export failed: " + ex.getMessage(), ex);
        }
    }

    private PdfPCell bodyCell(String text, Font font) {
        PdfPCell cell = new PdfPCell(new Phrase(text == null ? "" : text, font));
        cell.setPadding(5);
        return cell;
    }

    private PdfPTable buildPdfSignatureTable(ReportContentDto content, Font bold, Font muted) {
        PdfPTable sig = new PdfPTable(2);
        sig.setWidthPercentage(100);
        sig.addCell(signatureCell(content.getCoordinatorSignatoryName(), content.getCoordinatorSignatoryTitle(), bold, muted));
        sig.addCell(signatureCell(content.getHodSignatoryName(), content.getHodSignatoryTitle(), bold, muted));
        return sig;
    }

    private PdfPCell signatureCell(String name, String title, Font bold, Font muted) {
        PdfPCell c = new PdfPCell();
        c.setBorder(Rectangle.NO_BORDER);
        Paragraph p = new Paragraph("__________________________\\n" + name + "\\n" + title, muted);
        p.setAlignment(Element.ALIGN_CENTER);
        c.addElement(p);
        return c;
    }

    private void addHeading(XWPFDocument doc, String text, int size, ParagraphAlignment align) {
        XWPFParagraph p = doc.createParagraph();
        p.setAlignment(align);
        XWPFRun r = p.createRun();
        r.setText(text);
        r.setBold(true);
        r.setFontFamily("Georgia");
        r.setFontSize(size);
        r.setColor("1E3A8A");
    }

    private void addParagraph(XWPFDocument doc, String text, int size, ParagraphAlignment align, boolean pageBreakAfter) {
        XWPFParagraph p = doc.createParagraph();
        p.setAlignment(align);
        XWPFRun r = p.createRun();
        r.setText(text == null ? "" : text);
        r.setFontFamily("Calibri");
        r.setFontSize(size);
        if (pageBreakAfter) {
            p.setSpacingAfter(200);
        }
    }

    private void addWordSignatures(XWPFDocument doc, ReportContentDto content) {
        XWPFTable sig = doc.createTable(1, 2);
        sig.getRow(0).getCell(0).setText(
                "____________________\\n" + content.getCoordinatorSignatoryName() + "\\n" + content.getCoordinatorSignatoryTitle());
        sig.getRow(0).getCell(1).setText(
                "____________________\\n" + content.getHodSignatoryName() + "\\n" + content.getHodSignatoryTitle());
    }

    private String safe(String value) {
        return value == null ? "" : value;
    }

    private int detectWordPictureType(byte[] data) {
        if (data.length < 4) {
            return -1;
        }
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
            if (url == null || url.isBlank()) {
                return null;
            }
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
            if (resp.statusCode() != 200 || resp.body().length > 4_194_304) {
                return null;
            }
            return resp.body();
        } catch (Exception ignored) {
            return null;
        }
    }

    private static class AcademicPageEvents extends PdfPageEventHelper {
        private final Report report;
        private final ReportContentDto content;
        private PdfTemplate totalPages;
        private Font hfFont;

        AcademicPageEvents(Report report, ReportContentDto content) {
            this.report = report;
            this.content = content;
        }

        @Override
        public void onOpenDocument(PdfWriter writer, Document document) {
            totalPages = writer.getDirectContent().createTemplate(30, 12);
            hfFont = FontFactory.getFont(FontFactory.HELVETICA, 8, MUTED);
        }

        @Override
        public void onEndPage(PdfWriter writer, Document document) {
            if (writer.getPageNumber() == 1) return;
            PdfContentByte cb = writer.getDirectContent();
            ColumnText.showTextAligned(
                    cb,
                    Element.ALIGN_LEFT,
                    new Phrase((content.getDepartmentName() == null ? "" : content.getDepartmentName())
                            + "  ·  " + (content.getAcademicYear() == null ? "" : content.getAcademicYear()), hfFont),
                    document.leftMargin(),
                    document.top() + 20,
                    0);
            String label = "Ref: " + report.getReportCode() + "  |  Page " + writer.getPageNumber() + " of ";
            ColumnText.showTextAligned(
                    cb,
                    Element.ALIGN_RIGHT,
                    new Phrase(label, hfFont),
                    document.right() - 18,
                    document.bottom() - 20,
                    0);
            cb.addTemplate(totalPages, document.right() - 16, document.bottom() - 20);
        }

        @Override
        public void onCloseDocument(PdfWriter writer, Document document) {
            int total = Math.max(1, writer.getPageNumber() - 1);
            ColumnText.showTextAligned(
                    totalPages,
                    Element.ALIGN_LEFT,
                    new Phrase(String.valueOf(total), hfFont),
                    0,
                    0,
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
            return objectMapper.readValue(report.getContentJson(), ReportContentDto.class);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Could not parse saved report content.", ex);
        }
    }

    @Override
    @Transactional
    public Report generateDraft(ReportGenerateDto dto, String username) {
        List<Activity> selected;
        LocalDate from = dto.getDateFrom();
        LocalDate to = dto.getDateTo();

        if ("SINGLE_ACTIVITY".equalsIgnoreCase(dto.getScopeType())) {
            Activity act = activityRepository.findByIdWithPhotos(dto.getActivityId())
                    .orElseThrow(() -> new ResourceNotFoundException("Selected activity not found."));
            selected = List.of(act);
            from = act.getActivityDate();
            to = act.getActivityDate();
        } else {
            if (from == null || to == null || from.isAfter(to)) {
                throw new IllegalArgumentException("Provide a valid start and end date range.");
            }
            LocalDate start = from;
            LocalDate end = to;
            selected = activityRepository.searchActivities("", null).stream()
                    .filter(a -> !a.getActivityDate().isBefore(start) && !a.getActivityDate().isAfter(end))
                    .sorted(Comparator.comparing(Activity::getActivityDate))
                    .toList();
            if (selected.isEmpty()) {
                throw new IllegalArgumentException("No activities found between " + start + " and " + end + ".");
            }
        }

        ReportContentDto content = buildInitialContent(selected, dto);
        String json = writeJson(content);
        String yearPrefix = dto.getAcademicYear().trim();
        yearPrefix = yearPrefix.substring(0, Math.min(4, yearPrefix.length()));
        String uniqueSuffix = UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase();
        String code = String.format("RPT-CSE-%s-%s", yearPrefix, uniqueSuffix);

        Report report = new Report(
                code,
                dto.getScopeType(),
                from,
                to,
                dto.getActivityId(),
                dto.getReportTitle().trim(),
                dto.getCollegeName().trim(),
                dto.getDepartmentName().trim(),
                dto.getAcademicYear().trim(),
                dto.getPreparedBy().trim(),
                json);
        report.addVersion(new ReportVersion(1, ReportStatus.DRAFT, username, "Initial generated draft.", json));
        return reportRepository.save(report);
    }

    @Override
    @Transactional
    public Report saveEdits(Long id, ReportContentDto incoming, String changeNote, String username) {
        Report report = findById(id);
        ReportContentDto merged = parseContent(report);

        // Merge only editable fields so activities, photos, and metadata are never wiped
        if (incoming.getReportTitle() != null && !incoming.getReportTitle().isBlank()) {
            merged.setReportTitle(incoming.getReportTitle().trim());
        }
        if (incoming.getCollegeName() != null && !incoming.getCollegeName().isBlank()) {
            merged.setCollegeName(incoming.getCollegeName().trim());
        }
        if (incoming.getDepartmentName() != null && !incoming.getDepartmentName().isBlank()) {
            merged.setDepartmentName(incoming.getDepartmentName().trim());
        }
        if (incoming.getAcademicYear() != null && !incoming.getAcademicYear().isBlank()) {
            merged.setAcademicYear(incoming.getAcademicYear().trim());
        }
        if (incoming.getPreparedBy() != null && !incoming.getPreparedBy().isBlank()) {
            merged.setPreparedBy(incoming.getPreparedBy().trim());
        }
        if (incoming.getCertificateText() != null) merged.setCertificateText(incoming.getCertificateText());
        if (incoming.getOverallOutcomes() != null) merged.setOverallOutcomes(incoming.getOverallOutcomes());
        if (incoming.getConclusion() != null) merged.setConclusion(incoming.getConclusion());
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

    private ReportContentDto buildInitialContent(List<Activity> activities, ReportGenerateDto dto) {
        int totalParticipants = activities.stream().mapToInt(Activity::getParticipantCount).sum();
        ReportContentDto content = new ReportContentDto();
        content.setReportTitle(dto.getReportTitle().trim());
        content.setCollegeName(dto.getCollegeName().trim());
        content.setDepartmentName(dto.getDepartmentName().trim());
        content.setAcademicYear(dto.getAcademicYear().trim());
        content.setPreparedBy(dto.getPreparedBy().trim());
        content.setCertificateText(String.format(
                "This is to certify that the Department Activity Report titled \\"%s\\" compiles %d documented academic activities under the %s, %s, for Academic Year %s, involving %d recorded participants.",
                dto.getReportTitle().trim(), activities.size(), dto.getDepartmentName().trim(),
                dto.getCollegeName().trim(), dto.getAcademicYear().trim(), totalParticipants));
        content.setOverallOutcomes(activities.stream()
                .map(a -> a.getTitle() + ": " + a.getOutcomes())
                .collect(Collectors.joining("\\n")));
        content.setConclusion(String.format(
                "Across %d documented activities during Academic Year %s, %d participants engaged in technical and faculty programs recorded by the department.",
                activities.size(), dto.getAcademicYear().trim(), totalParticipants));
        content.setCoordinatorSignatoryName(
                dto.getCoordinatorSignatoryName() == null || dto.getCoordinatorSignatoryName().isBlank()
                        ? activities.get(0).getCoordinator()
                        : dto.getCoordinatorSignatoryName().trim());
        content.setCoordinatorSignatoryTitle("Faculty Coordinator");
        content.setHodSignatoryName(
                dto.getHodSignatoryName() == null || dto.getHodSignatoryName().isBlank()
                        ? "Head of Department"
                        : dto.getHodSignatoryName().trim());
        content.setHodSignatoryTitle("HOD, " + dto.getDepartmentName().trim());

        List<ReportActivitySectionDto> sections = activities.stream().map(a -> {
            ReportActivitySectionDto s = new ReportActivitySectionDto();
            s.setActivityId(a.getId());
            s.setAccessionNo(a.getAccessionCode());
            s.setTitle(a.getTitle());
            s.setType(a.getType().getDisplayName());
            s.setDate(a.getActivityDate().toString());
            s.setVenue(a.getVenue());
            s.setCoordinator(a.getCoordinator());
            s.setResourcePerson(a.getResourcePerson());
            s.setParticipantCount(a.getParticipantCount());
            s.setObjectives(a.getObjectives());
            s.setDescription(a.getDescription());
            s.setOutcomes(a.getOutcomes());
            for (ActivityPhoto ph : a.getPhotos()) {
                ReportPhotoCaptionDto pc = new ReportPhotoCaptionDto();
                pc.setPhotoId(ph.getId());
                pc.setFileName(ph.getOriginalFilename());
                pc.setPublicUrl(ph.getPublicUrl());
                pc.setCaption(ph.getOriginalFilename());
                s.getPhotos().add(pc);
            }
            return s;
        }).toList();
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
        model.addAttribute("reports", reportService.findAll());
        model.addAttribute("generateForm", new ReportGenerateDto());
        model.addAttribute("activities", activityService.search("", null));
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
        <h2>Generate New Draft Report</h2>
        <div class="form-row-3">
            <div class="field">
                <label>Scope</label>
                <select th:field="*{scopeType}">
                    <option value="DATE_RANGE">Date Range</option>
                    <option value="SINGLE_ACTIVITY">Single Activity</option>
                </select>
            </div>
            <div class="field">
                <label>From Date</label>
                <input type="date" th:field="*{dateFrom}" />
            </div>
            <div class="field">
                <label>To Date</label>
                <input type="date" th:field="*{dateTo}" />
            </div>
        </div>
        <div class="field">
            <label>Single Activity (used when Scope = Single Activity)</label>
            <select th:field="*{activityId}">
                <option value="">Choose activity...</option>
                <option th:each="a : \${activities}" th:value="\${a.id}" th:text="\${a.activityDate} + ' — ' + \${a.title}"></option>
            </select>
        </div>
        <div class="form-row-2">
            <div class="field">
                <label>Report Title *</label>
                <input type="text" th:field="*{reportTitle}" required />
            </div>
            <div class="field">
                <label>Academic Year *</label>
                <input type="text" th:field="*{academicYear}" placeholder="2026-27" required />
            </div>
            <div class="field">
                <label>College Name *</label>
                <input type="text" th:field="*{collegeName}" required />
            </div>
            <div class="field">
                <label>Department Name *</label>
                <input type="text" th:field="*{departmentName}" required />
            </div>
            <div class="field">
                <label>Prepared By *</label>
                <input type="text" th:field="*{preparedBy}" required />
            </div>
            <div class="field">
                <label>HOD Signatory Name</label>
                <input type="text" th:field="*{hodSignatoryName}" />
            </div>
        </div>
        <button type="submit" class="btn-primary">Generate DRAFT</button>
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
        <div class="form-row-2">
            <div class="field"><label>Report Title</label><input th:field="*{reportTitle}" /></div>
            <div class="field"><label>Academic Year</label><input th:field="*{academicYear}" /></div>
            <div class="field"><label>College</label><input th:field="*{collegeName}" /></div>
            <div class="field"><label>Department</label><input th:field="*{departmentName}" /></div>
            <div class="field"><label>Prepared By</label><input th:field="*{preparedBy}" /></div>
        </div>
        <div class="field">
            <label>Certificate Text</label>
            <textarea rows="3" th:field="*{certificateText}" data-ai-target="certificateText"></textarea>
            <button type="button" class="text-link" onclick="draftWithAi('Certificate', 'certificateText')">Draft with AI (Gemini)</button>
        </div>

        <div th:each="act, iter : *{activities}" class="paper-panel" style="padding:1rem;margin:0.5rem 0;border:1px solid var(--border)">
            <h3 th:text="'Activity ' + \${iter.index + 1} + ': ' + \${act.title}">Activity</h3>
            <p class="muted" th:text="\${act.date} + ' · ' + \${act.venue} + ' · ' + \${act.participantCount} + ' participants'"></p>
            <div class="field">
                <label>Objectives</label>
                <textarea rows="2" th:field="*{activities[__\${iter.index}__].objectives}"></textarea>
            </div>
            <div class="field">
                <label>Detailed Description</label>
                <textarea rows="3" th:field="*{activities[__\${iter.index}__].description}"></textarea>
            </div>
            <div class="field">
                <label>Outcomes</label>
                <textarea rows="2" th:field="*{activities[__\${iter.index}__].outcomes}"></textarea>
            </div>
            <div th:each="ph, pIter : *{activities[__\${iter.index}__].photos}" class="field">
                <label th:text="'Photo Caption ' + \${pIter.index + 1} + ' (' + \${ph.fileName} + ')'">Caption</label>
                <input type="text" th:field="*{activities[__\${iter.index}__].photos[__\${pIter.index}__].caption}" />
            </div>
        </div>

        <div class="field">
            <label>Consolidated Outcomes</label>
            <textarea rows="4" th:field="*{overallOutcomes}" data-ai-target="overallOutcomes"></textarea>
            <button type="button" class="text-link" onclick="draftWithAi('Consolidated Outcomes', 'overallOutcomes')">Draft with AI (Gemini)</button>
        </div>
        <div class="field">
            <label>Conclusion</label>
            <textarea rows="3" th:field="*{conclusion}" data-ai-target="conclusion"></textarea>
            <button type="button" class="text-link" onclick="draftWithAi('Conclusion', 'conclusion')">Draft with AI (Gemini)</button>
        </div>
        <div class="form-row-2">
            <div class="field"><label>Coordinator Name</label><input th:field="*{coordinatorSignatoryName}" /></div>
            <div class="field"><label>Coordinator Title</label><input th:field="*{coordinatorSignatoryTitle}" /></div>
            <div class="field"><label>HOD Name</label><input th:field="*{hodSignatoryName}" /></div>
            <div class="field"><label>HOD Title</label><input th:field="*{hodSignatoryTitle}" /></div>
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
