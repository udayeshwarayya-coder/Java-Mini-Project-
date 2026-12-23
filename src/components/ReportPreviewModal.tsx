import React from 'react';
import { X, Printer, Pencil, Trash2 } from 'lucide-react';
import { ACTIVITY_TYPE_LABELS, type Activity } from '../types';
import { TiltCard3D } from './TiltCard3D';

interface ReportPreviewModalProps {
  activity: Activity | null;
  isAdmin: boolean;
  onClose: () => void;
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
}

export const ReportPreviewModal: React.FC<ReportPreviewModalProps> = ({
  activity,
  isAdmin,
  onClose,
  onEdit,
  onDelete,
}) => {
  if (!activity) return null;

  return (
    <div
      className="print-only-sheet fixed inset-0 z-50 overflow-y-auto bg-[#1C1917]/55 p-4 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-sheet-title"
    >
      <div className="mx-auto max-w-4xl">
        {/* Toolbar hidden when printing */}
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#EBE6DF]"
          >
            <X className="h-4 w-4" />
            Close Report
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => onEdit(activity)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D6CEBE] bg-white px-3.5 py-1.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F1EDE5]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(activity)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#FECACA] bg-white px-3.5 py-1.5 text-sm font-medium text-[#B91C1C] transition-colors hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#172E6E]"
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </button>
          </div>
        </div>

        {/* Official VTU Printable Report Folio */}
        <TiltCard3D maxTiltDeg={1.4} className="rounded-2xl">
          <article className="print-report-page rounded-2xl border border-[#D6CEBE] bg-white px-8 py-10 shadow-2xl md:px-14 md:py-12">
            <header className="border-b border-[#D6CEBE] pb-6 text-center">
              <p className="text-xs font-medium tracking-wider text-[#57534E]">
                Visvesvaraya Technological University Affiliated Institute
              </p>
              <h2 className="mt-1.5 font-serif text-xl font-semibold text-[#1C1917] md:text-2xl">
                Department of Computer Science and Engineering
              </h2>
              <p className="mt-2 font-mono text-xs text-[#78716C] tabular-nums">
                Activity Report · Academic Year 2026–27 · Ref: {activity.accessionNo}
              </p>
            </header>

            <div className="mt-8">
              <p className="text-xs font-medium text-[#1E3A8A]">
                {ACTIVITY_TYPE_LABELS[activity.type]}
              </p>
              <h1
                id="report-sheet-title"
                className="mt-1 font-serif text-2xl font-semibold leading-tight text-[#1C1917] md:text-3xl"
              >
                {activity.title}
              </h1>
            </div>

            <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-[#E2DDD3] py-5 md:grid-cols-3">
              <div>
                <dt className="text-xs text-[#78716C]">Date</dt>
                <dd className="mt-0.5 font-mono text-sm font-medium tabular-nums text-[#1C1917]">
                  {activity.date}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Venue</dt>
                <dd className="mt-0.5 text-sm font-medium text-[#1C1917]">{activity.venue}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Participants</dt>
                <dd className="mt-0.5 font-mono text-sm font-medium tabular-nums text-[#1C1917]">
                  {activity.participantCount}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Faculty Coordinator</dt>
                <dd className="mt-0.5 text-sm font-medium text-[#1C1917]">
                  {activity.coordinator}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-[#78716C]">Resource Person</dt>
                <dd className="mt-0.5 text-sm font-medium text-[#1C1917]">
                  {activity.resourcePerson}
                </dd>
              </div>
            </dl>

            <section className="print-break-inside-avoid mt-7">
              <h3 className="font-serif text-lg font-semibold text-[#1C1917]">01. Objectives</h3>
              <p className="mt-2 max-w-[70ch] whitespace-pre-line text-sm leading-relaxed text-[#44403C]">
                {activity.objectives}
              </p>
            </section>

            <section className="print-break-inside-avoid mt-7">
              <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                02. Detailed Description
              </h3>
              <p className="mt-2 max-w-[70ch] whitespace-pre-line text-sm leading-relaxed text-[#44403C]">
                {activity.description}
              </p>
            </section>

            <section className="print-break-inside-avoid mt-7">
              <h3 className="font-serif text-lg font-semibold text-[#1C1917]">03. Outcomes</h3>
              <p className="mt-2 max-w-[70ch] whitespace-pre-line text-sm leading-relaxed text-[#44403C]">
                {activity.outcomes}
              </p>
            </section>

            {activity.photos.length > 0 && (
              <section className="print-break-inside-avoid mt-8">
                <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                  04. Photographic Evidence
                </h3>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  {activity.photos.map((photo, index) => (
                    <figure
                      key={photo.id}
                      className="overflow-hidden rounded-lg border border-[#E2DDD3] bg-[#F8F6F1]"
                    >
                      <div className="aspect-[4/3] w-full bg-[#EBE6DF]">
                        <img
                          src={photo.url}
                          alt={photo.caption || photo.fileName}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <figcaption className="px-3 py-2 font-serif text-xs italic text-[#57534E]">
                        Fig. {index + 1} — {photo.caption || photo.fileName}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            )}

            <footer className="print-break-inside-avoid mt-14 grid grid-cols-2 gap-12 pt-4 text-center">
              <div>
                <div className="mx-auto h-10 max-w-[200px] border-b border-[#1C1917]" />
                <p className="mt-2 text-sm font-semibold text-[#1C1917]">Faculty Coordinator</p>
                <p className="text-xs text-[#57534E]">{activity.coordinator}</p>
              </div>
              <div>
                <div className="mx-auto h-10 max-w-[200px] border-b border-[#1C1917]" />
                <p className="mt-2 text-sm font-semibold text-[#1C1917]">Head of Department</p>
                <p className="text-xs text-[#57534E]">Computer Science &amp; Engineering</p>
              </div>
            </footer>
          </article>
        </TiltCard3D>
      </div>
    </div>
  );
};
