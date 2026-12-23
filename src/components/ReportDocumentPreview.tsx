import React from 'react';
import {
  ACTIVITY_TYPE_LABELS,
  REPORT_STATUS_LABELS,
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
  const totalParticipants = content.activities.reduce(
    (sum, a) => sum + Number(a.participantCount || 0),
    0
  );

  // Page index calculation for Table of Contents & footer numbers
  const totalPages = 4 + content.activities.length + 1;

  const tocItems: Array<{ label: string; page: number }> = [
    { label: 'Certificate', page: 2 },
    { label: 'Table of Contents', page: 3 },
    { label: 'Summary of Activities', page: 4 },
    ...content.activities.map((act, idx) => ({
      label: `${idx + 1}. ${act.title}`,
      page: 5 + idx,
    })),
    { label: 'Consolidated Outcomes & Conclusion', page: totalPages },
  ];

  const PageFrame: React.FC<{
    pageNum: number;
    hideHeader?: boolean;
    children: React.ReactNode;
  }> = ({ pageNum, hideHeader = false, children }) => (
    <article className="mx-auto flex min-h-[780px] w-full max-w-[794px] flex-col justify-between rounded-xl border border-[#D6CEBE] bg-white px-10 py-10 shadow-md md:px-14 md:py-12">
      <div>
        {!hideHeader && (
          <div className="mb-8 flex items-center justify-between border-b border-[#E2DDD3] pb-2.5 text-[11px] text-[#78716C]">
            <span>
              {content.departmentName} · {content.academicYear}
            </span>
            <span className="font-mono tabular-nums">
              {REPORT_STATUS_LABELS[report.status]}
            </span>
          </div>
        )}
        {children}
      </div>

      {!hideHeader && (
        <div className="mt-10 flex items-center justify-between border-t border-[#E2DDD3] pt-3 font-mono text-[11px] tabular-nums text-[#78716C]">
          <span>
            Ref: {report.reportCode} (v{report.currentVersion})
          </span>
          <span>
            Page {pageNum} of {totalPages}
          </span>
        </div>
      )}
    </article>
  );

  return (
    <div className="space-y-8">
      {/* Page 1: Cover Page */}
      <PageFrame pageNum={1} hideHeader>
        <div className="flex min-h-[670px] flex-col items-center justify-between rounded-lg border border-[#D6CEBE] px-8 py-14 text-center">
          <div>
            <p className="font-serif text-sm font-semibold uppercase tracking-widest text-[#1E3A8A]">
              {content.collegeName}
            </p>
            <p className="mt-2 text-sm text-[#57534E]">{content.departmentName}</p>
          </div>

          <div className="max-w-xl">
            <div className="mx-auto mb-8 h-[2px] w-24 bg-[#1E3A8A]" />
            <h1 className="font-serif text-3xl font-semibold leading-tight text-[#1C1917] md:text-4xl">
              {content.reportTitle}
            </h1>
            <p className="mt-4 text-sm text-[#57534E]">
              Academic Year: <span className="font-semibold text-[#1C1917]">{content.academicYear}</span>
            </p>
            {report.dateFrom && report.dateTo && (
              <p className="mt-1.5 font-mono text-xs tabular-nums text-[#78716C]">
                Reporting Period: {report.dateFrom} to {report.dateTo}
              </p>
            )}
            <p className="mt-3 font-mono text-xs tabular-nums text-[#78716C]">
              Ref: {report.reportCode} · Version {report.currentVersion} · {report.status}
            </p>
            <div className="mx-auto mt-8 h-[1px] w-24 bg-[#D6CEBE]" />
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#1E3A8A]">
              Submitted By
            </p>
            <p className="mt-1.5 font-serif text-lg text-[#1C1917]">{content.preparedBy}</p>
            <p className="mt-2 text-xs text-[#78716C]">
              {content.activities.length}{' '}
              {content.activities.length === 1 ? 'Activity' : 'Activities'} ·{' '}
              <span className="font-mono tabular-nums">{totalParticipants}</span> Recorded Participants
            </p>
          </div>
        </div>
      </PageFrame>

      {/* Page 2: Certificate Page */}
      <PageFrame pageNum={2}>
        <div className="pt-8">
          <h2 className="text-center font-serif text-2xl font-semibold tracking-wide text-[#1E3A8A]">
            Certificate
          </h2>
          <div className="mx-auto mt-3 h-[1.5px] w-16 bg-[#1E3A8A]" />

          <p className="mt-12 whitespace-pre-line text-justify font-serif text-base leading-8 text-[#292524]">
            {content.certificateText}
          </p>

          <div className="mt-28 grid grid-cols-2 gap-12 text-center">
            <div>
              <div className="mx-auto h-10 max-w-[200px] border-b border-[#1C1917]" />
              <p className="mt-2 text-sm font-semibold text-[#1C1917]">
                {content.coordinatorSignatoryName}
              </p>
              <p className="text-xs text-[#57534E]">{content.coordinatorSignatoryTitle}</p>
            </div>
            <div>
              <div className="mx-auto h-10 max-w-[200px] border-b border-[#1C1917]" />
              <p className="mt-2 text-sm font-semibold text-[#1C1917]">
                {content.hodSignatoryName}
              </p>
              <p className="text-xs text-[#57534E]">{content.hodSignatoryTitle}</p>
            </div>
          </div>
        </div>
      </PageFrame>

      {/* Page 3: Table of Contents */}
      <PageFrame pageNum={3}>
        <h2 className="font-serif text-2xl font-semibold text-[#1E3A8A]">Table of Contents</h2>
        <div className="mt-3 h-[1px] w-full bg-[#E2DDD3]" />
        <ol className="mt-8 space-y-4">
          {tocItems.map((item) => (
            <li
              key={item.label}
              className="flex items-baseline justify-between gap-4 border-b border-dotted border-[#D6CEBE] pb-2 text-sm"
            >
              <span className="text-[#1C1917]">{item.label}</span>
              <span className="shrink-0 font-mono text-xs tabular-nums text-[#57534E]">
                {item.page}
              </span>
            </li>
          ))}
        </ol>
      </PageFrame>

      {/* Page 4: Summary Table */}
      <PageFrame pageNum={4}>
        <h2 className="font-serif text-2xl font-semibold text-[#1E3A8A]">Summary of Activities</h2>
        <p className="mt-1.5 text-xs text-[#57534E]">
          Total Activities: <span className="font-mono tabular-nums">{content.activities.length}</span>{' '}
          · Total Participants:{' '}
          <span className="font-mono tabular-nums">{totalParticipants}</span>
        </p>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#1E3A8A] text-white">
                <th className="border border-[#1E3A8A] px-2.5 py-2.5 font-semibold">#</th>
                <th className="border border-[#1E3A8A] px-2.5 py-2.5 font-semibold">Date</th>
                <th className="border border-[#1E3A8A] px-2.5 py-2.5 font-semibold">Title</th>
                <th className="border border-[#1E3A8A] px-2.5 py-2.5 font-semibold">Type</th>
                <th className="border border-[#1E3A8A] px-2.5 py-2.5 font-semibold">Coordinator</th>
                <th className="border border-[#1E3A8A] px-2.5 py-2.5 text-right font-semibold">
                  Count
                </th>
              </tr>
            </thead>
            <tbody>
              {content.activities.map((act, idx) => (
                <tr key={act.activityId} className={idx % 2 === 1 ? 'bg-[#F8F6F1]' : 'bg-white'}>
                  <td className="border border-[#E2DDD3] px-2.5 py-2 font-mono tabular-nums text-[#57534E]">
                    {idx + 1}
                  </td>
                  <td className="border border-[#E2DDD3] px-2.5 py-2 font-mono tabular-nums whitespace-nowrap text-[#1C1917]">
                    {act.date}
                  </td>
                  <td className="border border-[#E2DDD3] px-2.5 py-2 font-medium text-[#1C1917]">
                    {act.title}
                  </td>
                  <td className="border border-[#E2DDD3] px-2.5 py-2 text-[#57534E]">
                    {ACTIVITY_TYPE_LABELS[act.type] ?? act.type}
                  </td>
                  <td className="border border-[#E2DDD3] px-2.5 py-2 text-[#57534E]">
                    {act.coordinator}
                  </td>
                  <td className="border border-[#E2DDD3] px-2.5 py-2 text-right font-mono tabular-nums text-[#1C1917]">
                    {act.participantCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PageFrame>

      {/* Activity-wise Detail Pages */}
      {content.activities.map((act, idx) => (
        <PageFrame key={`${act.activityId}-${idx}`} pageNum={5 + idx}>
          <p className="text-xs font-medium text-[#1E3A8A]">
            Activity {idx + 1} · {ACTIVITY_TYPE_LABELS[act.type] ?? act.type} · {act.accessionNo}
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold leading-snug text-[#1C1917]">
            {act.title}
          </h2>

          <dl className="mt-5 grid grid-cols-2 gap-4 rounded-lg border border-[#E2DDD3] bg-[#F8F6F1] p-4 text-xs md:grid-cols-3">
            <div>
              <dt className="text-[#78716C]">Date</dt>
              <dd className="mt-0.5 font-mono font-medium tabular-nums text-[#1C1917]">{act.date}</dd>
            </div>
            <div>
              <dt className="text-[#78716C]">Venue</dt>
              <dd className="mt-0.5 font-medium text-[#1C1917]">{act.venue}</dd>
            </div>
            <div>
              <dt className="text-[#78716C]">Participants</dt>
              <dd className="mt-0.5 font-mono font-medium tabular-nums text-[#1C1917]">
                {act.participantCount}
              </dd>
            </div>
            <div>
              <dt className="text-[#78716C]">Coordinator</dt>
              <dd className="mt-0.5 font-medium text-[#1C1917]">{act.coordinator}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[#78716C]">Resource Person</dt>
              <dd className="mt-0.5 font-medium text-[#1C1917]">{act.resourcePerson}</dd>
            </div>
          </dl>

          <section className="mt-6 space-y-4 text-sm leading-relaxed text-[#44403C]">
            <div>
              <h3 className="font-serif text-base font-semibold text-[#1E3A8A]">Objectives</h3>
              <p className="mt-1 whitespace-pre-line">{act.objectives}</p>
            </div>
            <div>
              <h3 className="font-serif text-base font-semibold text-[#1E3A8A]">
                Detailed Description
              </h3>
              <p className="mt-1 whitespace-pre-line">{act.description}</p>
            </div>
            <div>
              <h3 className="font-serif text-base font-semibold text-[#1E3A8A]">Outcomes</h3>
              <p className="mt-1 whitespace-pre-line">{act.outcomes}</p>
            </div>
          </section>

          {act.photos.length > 0 && (
            <section className="mt-6">
              <h3 className="font-serif text-base font-semibold text-[#1E3A8A]">
                Photographic Evidence
              </h3>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {act.photos.map((ph, pIdx) => (
                  <figure
                    key={ph.id}
                    className="overflow-hidden rounded-lg border border-[#E2DDD3] bg-[#F8F6F1]"
                  >
                    <img
                      src={ph.url}
                      alt={ph.caption || ph.fileName}
                      referrerPolicy="no-referrer"
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <figcaption className="px-3 py-2 font-serif text-xs italic text-[#57534E]">
                      Fig. {idx + 1}.{pIdx + 1} — {ph.caption || ph.fileName}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}
        </PageFrame>
      ))}

      {/* Final Page: Outcomes, Conclusion & Signatures */}
      <PageFrame pageNum={totalPages}>
        <div className="space-y-8">
          <section>
            <h2 className="font-serif text-2xl font-semibold text-[#1E3A8A]">
              Consolidated Outcomes
            </h2>
            <p className="mt-3 whitespace-pre-line text-justify text-sm leading-relaxed text-[#44403C]">
              {content.overallOutcomes}
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl font-semibold text-[#1E3A8A]">Conclusion</h2>
            <p className="mt-3 whitespace-pre-line text-justify text-sm leading-relaxed text-[#44403C]">
              {content.conclusion}
            </p>
          </section>

          <footer className="grid grid-cols-2 gap-12 pt-16 text-center">
            <div>
              <div className="mx-auto h-10 max-w-[200px] border-b border-[#1C1917]" />
              <p className="mt-2 text-sm font-semibold text-[#1C1917]">
                {content.coordinatorSignatoryName}
              </p>
              <p className="text-xs text-[#57534E]">{content.coordinatorSignatoryTitle}</p>
            </div>
            <div>
              <div className="mx-auto h-10 max-w-[200px] border-b border-[#1C1917]" />
              <p className="mt-2 text-sm font-semibold text-[#1C1917]">
                {content.hodSignatoryName}
              </p>
              <p className="text-xs text-[#57534E]">{content.hodSignatoryTitle}</p>
            </div>
          </footer>
        </div>
      </PageFrame>
    </div>
  );
};
