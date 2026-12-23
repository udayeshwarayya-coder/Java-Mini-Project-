import React from 'react';
import { X, Printer, Pencil, Trash2 } from 'lucide-react';
import {
  ACTIVITY_TYPE_LABELS,
  BLDEA_LOGO_URL,
  COLLEGE_NAME_FULL,
  DEFAULT_ACADEMIC_YEAR,
  DEFAULT_DEPARTMENT_NAME,
  DEFAULT_HOD_NAME,
  VTU_LOGO_URL,
  VTU_UNIVERSITY_FULL,
  type Activity,
} from '../types';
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

        {/* VTU / BLDEACET Bordered Printable Sheet */}
        <TiltCard3D maxTiltDeg={1.2} className="rounded-xl">
          <article className="print-report-page border border-[#555555] bg-white p-6 font-serif text-[#111111] shadow-2xl md:p-10">
            <header className="border-b border-[#777777] pb-5 text-center">
              <div className="flex items-center justify-center gap-6">
                <img src={VTU_LOGO_URL} alt="VTU emblem" className="h-14 w-14 object-contain" />
                <div>
                  <p className="text-[11px] tracking-wide text-[#292524]">
                    {VTU_UNIVERSITY_FULL}
                  </p>
                  <h2 className="mt-1 text-sm font-bold text-[#B91C1C] md:text-base">
                    {COLLEGE_NAME_FULL}
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-[#111111]">
                    {DEFAULT_DEPARTMENT_NAME} · {DEFAULT_ACADEMIC_YEAR}
                  </p>
                </div>
                <img src={BLDEA_LOGO_URL} alt="BLDEACET emblem" className="h-14 w-14 object-contain" />
              </div>
              <p className="mt-2 font-mono text-[11px] text-[#57534E] tabular-nums">
                Department Activity Report · Ref: {activity.accessionNo}
              </p>
            </header>

            <div className="mt-7">
              <p className="text-xs font-semibold text-[#0F9D58]">
                {ACTIVITY_TYPE_LABELS[activity.type]}
              </p>
              <h1
                id="report-sheet-title"
                className="mt-1 text-2xl font-bold leading-tight text-[#111111]"
              >
                {activity.title}
              </h1>
            </div>

            <table className="mt-6 w-full border-collapse text-sm">
              <tbody>
                {[
                  ['Date', activity.date],
                  ['Venue', activity.venue],
                  ['Participants', String(activity.participantCount)],
                  ['Faculty Coordinator', activity.coordinator],
                  ['Resource Person', activity.resourcePerson],
                ].map(([label, val]) => (
                  <tr key={label}>
                    <td className="w-44 border border-[#777777] px-3 py-1.5 font-bold">{label}</td>
                    <td className="border border-[#777777] px-3 py-1.5">{val}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <section className="print-break-inside-avoid mt-7">
              <h3 className="text-base font-bold text-[#111111]">1. Objectives</h3>
              <p className="mt-2 whitespace-pre-line text-justify text-sm leading-7">
                {activity.objectives}
              </p>
            </section>

            <section className="print-break-inside-avoid mt-7">
              <h3 className="text-base font-bold text-[#111111]">2. Detailed Description</h3>
              <p className="mt-2 whitespace-pre-line text-justify text-sm leading-7">
                {activity.description}
              </p>
            </section>

            <section className="print-break-inside-avoid mt-7">
              <h3 className="text-base font-bold text-[#111111]">3. Outcomes</h3>
              <p className="mt-2 whitespace-pre-line text-justify text-sm leading-7">
                {activity.outcomes}
              </p>
            </section>

            {activity.photos.length > 0 && (
              <section className="print-break-inside-avoid mt-8">
                <h3 className="text-base font-bold text-[#111111]">4. Photographic Evidence</h3>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  {activity.photos.map((photo, index) => (
                    <figure key={photo.id} className="border border-[#999999] bg-white p-2">
                      <img
                        src={photo.url}
                        alt={photo.caption || photo.fileName}
                        referrerPolicy="no-referrer"
                        className="aspect-[4/3] w-full object-cover"
                      />
                      <figcaption className="mt-2 text-center text-xs italic text-[#292524]">
                        Figure 4.{index + 1}: {photo.caption || photo.fileName}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            )}

            <footer className="print-break-inside-avoid mt-14 grid grid-cols-2 gap-12 pt-4 text-sm">
              <div>
                <p>Faculty Signature: ___________</p>
                <p className="mt-2">{activity.coordinator}</p>
              </div>
              <div>
                <p>Head of Department: __________</p>
                <p className="mt-2">{DEFAULT_HOD_NAME}</p>
              </div>
            </footer>
          </article>
        </TiltCard3D>
      </div>
    </div>
  );
};
