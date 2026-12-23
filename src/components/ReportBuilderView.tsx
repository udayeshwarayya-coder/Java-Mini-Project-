import React, { useCallback, useEffect, useState } from 'react';
import {
  FileDown,
  FileText,
  History,
  CheckCircle2,
  Send,
  Save,
  Sparkles,
  RotateCcw,
  Lock,
  Plus,
} from 'lucide-react';
import {
  COLLEGE_NAME_FULL,
  DEFAULT_ACADEMIC_YEAR,
  DEFAULT_DEPARTMENT_NAME,
  DEFAULT_HOD_NAME,
  PRINCIPAL_NAME,
  REPORT_STATUS_LABELS,
  VTU_UNIVERSITY_FULL,
  type Activity,
  type DepartmentReport,
  type ReportContent,
  type ReportScopeType,
} from '../types';
import { ReportDocumentPreview } from './ReportDocumentPreview';

interface ReportBuilderViewProps {
  activities: Activity[];
  authToken: string | null;
  isAdmin: boolean;
  onRequireAuth: () => void;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

interface AiDraftTarget {
  sectionName: string;
  factsContext: string;
  apply: (text: string) => void;
}

export const ReportBuilderView: React.FC<ReportBuilderViewProps> = ({
  activities,
  authToken,
  isAdmin,
  onRequireAuth,
  onNotify,
}) => {
  const [reports, setReports] = useState<DepartmentReport[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftContent, setDraftContent] = useState<ReportContent | null>(null);
  const [mode, setMode] = useState<'preview' | 'edit' | 'history'>('preview');
  const [changeNote, setChangeNote] = useState('');
  const [approverName, setApproverName] = useState(DEFAULT_HOD_NAME);
  const [busy, setBusy] = useState(false);

  // Department report generator state (VTU / BLDEACET locked; Dept & HOD editable)
  const [showGenerator, setShowGenerator] = useState(false);
  const [scopeType, setScopeType] = useState<ReportScopeType>('DATE_RANGE');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [singleActivityId, setSingleActivityId] = useState(activities[0]?.id ?? '');
  const [reportTitle, setReportTitle] = useState('Department Activity Report');
  const [reportSubtitle, setReportSubtitle] = useState('');
  const [departmentName, setDepartmentName] = useState(DEFAULT_DEPARTMENT_NAME);
  const [hodSignatoryName, setHodSignatoryName] = useState(DEFAULT_HOD_NAME);
  const [academicYear, setAcademicYear] = useState(DEFAULT_ACADEMIC_YEAR);
  const [preparedBy, setPreparedBy] = useState('');
  const [coordinatorSignatoryName, setCoordinatorSignatoryName] = useState('');

  // Optional "Draft with AI" modal
  const [aiTarget, setAiTarget] = useState<AiDraftTarget | null>(null);
  const [aiNotes, setAiNotes] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const fetchReports = useCallback(async () => {
    try {
      const response = await fetch('/api/reports');
      if (!response.ok) return;
      const data = (await response.json()) as { reports: DepartmentReport[] };
      setReports(data.reports);
      setSelectedId((curr) => curr ?? data.reports[0]?.id ?? null);
    } catch {
      // Transient load issue handled silently on initial fetch
    }
  }, []);

  useEffect(() => {
    void fetchReports();
  }, [fetchReports]);

  useEffect(() => {
    if (activities.length === 0) return;
    if (!singleActivityId && activities[0]?.id) {
      setSingleActivityId(activities[0].id);
    }
    if (!dateFrom || !dateTo) {
      const sorted = [...activities].map((a) => a.date).sort();
      if (!dateFrom) setDateFrom(sorted[0]);
      if (!dateTo) setDateTo(sorted[sorted.length - 1]);
    }
    if (!coordinatorSignatoryName && activities[0]?.coordinator) {
      setCoordinatorSignatoryName(activities[0].coordinator);
    }
  }, [activities, singleActivityId, dateFrom, dateTo, coordinatorSignatoryName]);

  const activeReport = reports.find((r) => r.id === selectedId) ?? null;

  useEffect(() => {
    if (activeReport) {
      setDraftContent(JSON.parse(JSON.stringify(activeReport.content)) as ReportContent);
      setApproverName(activeReport.content.hodSignatoryName || DEFAULT_HOD_NAME);
    } else {
      setDraftContent(null);
    }
  }, [activeReport]);

  const updateField = <K extends keyof ReportContent>(key: K, value: ReportContent[K]) => {
    setDraftContent((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const updateActivityField = (
    idx: number,
    key: 'objectives' | 'description' | 'outcomes',
    value: string
  ) => {
    setDraftContent((prev) => {
      if (!prev) return prev;
      const nextActs = [...prev.activities];
      nextActs[idx] = { ...nextActs[idx], [key]: value };
      return { ...prev, activities: nextActs };
    });
  };

  const updatePhotoCaption = (actIdx: number, photoIdx: number, caption: string) => {
    setDraftContent((prev) => {
      if (!prev) return prev;
      const nextActs = [...prev.activities];
      const nextPhotos = [...nextActs[actIdx].photos];
      nextPhotos[photoIdx] = { ...nextPhotos[photoIdx], caption };
      nextActs[actIdx] = { ...nextActs[actIdx], photos: nextPhotos };
      return { ...prev, activities: nextActs };
    });
  };

  const handleSelectActivity = (id: string) => {
    setSingleActivityId(id);
    const chosen = activities.find((a) => a.id === id);
    if (chosen) {
      setReportTitle(chosen.title);
      setCoordinatorSignatoryName(chosen.coordinator);
    }
  };

  const handleGenerate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isAdmin || !authToken) {
      onRequireAuth();
      return;
    }
    if (scopeType === 'SINGLE_ACTIVITY' && !singleActivityId) {
      onNotify('error', 'Select an activity to include in the report.');
      return;
    }
    if (scopeType === 'DATE_RANGE' && (!dateFrom || !dateTo || dateFrom > dateTo)) {
      onNotify('error', 'Provide a valid start and end date range.');
      return;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/reports/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          scopeType,
          dateFrom: scopeType === 'DATE_RANGE' ? dateFrom : null,
          dateTo: scopeType === 'DATE_RANGE' ? dateTo : null,
          activityId: scopeType === 'SINGLE_ACTIVITY' ? singleActivityId : null,
          reportTitle,
          reportSubtitle,
          departmentName,
          hodSignatoryName,
          academicYear,
          preparedBy,
          coordinatorSignatoryName,
        }),
      });
      const data = (await response.json()) as { report?: DepartmentReport; error?: string };
      if (!response.ok || !data.report) {
        onNotify('error', data.error || 'Could not generate draft report.');
        return;
      }
      setReports((prev) => [data.report!, ...prev]);
      setSelectedId(data.report.id);
      setShowGenerator(false);
      setMode('preview');
      onNotify('success', `Generated Department Report ${data.report.reportCode} (v1).`);
    } catch {
      onNotify('error', 'Network error while generating draft report.');
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async () => {
    if (!activeReport || !draftContent) return;
    if (!isAdmin || !authToken) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/reports/${encodeURIComponent(activeReport.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          content: draftContent,
          changeNote: changeNote.trim() || 'Edited report sections.',
        }),
      });
      const data = (await response.json()) as { report?: DepartmentReport; error?: string };
      if (!response.ok || !data.report) {
        onNotify('error', data.error || 'Could not save report edits.');
        return;
      }
      setReports((prev) => prev.map((r) => (r.id === data.report!.id ? data.report! : r)));
      setChangeNote('');
      onNotify('success', `Saved version v${data.report.currentVersion} (${data.report.status}).`);
    } catch {
      onNotify('error', 'Network error while saving edits.');
    } finally {
      setBusy(false);
    }
  };

  const handleTransition = async (action: 'submit-review' | 'approve') => {
    if (!activeReport) return;
    if (!isAdmin || !authToken) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(
        `/api/reports/${encodeURIComponent(activeReport.id)}/${action}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ approverName }),
        }
      );
      const data = (await response.json()) as { report?: DepartmentReport; error?: string };
      if (!response.ok || !data.report) {
        onNotify('error', data.error || 'Workflow transition failed.');
        return;
      }
      setReports((prev) => prev.map((r) => (r.id === data.report!.id ? data.report! : r)));
      onNotify(
        'success',
        action === 'approve'
          ? `Report ${data.report.reportCode} approved as FINAL. PDF & Word export unlocked.`
          : `Report ${data.report.reportCode} moved to UNDER_REVIEW.`
      );
    } catch {
      onNotify('error', 'Network error during status transition.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (versionNumber: number) => {
    if (!activeReport) return;
    if (!isAdmin || !authToken) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(
        `/api/reports/${encodeURIComponent(activeReport.id)}/restore/${versionNumber}`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );
      const data = (await response.json()) as { report?: DepartmentReport; error?: string };
      if (!response.ok || !data.report) {
        onNotify('error', data.error || 'Could not restore version.');
        return;
      }
      setReports((prev) => prev.map((r) => (r.id === data.report!.id ? data.report! : r)));
      setMode('preview');
      onNotify(
        'success',
        `Restored v${versionNumber} as new DRAFT (v${data.report.currentVersion}).`
      );
    } catch {
      onNotify('error', 'Network error while restoring version.');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async (format: 'pdf' | 'docx') => {
    if (!activeReport) return;
    if (activeReport.status !== 'FINAL') {
      onNotify('error', 'Approve the report as FINAL before downloading PDF or Word.');
      return;
    }
    try {
      const response = await fetch(
        `/api/reports/${encodeURIComponent(activeReport.id)}/export/${format}`
      );
      if (!response.ok) {
        const err = (await response.json().catch(() => ({}))) as { error?: string };
        onNotify('error', err.error || `Could not export ${format.toUpperCase()}.`);
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${activeReport.reportCode}-v${activeReport.currentVersion}.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      onNotify('success', `Downloaded ${anchor.download}.`);
    } catch {
      onNotify('error', `Failed to download ${format.toUpperCase()} file.`);
    }
  };

  const openAiDraft = (target: AiDraftTarget, initialNotes: string) => {
    if (!isAdmin || !authToken) {
      onRequireAuth();
      return;
    }
    setAiTarget(target);
    setAiNotes(initialNotes);
    setAiError('');
  };

  const handleRunAiDraft = async () => {
    if (!aiTarget || !authToken) return;
    setAiError('');
    setAiLoading(true);
    try {
      const response = await fetch('/api/reports/draft-ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          sectionName: aiTarget.sectionName,
          notes: aiNotes,
          factsContext: aiTarget.factsContext,
        }),
      });
      const data = (await response.json()) as { draft?: string; error?: string };
      if (!response.ok || !data.draft) {
        setAiError(data.error || 'Could not draft text with Gemini API.');
        return;
      }
      aiTarget.apply(data.draft);
      setAiTarget(null);
      onNotify('success', `Drafted "${aiTarget.sectionName}" from your facts. Review before saving.`);
    } catch {
      setAiError('Network error calling Gemini drafting route.');
    } finally {
      setAiLoading(false);
    }
  };

  const inputClass =
    'mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#F8F6F1] px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20';
  const lockedClass =
    'mt-1 w-full rounded-lg border border-[#E2DDD3] bg-[#F1EDE5] px-3 py-2 text-xs text-[#57534E] cursor-not-allowed';

  const statusTone = (status: DepartmentReport['status']) => {
    if (status === 'FINAL') return 'text-[#15803D]';
    if (status === 'UNDER_REVIEW') return 'text-[#B45309]';
    return 'text-[#1E3A8A]';
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD3] pb-6">
        <div>
          <p className="text-xs font-medium text-[#78716C]">
            VTU / BLDEACET Report Format · Draft → Review → Final Export
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1C1917]">
            Department Report Builder
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-[#57534E]">
            Generate department activity reports for a chosen date range or a single activity using
            the VTU &amp; BLDEACET bordered serif layout (Cover, Certificate, Acknowledgement,
            Index, Abstract, Summary Table, Activity Details, Photos, Outcomes, Conclusion).
            College, VTU, and Principal stay fixed while Department and HOD Name are editable.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!isAdmin) {
              onRequireAuth();
              return;
            }
            setShowGenerator((prev) => !prev);
          }}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172E6E]"
        >
          <Plus className="h-4 w-4" />
          {showGenerator ? 'Hide Generator' : 'New Department Report'}
        </button>
      </div>

      {/* Fixed Institutional Strip */}
      <div className="grid gap-3 rounded-xl border border-[#E2DDD3] bg-[#F1EDE5]/60 p-4 text-xs md:grid-cols-3">
        <div>
          <p className="font-semibold text-[#1C1917]">University (Fixed)</p>
          <p className="mt-0.5 text-[#57534E]">{VTU_UNIVERSITY_FULL}</p>
        </div>
        <div>
          <p className="font-semibold text-[#1C1917]">College Name (Fixed)</p>
          <p className="mt-0.5 text-[#57534E]">{COLLEGE_NAME_FULL}</p>
        </div>
        <div>
          <p className="font-semibold text-[#1C1917]">Principal (Fixed)</p>
          <p className="mt-0.5 text-[#57534E]">{PRINCIPAL_NAME}</p>
        </div>
      </div>

      {/* Generate New Individual Draft Panel */}
      {showGenerator && (
        <form
          onSubmit={handleGenerate}
          className="space-y-4 rounded-xl border border-[#D6CEBE] bg-white p-6"
        >
          <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
            Generate Department Activity Report Draft
          </h3>

          {activities.length === 0 ? (
            <p className="rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] px-4 py-3 text-sm text-[#57534E]">
              No activities exist yet. Open the <strong>Activities</strong> tab to add one or more
              activities first, then come back here to generate a formatted report.
            </p>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">Report Scope *</label>
                  <select
                    value={scopeType}
                    onChange={(e) => setScopeType(e.target.value as ReportScopeType)}
                    className={inputClass}
                  >
                    <option value="DATE_RANGE">Date Range (Multiple Activities)</option>
                    <option value="SINGLE_ACTIVITY">Single Activity</option>
                  </select>
                </div>

                {scopeType === 'DATE_RANGE' ? (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917]">
                        From Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917]">
                        To Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </>
                ) : (
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-[#1C1917]">
                      Select Activity *
                    </label>
                    <select
                      required
                      value={singleActivityId}
                      onChange={(e) => handleSelectActivity(e.target.value)}
                      className={inputClass}
                    >
                      {activities.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.date} — {a.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">
                    Report Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={reportTitle}
                    onChange={(e) => setReportTitle(e.target.value)}
                    placeholder="e.g., Department Activity Report"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">
                    Subtitle (optional)
                  </label>
                  <input
                    type="text"
                    value={reportSubtitle}
                    onChange={(e) => setReportSubtitle(e.target.value)}
                    placeholder="e.g., Odd Semester / Academic Review"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">
                    Department Name (Editable) *
                  </label>
                  <input
                    type="text"
                    required
                    value={departmentName}
                    onChange={(e) => setDepartmentName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">
                    HOD Name (Editable) *
                  </label>
                  <input
                    type="text"
                    required
                    value={hodSignatoryName}
                    onChange={(e) => setHodSignatoryName(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">
                    Prepared By *
                  </label>
                  <input
                    type="text"
                    required
                    value={preparedBy}
                    onChange={(e) => setPreparedBy(e.target.value)}
                    placeholder="Coordinator / committee name"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">
                    Faculty Coordinator *
                  </label>
                  <input
                    type="text"
                    required
                    value={coordinatorSignatoryName}
                    onChange={(e) => setCoordinatorSignatoryName(e.target.value)}
                    placeholder="Faculty coordinator name"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1C1917]">
                    Academic Year *
                  </label>
                  <input
                    type="text"
                    required
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    placeholder="2026 – 2027"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowGenerator(false)}
                  className="rounded-lg border border-[#D6CEBE] px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#F1EDE5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[#1E3A8A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#172E6E] disabled:opacity-60"
                >
                  {busy ? 'Generating...' : 'Create DRAFT Report'}
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {/* Workspace Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Saved Reports List */}
        <aside className="space-y-3 lg:col-span-4">
          <p className="text-xs font-medium text-[#78716C]">
            Saved Reports ({reports.length})
          </p>
          {reports.length === 0 ? (
            <div className="rounded-xl border border-[#E2DDD3] bg-white p-5 text-xs leading-relaxed text-[#57534E]">
              No reports created yet. Add activities, then click{' '}
              <strong>New Department Report</strong> to generate your first formatted VTU report.
            </div>
          ) : (
            <div className="space-y-2.5">
              {reports.map((rep) => {
                const selected = rep.id === selectedId;
                return (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => setSelectedId(rep.id)}
                    className={`w-full rounded-xl border p-4 text-left transition-colors ${
                      selected
                        ? 'border-[#1E3A8A] bg-white shadow-sm'
                        : 'border-[#E2DDD3] bg-[#F8F6F1] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono tabular-nums text-[#78716C]">
                        {rep.reportCode}
                      </span>
                      <span className={`font-semibold ${statusTone(rep.status)}`}>
                        {REPORT_STATUS_LABELS[rep.status]}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-serif text-base font-semibold leading-snug text-[#1C1917]">
                      {rep.content.reportTitle}
                    </h3>
                    <p className="mt-2 font-mono text-[11px] tabular-nums text-[#78716C]">
                      v{rep.currentVersion} · {rep.content.departmentName} · {rep.dateFrom}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Active Report Review Workspace */}
        <div className="space-y-5 lg:col-span-8">
          {!activeReport || !draftContent ? (
            <div className="rounded-xl border border-[#E2DDD3] bg-white p-12 text-center text-sm text-[#57534E]">
              No report selected yet. Generate a department report to preview, edit, approve, and
              export it as PDF or Word.
            </div>
          ) : (
            <>
              {/* Review Workflow Toolbar */}
              <div className="space-y-4 rounded-xl border border-[#E2DDD3] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#78716C]">
                      <span className="font-mono tabular-nums">{activeReport.reportCode}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">v{activeReport.currentVersion}</span>
                      <span aria-hidden="true"> · </span>
                      <span className={`font-semibold ${statusTone(activeReport.status)}`}>
                        {activeReport.status}
                      </span>
                    </p>
                    <h3 className="mt-0.5 font-serif text-xl font-semibold text-[#1C1917]">
                      {activeReport.content.reportTitle}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg bg-[#F1EDE5] p-1">
                    {(['preview', 'edit', 'history'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setMode(tab)}
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                          mode === tab
                            ? 'bg-white text-[#1C1917] shadow-sm'
                            : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {tab === 'history' && <History className="h-3.5 w-3.5" />}
                        {tab === 'preview'
                          ? 'Preview'
                          : tab === 'edit'
                            ? 'Edit Sections'
                            : `Versions (${activeReport.versions.length})`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Action row */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2DDD3] pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {activeReport.status === 'DRAFT' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleTransition('submit-review')}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D6CEBE] bg-[#F8F6F1] px-3.5 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#EBE6DF] disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Submit for Review
                      </button>
                    )}
                    {activeReport.status === 'UNDER_REVIEW' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={approverName}
                          onChange={(e) => setApproverName(e.target.value)}
                          placeholder="Approver name (HOD)"
                          aria-label="Approver name"
                          className="w-48 rounded-lg border border-[#D6CEBE] bg-[#F8F6F1] px-3 py-1.5 text-xs text-[#1C1917]"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleTransition('approve')}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#15803D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve Final
                        </button>
                      </div>
                    )}
                    {activeReport.status === 'FINAL' && activeReport.approvedBy && (
                      <span className="text-xs text-[#15803D]">
                        Approved by {activeReport.approvedBy}
                      </span>
                    )}
                  </div>

                  {/* Export Buttons strictly locked until FINAL */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={activeReport.status !== 'FINAL'}
                      onClick={() => void handleExport('pdf')}
                      title={
                        activeReport.status !== 'FINAL'
                          ? 'Approve report as FINAL to unlock PDF download'
                          : 'Download Final PDF'
                      }
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172E6E] disabled:cursor-not-allowed disabled:bg-[#A8A29E]"
                    >
                      {activeReport.status === 'FINAL' ? (
                        <FileDown className="h-3.5 w-3.5" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" />
                      )}
                      Download PDF
                    </button>
                    <button
                      type="button"
                      disabled={activeReport.status !== 'FINAL'}
                      onClick={() => void handleExport('docx')}
                      title={
                        activeReport.status !== 'FINAL'
                          ? 'Approve report as FINAL to unlock Word download'
                          : 'Download Final Word (.docx)'
                      }
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#F1EDE5] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {activeReport.status === 'FINAL' ? (
                        <FileText className="h-3.5 w-3.5" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" />
                      )}
                      Download Word
                    </button>
                  </div>
                </div>

                {activeReport.status !== 'FINAL' && (
                  <p className="text-xs text-[#78716C]">
                    Final PDF and Word downloads stay locked while status is{' '}
                    <span className="font-semibold text-[#1C1917]">{activeReport.status}</span>.
                    Complete the review flow (Submit for Review → Approve Final) to unlock export.
                  </p>
                )}
              </div>

              {/* PREVIEW MODE */}
              {mode === 'preview' && (
                <ReportDocumentPreview report={activeReport} content={draftContent} />
              )}

              {/* EDIT SECTIONS MODE */}
              {mode === 'edit' && (
                <div className="space-y-6 rounded-xl border border-[#E2DDD3] bg-white p-6">
                  {/* Locked Institutional Identity */}
                  <div className="grid gap-3 md:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-[#78716C]">
                        University (Locked)
                      </label>
                      <input type="text" readOnly value={VTU_UNIVERSITY_FULL} className={lockedClass} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#78716C]">
                        College Name (Locked)
                      </label>
                      <input type="text" readOnly value={COLLEGE_NAME_FULL} className={lockedClass} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#78716C]">
                        Principal (Locked)
                      </label>
                      <input type="text" readOnly value={PRINCIPAL_NAME} className={lockedClass} />
                    </div>
                  </div>

                  {/* Editable Cover, Department & HOD */}
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Report Title
                      </label>
                      <input
                        type="text"
                        value={draftContent.reportTitle}
                        onChange={(e) => updateField('reportTitle', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Subtitle / Subject Code
                      </label>
                      <input
                        type="text"
                        value={draftContent.reportSubtitle || ''}
                        onChange={(e) => updateField('reportSubtitle', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Department Name (Editable)
                      </label>
                      <input
                        type="text"
                        value={draftContent.departmentName}
                        onChange={(e) => updateField('departmentName', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917]">
                        HOD Name (Editable)
                      </label>
                      <input
                        type="text"
                        value={draftContent.hodSignatoryName}
                        onChange={(e) => updateField('hodSignatoryName', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Prepared By
                      </label>
                      <input
                        type="text"
                        value={draftContent.preparedBy}
                        onChange={(e) => updateField('preparedBy', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Faculty Coordinator
                      </label>
                      <input
                        type="text"
                        value={draftContent.coordinatorSignatoryName}
                        onChange={(e) => updateField('coordinatorSignatoryName', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Academic Year
                      </label>
                      <input
                        type="text"
                        value={draftContent.academicYear}
                        onChange={(e) => updateField('academicYear', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1C1917]">
                        Coordinator Title
                      </label>
                      <input
                        type="text"
                        value={draftContent.coordinatorSignatoryTitle}
                        onChange={(e) => updateField('coordinatorSignatoryTitle', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  {/* Certificate */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-[#1C1917]">
                        Certificate Page Text
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          openAiDraft(
                            {
                              sectionName: 'Certificate',
                              factsContext: `College: ${COLLEGE_NAME_FULL}; Department: ${draftContent.departmentName}; HOD: ${draftContent.hodSignatoryName}; Academic Year: ${draftContent.academicYear}; Submitted by: ${draftContent.preparedBy}`,
                              apply: (text) => updateField('certificateText', text),
                            },
                            draftContent.certificateText
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Draft with AI
                      </button>
                    </div>
                    <textarea
                      rows={4}
                      value={draftContent.certificateText}
                      onChange={(e) => updateField('certificateText', e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  {/* Acknowledgement */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-[#1C1917]">
                        Acknowledgement Page Text
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          openAiDraft(
                            {
                              sectionName: 'Acknowledgement',
                              factsContext: `Faculty Guide: ${draftContent.coordinatorSignatoryName}; HOD: ${draftContent.hodSignatoryName}; Department: ${draftContent.departmentName}; Principal: ${PRINCIPAL_NAME}; College: ${COLLEGE_NAME_FULL}`,
                              apply: (text) => updateField('acknowledgementText', text),
                            },
                            draftContent.acknowledgementText || ''
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Draft with AI
                      </button>
                    </div>
                    <textarea
                      rows={5}
                      value={draftContent.acknowledgementText || ''}
                      onChange={(e) => updateField('acknowledgementText', e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  {/* Abstract */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-[#1C1917]">1. Abstract</label>
                      <button
                        type="button"
                        onClick={() =>
                          openAiDraft(
                            {
                              sectionName: 'Abstract',
                              factsContext: draftContent.activities[0]
                                ? `Title: ${draftContent.activities[0].title}; Date: ${draftContent.activities[0].date}; Venue: ${draftContent.activities[0].venue}; Participants: ${draftContent.activities[0].participantCount}`
                                : '',
                              apply: (text) => updateField('abstractText', text),
                            },
                            draftContent.abstractText || ''
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Draft with AI
                      </button>
                    </div>
                    <textarea
                      rows={4}
                      value={draftContent.abstractText || ''}
                      onChange={(e) => updateField('abstractText', e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  {/* Activity Details & Photo Captions */}
                  {draftContent.activities.map((act, idx) => (
                    <div
                      key={act.activityId}
                      className="space-y-4 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] p-5"
                    >
                      <p className="font-serif text-base font-semibold text-[#1C1917]">
                        Activity Sections: {act.title}
                      </p>

                      {(['objectives', 'description', 'outcomes'] as const).map((fieldKey) => (
                        <div key={fieldKey}>
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-xs font-medium capitalize text-[#1C1917]">
                              {fieldKey}
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                openAiDraft(
                                  {
                                    sectionName: `${act.title} — ${fieldKey}`,
                                    factsContext: `Title: ${act.title}; Date: ${act.date}; Venue: ${act.venue}; Participants: ${act.participantCount}; Coordinator: ${act.coordinator}; Resource Person: ${act.resourcePerson}`,
                                    apply: (text) => updateActivityField(idx, fieldKey, text),
                                  },
                                  act[fieldKey]
                                )
                              }
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Draft with AI
                            </button>
                          </div>
                          <textarea
                            rows={fieldKey === 'description' ? 4 : 2}
                            value={act[fieldKey]}
                            onChange={(e) => updateActivityField(idx, fieldKey, e.target.value)}
                            className={inputClass}
                          />
                        </div>
                      ))}

                      {act.photos.length > 0 && (
                        <div className="space-y-2 pt-1">
                          <p className="text-xs font-medium text-[#1C1917]">Photo Captions</p>
                          {act.photos.map((ph, pIdx) => (
                            <div key={ph.id} className="flex items-center gap-3">
                              <img
                                src={ph.url}
                                alt={ph.fileName}
                                className="h-10 w-14 shrink-0 rounded object-cover"
                              />
                              <input
                                type="text"
                                value={ph.caption}
                                onChange={(e) => updatePhotoCaption(idx, pIdx, e.target.value)}
                                className="w-full rounded-lg border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs text-[#1C1917]"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Outcomes, Conclusion & References */}
                  <div>
                    <label className="text-xs font-medium text-[#1C1917]">Outcomes Summary</label>
                    <textarea
                      rows={3}
                      value={draftContent.overallOutcomes}
                      onChange={(e) => updateField('overallOutcomes', e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-[#1C1917]">Conclusion</label>
                      <button
                        type="button"
                        onClick={() =>
                          openAiDraft(
                            {
                              sectionName: 'Conclusion',
                              factsContext: `Department: ${draftContent.departmentName}; Academic year: ${draftContent.academicYear}`,
                              apply: (text) => updateField('conclusion', text),
                            },
                            draftContent.conclusion
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Draft with AI
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={draftContent.conclusion}
                      onChange={(e) => updateField('conclusion', e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-[#1C1917]">
                      References (optional)
                    </label>
                    <textarea
                      rows={3}
                      value={draftContent.referencesText || ''}
                      onChange={(e) => updateField('referencesText', e.target.value)}
                      placeholder="List reference links or books, one per line..."
                      className={inputClass}
                    />
                  </div>

                  {/* Save Bar */}
                  <div className="flex flex-wrap items-center gap-3 border-t border-[#E2DDD3] pt-4">
                    <input
                      type="text"
                      value={changeNote}
                      onChange={(e) => setChangeNote(e.target.value)}
                      placeholder="Short note describing what you changed (saved in version history)..."
                      className="flex-1 rounded-lg border border-[#D6CEBE] bg-[#F8F6F1] px-3.5 py-2 text-xs text-[#1C1917]"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSave()}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172E6E] disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save New Version
                    </button>
                  </div>
                </div>
              )}

              {/* VERSION HISTORY MODE */}
              {mode === 'history' && (
                <div className="space-y-3 rounded-xl border border-[#E2DDD3] bg-white p-6">
                  <h4 className="font-serif text-lg font-semibold text-[#1C1917]">
                    Version History
                  </h4>
                  <p className="text-xs text-[#57534E]">
                    Every save, review submission, approval, and restore creates an immutable
                    snapshot. Restoring creates a new Draft version without deleting history.
                  </p>
                  <div className="divide-y divide-[#E2DDD3] pt-2">
                    {activeReport.versions.map((ver) => (
                      <div
                        key={ver.versionNumber}
                        className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                      >
                        <div>
                          <p className="text-sm font-medium text-[#1C1917]">
                            <span className="font-mono tabular-nums">v{ver.versionNumber}</span>
                            <span aria-hidden="true"> · </span>
                            <span className={statusTone(ver.statusAtSave)}>
                              {REPORT_STATUS_LABELS[ver.statusAtSave]}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span className="text-xs font-normal text-[#78716C]">
                              {ver.savedBy} · {new Date(ver.savedAt).toLocaleString()}
                            </span>
                          </p>
                          <p className="mt-0.5 text-xs text-[#57534E]">{ver.changeNote}</p>
                        </div>
                        {ver.versionNumber !== activeReport.currentVersion && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRestore(ver.versionNumber)}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D6CEBE] px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F1EDE5] disabled:opacity-60"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Restore
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Optional "Draft with AI" Modal */}
      {aiTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-draft-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E2DDD3] bg-white p-6 shadow-2xl">
            <h3 id="ai-draft-title" className="font-serif text-xl font-semibold text-[#1C1917]">
              Draft with AI
            </h3>
            <p className="mt-1 text-xs text-[#57534E]">
              Section:{' '}
              <span className="font-semibold text-[#1C1917]">{aiTarget.sectionName}</span>. Enter
              short bullet notes below. Only facts you provide will be used — nothing is invented.
            </p>

            {aiError && (
              <div className="mt-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]">
                {aiError}
              </div>
            )}

            <textarea
              rows={5}
              value={aiNotes}
              onChange={(e) => setAiNotes(e.target.value)}
              placeholder="Enter brief factual notes to rewrite formally..."
              className="mt-4 w-full rounded-lg border border-[#D6CEBE] bg-[#F8F6F1] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20"
            />

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setAiTarget(null)}
                className="rounded-lg border border-[#D6CEBE] px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#F1EDE5]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void handleRunAiDraft()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#172E6E] disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {aiLoading ? 'Drafting...' : 'Rewrite Formally'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
