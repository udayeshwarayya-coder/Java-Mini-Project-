import React from 'react';
import {
  ACTIVITY_TYPE_LABELS,
  BLDEA_LOGO_URL,
  COLLEGE_NAME_FULL,
  COLLEGE_NAME_SHORT,
  DEFAULT_DEPARTMENT_NAME,
  DEFAULT_HOD_NAME,
  PRINCIPAL_NAME,
  VTU_LOGO_URL,
  VTU_UNIVERSITY_LINE_1,
  VTU_UNIVERSITY_LINE_2,
  type DepartmentReport,
  type ReportContent,
} from '../types';

interface ReportDocumentPreviewProps {
  report: DepartmentReport;
  content: ReportContent;
}

export const ReportDocumentPreview: React.FC<ReportDocumentPreviewProps> = ({
  report,
  content,
}) => {
  const activities = content.activities || [];
  const deptUpper = (content.departmentName || DEFAULT_DEPARTMENT_NAME).toUpperCase();
  const collegeFull = content.collegeName || COLLEGE_NAME_FULL;
  const collegeShort = content.collegeShortName || COLLEGE_NAME_SHORT;
  const hodName = content.hodSignatoryName || DEFAULT_HOD_NAME;
  const coordName =
    content.coordinatorSignatoryName || activities[0]?.coordinator || 'Faculty Coordinator';
  const principalName = content.principalName || PRINCIPAL_NAME;
  const totalParticipants = activities.reduce((sum, a) => sum + (a.participantCount || 0), 0);
  const refs = (content.referencesText || '').trim();
  const hasRefs = refs.length > 0;
  const rangeLabel =
    report.dateFrom && report.dateTo && report.dateFrom !== report.dateTo
      ? `${report.dateFrom} to ${report.dateTo}`
      : report.dateFrom || content.academicYear;

  const finalPage = 6 + activities.length;
  const tocRows: Array<{ sl: string; label: string; page: number }> = [
    { sl: '1', label: 'Abstract', page: 5 },
    { sl: '2', label: 'Summary of Activities', page: 5 },
    ...activities.map((act, idx) => ({
      sl: `3.${idx + 1}`,
      label: act.title,
      page: 6 + idx,
    })),
    { sl: '4', label: 'Consolidated Outcomes', page: finalPage },
    { sl: '5', label: 'Conclusion', page: finalPage },
    ...(hasRefs ? [{ sl: '6', label: 'References', page: finalPage }] : []),
  ];

  const PageFrame: React.FC<{ pageNum: number; children: React.ReactNode }> = ({
    pageNum,
    children,
  }) => (
    <article className="mx-auto flex min-h-[820px] w-full max-w-[760px] flex-col bg-white p-5 font-serif text-[#111111] shadow-md md:p-7">
      <div className="flex flex-1 flex-col justify-between border border-[#555555] px-7 py-9 md:px-12 md:py-11">
        <div className="flex-1">{children}</div>
        <p className="mt-8 text-center text-[13px] tabular-nums text-[#111111]">{pageNum}</p>
      </div>
    </article>
  );

  return (
    <div className="space-y-8">
      {/* Page 1: Cover Page */}
      <PageFrame pageNum={1}>
        <div className="flex h-full flex-col items-center justify-between text-center">
          <div className="space-y-1 text-[14px] tracking-wide">
            <p>{VTU_UNIVERSITY_LINE_1}</p>
            <p>{VTU_UNIVERSITY_LINE_2}</p>
          </div>

          <img
            src={VTU_LOGO_URL}
            alt="Visvesvaraya Technological University emblem"
            className="my-4 h-24 w-24 object-contain"
          />

          <div className="space-y-1.5 text-[14px]">
            <p className="tracking-wide">DEPARTMENT ACTIVITY REPORT</p>
            {content.reportSubtitle && <p className="text-[13px]">{content.reportSubtitle}</p>}
          </div>

          <div className="my-5 max-w-xl">
            <h1 className="text-[22px] font-bold leading-snug text-[#111111]">
              {content.reportTitle}
            </h1>
            <p className="mt-2.5 text-[13px] text-[#292524]">
              Reporting Period: {rangeLabel} · {activities.length}{' '}
              {activities.length === 1 ? 'Activity' : 'Activities'} · {totalParticipants}{' '}
              Participants
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#57534E]">
              Ref: {report.reportCode} · v{report.currentVersion} ({report.status})
            </p>
          </div>

          <div className="my-5 w-full max-w-md space-y-2 text-left text-[13.5px]">
            <div className="grid grid-cols-[155px_1fr] gap-2">
              <span>PREPARED BY</span>
              <span>: {content.preparedBy}</span>
            </div>
            <div className="grid grid-cols-[155px_1fr] gap-2">
              <span>COORDINATOR</span>
              <span>: {coordName}</span>
            </div>
            <div className="grid grid-cols-[155px_1fr] gap-2">
              <span>ACADEMIC YEAR</span>
              <span>: {content.academicYear}</span>
            </div>
          </div>

          <img
            src={BLDEA_LOGO_URL}
            alt="BLDEACET emblem"
            className="my-2 h-24 w-24 object-contain"
          />

          <div className="mt-2 space-y-1 text-[13px] leading-relaxed">
            <p>{deptUpper}</p>
            <p className="mx-auto max-w-lg">{collegeFull}</p>
            <p>{content.academicYear}</p>
          </div>
        </div>
      </PageFrame>

      {/* Page 2: Certificate Page */}
      <PageFrame pageNum={2}>
        <div className="flex h-full flex-col justify-between">
          <div className="text-center">
            <h2 className="mx-auto max-w-lg text-[18px] font-bold leading-snug text-[#B91C1C]">
              {collegeShort}
            </h2>
            <img
              src={BLDEA_LOGO_URL}
              alt="BLDEACET emblem"
              className="mx-auto my-8 h-28 w-28 object-contain"
            />
            <p className="text-[14px] text-[#B91C1C]">{deptUpper}</p>
            <h3 className="mt-10 text-[18px] font-bold tracking-wide text-[#0F9D58]">
              CERTIFICATE
            </h3>
            <p className="mt-10 whitespace-pre-line text-justify text-[15px] leading-8 text-[#111111]">
              {content.certificateText}
            </p>
          </div>

          <div className="mt-24 grid grid-cols-2 gap-10 text-[14px]">
            <div>
              <p>{content.coordinatorSignatoryTitle || 'Faculty Coordinator'}: __________</p>
              <p className="mt-2">{coordName}</p>
            </div>
            <div>
              <p>Head of Department: __________</p>
              <p className="mt-2">{hodName}</p>
            </div>
          </div>
        </div>
      </PageFrame>

      {/* Page 3: Acknowledgement Page */}
      <PageFrame pageNum={3}>
        <div className="flex h-full flex-col justify-between">
          <div>
            <h2 className="text-center text-[18px] font-bold tracking-wide text-[#0F9D58]">
              ACKNOWLEDGEMENT
            </h2>
            <div className="mt-10 space-y-5 text-justify text-[15px] leading-8 text-[#111111]">
              {(
                content.acknowledgementText?.trim() ||
                `We express our sincere gratitude to the faculty coordinators, Head of the Department ${hodName} (${deptUpper}), Principal ${principalName}, and ${collegeShort} for their guidance and support.`
              )
                .split(/\n{2,}/)
                .map((para, idx) => (
                  <p key={idx}>{para.trim()}</p>
                ))}
            </div>
          </div>

          <div className="mt-16 text-right text-[14px] leading-6">
            <p>{content.preparedBy}</p>
            <p className="text-[12.5px]">{deptUpper}</p>
          </div>
        </div>
      </PageFrame>

      {/* Page 4: Index (Table of Contents) */}
      <PageFrame pageNum={4}>
        <div className="space-y-6">
          <div className="text-center">
            <h2 className="text-[18px] font-bold uppercase tracking-wide text-[#111111]">
              Department Activity Report
            </h2>
            <p className="mt-2 text-[14px] font-bold text-[#1E3A8A]">{content.reportTitle}</p>
          </div>

          <h3 className="pt-4 text-[15px] font-bold">INDEX (TABLE OF CONTENTS)</h3>

          <table className="w-full border-collapse text-[14px]">
            <thead>
              <tr className="bg-[#EAEAEA]">
                <th className="w-20 border border-[#777777] px-3 py-2 text-left font-bold">
                  Sl. No.
                </th>
                <th className="border border-[#777777] px-3 py-2 text-left font-bold">
                  Contents
                </th>
                <th className="w-24 border border-[#777777] px-3 py-2 text-left font-bold">
                  Page No.
                </th>
              </tr>
            </thead>
            <tbody>
              {tocRows.map((row) => (
                <tr key={`${row.sl}-${row.label}`}>
                  <td className="border border-[#777777] px-3 py-2 tabular-nums">{row.sl}</td>
                  <td className="border border-[#777777] px-3 py-2">{row.label}</td>
                  <td className="border border-[#777777] px-3 py-2 tabular-nums">{row.page}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PageFrame>

      {/* Page 5: 1. Abstract & 2. Summary of Activities */}
      <PageFrame pageNum={5}>
        <div className="space-y-8">
          <section>
            <h2 className="text-[17px] font-bold text-[#111111]">1. Abstract</h2>
            <p className="mt-4 whitespace-pre-line text-justify text-[14.5px] leading-7 text-[#111111]">
              {content.abstractText?.trim() || ''}
            </p>
          </section>

          <section>
            <h2 className="text-[17px] font-bold text-[#111111]">2. Summary of Activities</h2>
            <table className="mt-4 w-full border-collapse text-[12.5px]">
              <thead>
                <tr className="bg-[#EAEAEA]">
                  <th className="border border-[#777777] px-2 py-2 text-left font-bold">#</th>
                  <th className="border border-[#777777] px-2 py-2 text-left font-bold">Date</th>
                  <th className="border border-[#777777] px-2 py-2 text-left font-bold">
                    Activity Title
                  </th>
                  <th className="border border-[#777777] px-2 py-2 text-left font-bold">Type</th>
                  <th className="border border-[#777777] px-2 py-2 text-left font-bold">
                    Coordinator
                  </th>
                  <th className="border border-[#777777] px-2 py-2 text-right font-bold">Count</th>
                </tr>
              </thead>
              <tbody>
                {activities.map((a, idx) => (
                  <tr key={a.activityId}>
                    <td className="border border-[#777777] px-2 py-1.5 tabular-nums">{idx + 1}</td>
                    <td className="whitespace-nowrap border border-[#777777] px-2 py-1.5 tabular-nums">
                      {a.date}
                    </td>
                    <td className="border border-[#777777] px-2 py-1.5">{a.title}</td>
                    <td className="border border-[#777777] px-2 py-1.5">
                      {ACTIVITY_TYPE_LABELS[a.type] ?? a.type}
                    </td>
                    <td className="border border-[#777777] px-2 py-1.5">{a.coordinator}</td>
                    <td className="border border-[#777777] px-2 py-1.5 text-right tabular-nums">
                      {a.participantCount}
                    </td>
                  </tr>
                ))}
                <tr className="font-bold">
                  <td colSpan={5} className="border border-[#777777] px-2 py-1.5 text-right">
                    Total Recorded Participants
                  </td>
                  <td className="border border-[#777777] px-2 py-1.5 text-right tabular-nums">
                    {totalParticipants}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>
        </div>
      </PageFrame>

      {/* Pages 6+: Activity-wise Details & Photos */}
      {activities.map((act, idx) => (
        <PageFrame key={act.activityId} pageNum={6 + idx}>
          <div className="space-y-5">
            <div>
              <h2 className="text-[17px] font-bold text-[#111111]">
                3.{idx + 1} {act.title}
              </h2>
              <p className="mt-1 text-[12.5px] italic text-[#1E3A8A]">
                {ACTIVITY_TYPE_LABELS[act.type] ?? act.type} · Ref: {act.accessionNo}
              </p>
            </div>

            <table className="w-full border-collapse text-[13px]">
              <tbody>
                {[
                  ['Date', act.date],
                  ['Venue', act.venue],
                  ['Faculty Coordinator', act.coordinator],
                  ['Resource Person', act.resourcePerson],
                  ['Participants', String(act.participantCount)],
                ].map(([k, v]) => (
                  <tr key={k}>
                    <td className="w-44 border border-[#777777] px-3 py-1.5 font-bold">{k}</td>
                    <td className="border border-[#777777] px-3 py-1.5">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <section>
              <h3 className="text-[14.5px] font-bold text-[#111111]">Objectives</h3>
              <p className="mt-1.5 whitespace-pre-line text-justify text-[14px] leading-6.5 text-[#111111]">
                {act.objectives}
              </p>
            </section>

            <section>
              <h3 className="text-[14.5px] font-bold text-[#111111]">Detailed Description</h3>
              <p className="mt-1.5 whitespace-pre-line text-justify text-[14px] leading-6.5 text-[#111111]">
                {act.description}
              </p>
            </section>

            <section>
              <h3 className="text-[14.5px] font-bold text-[#111111]">Outcomes</h3>
              <p className="mt-1.5 whitespace-pre-line text-justify text-[14px] leading-6.5 text-[#111111]">
                {act.outcomes}
              </p>
            </section>

            {act.photos.length > 0 && (
              <section className="pt-2">
                <h3 className="text-[14.5px] font-bold text-[#111111]">Photographic Evidence</h3>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  {act.photos.map((ph, pIdx) => (
                    <figure key={ph.id} className="text-center">
                      <img
                        src={ph.url}
                        alt={ph.caption || ph.fileName}
                        referrerPolicy="no-referrer"
                        className="mx-auto max-h-[200px] w-full border border-[#CCCCCC] object-cover"
                      />
                      <figcaption className="mt-1.5 text-[12px] italic text-[#292524]">
                        Figure 3.{idx + 1}.{pIdx + 1}: {ph.caption || ph.fileName}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            )}
          </div>
        </PageFrame>
      ))}

      {/* Final Page: Consolidated Outcomes, Conclusion, Optional References & Signatures */}
      <PageFrame pageNum={finalPage}>
        <div className="flex h-full flex-col justify-between">
          <div className="space-y-7">
            <section>
              <h2 className="text-[17px] font-bold text-[#111111]">4. Consolidated Outcomes</h2>
              <p className="mt-3 whitespace-pre-line text-justify text-[14.5px] leading-7 text-[#111111]">
                {content.overallOutcomes}
              </p>
            </section>

            <section>
              <h2 className="text-[17px] font-bold text-[#111111]">5. Conclusion</h2>
              <p className="mt-3 whitespace-pre-line text-justify text-[14.5px] leading-7 text-[#111111]">
                {content.conclusion}
              </p>
            </section>

            {hasRefs && (
              <section>
                <h2 className="text-[17px] font-bold text-[#111111]">6. References</h2>
                <p className="mt-3 whitespace-pre-line text-[14px] leading-7 text-[#111111]">
                  {refs}
                </p>
              </section>
            )}
          </div>

          <div className="mt-20 grid grid-cols-2 gap-10 text-[14px]">
            <div>
              <p>{content.coordinatorSignatoryTitle || 'Faculty Coordinator'}: __________</p>
              <p className="mt-2">{coordName}</p>
            </div>
            <div>
              <p>Head of Department: __________</p>
              <p className="mt-2">{hodName}</p>
            </div>
          </div>
        </div>
      </PageFrame>
    </div>
  );
};
