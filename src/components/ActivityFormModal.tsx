import React, { useEffect, useState } from 'react';
import { X, Upload, Trash2 } from 'lucide-react';
import {
  ACTIVITY_TYPES,
  ACTIVITY_TYPE_LABELS,
  MAX_UPLOAD_BYTES,
  type Activity,
  type ActivityFormInput,
  type ActivityType,
} from '../types';

interface PendingPhoto {
  fileName: string;
  contentType: string;
  sizeBytes: number;
  dataUrl: string;
}

interface ActivityFormModalProps {
  isOpen: boolean;
  editingActivity: Activity | null;
  authToken: string | null;
  onClose: () => void;
  onSaved: (activity: Activity, isEdit: boolean) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

export const ActivityFormModal: React.FC<ActivityFormModalProps> = ({
  isOpen,
  editingActivity,
  authToken,
  onClose,
  onSaved,
}) => {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ActivityType>('WORKSHOP');
  const [date, setDate] = useState('');
  const [venue, setVenue] = useState('');
  const [coordinator, setCoordinator] = useState('');
  const [resourcePerson, setResourcePerson] = useState('');
  const [participantCount, setParticipantCount] = useState('60');
  const [objectives, setObjectives] = useState('');
  const [description, setDescription] = useState('');
  const [outcomes, setOutcomes] = useState('');

  const [newPhotos, setNewPhotos] = useState<PendingPhoto[]>([]);
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingActivity) {
      setTitle(editingActivity.title);
      setType(editingActivity.type);
      setDate(editingActivity.date);
      setVenue(editingActivity.venue);
      setCoordinator(editingActivity.coordinator);
      setResourcePerson(editingActivity.resourcePerson);
      setParticipantCount(String(editingActivity.participantCount));
      setObjectives(editingActivity.objectives);
      setDescription(editingActivity.description);
      setOutcomes(editingActivity.outcomes);
    } else {
      setTitle('');
      setType('WORKSHOP');
      setDate(new Date().toISOString().slice(0, 10));
      setVenue('');
      setCoordinator('');
      setResourcePerson('');
      setParticipantCount('60');
      setObjectives('');
      setDescription('');
      setOutcomes('');
    }
    setNewPhotos([]);
    setRemovedPhotoIds([]);
    setFieldErrors({});
    setGeneralError('');
  }, [isOpen, editingActivity]);

  if (!isOpen) return null;

  const totalPendingBytes = newPhotos.reduce((sum, p) => sum + p.sizeBytes, 0);
  const uploadPct = Math.min(100, (totalPendingBytes / MAX_UPLOAD_BYTES) * 100);
  const existingVisiblePhotos = (editingActivity?.photos ?? []).filter(
    (ph) => !removedPhotoIds.includes(ph.id)
  );

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const badFile = files.find((f) => !allowed.has(f.type));
    if (badFile) {
      setFieldErrors((prev) => ({
        ...prev,
        photos: `Unsupported file "${badFile.name}". Upload JPEG, PNG, or WEBP only.`,
      }));
      event.target.value = '';
      return;
    }

    const incomingBytes = files.reduce((sum, f) => sum + f.size, 0);
    if (totalPendingBytes + incomingBytes > MAX_UPLOAD_BYTES) {
      const attemptedMb = ((totalPendingBytes + incomingBytes) / (1024 * 1024)).toFixed(2);
      setFieldErrors((prev) => ({
        ...prev,
        photos: `Total upload (${attemptedMb} MB) exceeds the 4.00 MB limit per submission.`,
      }));
      event.target.value = '';
      return;
    }

    try {
      const loaded = await Promise.all(
        files.map(async (file) => ({
          fileName: file.name,
          contentType: file.type,
          sizeBytes: file.size,
          dataUrl: await readFileAsDataUrl(file),
        }))
      );
      setNewPhotos((prev) => [...prev, ...loaded]);
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.photos;
        return next;
      });
    } catch {
      setFieldErrors((prev) => ({
        ...prev,
        photos: 'Could not read selected image file. Please try another photo.',
      }));
    }
    event.target.value = '';
  };

  const validateClient = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (title.trim().length < 3 || title.trim().length > 150) {
      errs.title = 'Title must be between 3 and 150 characters.';
    }
    if (!date) errs.date = 'Activity date is required.';
    if (venue.trim().length < 2) errs.venue = 'Venue is required.';
    if (coordinator.trim().length < 2) errs.coordinator = 'Coordinator name is required.';
    if (resourcePerson.trim().length < 2) errs.resourcePerson = 'Resource person is required.';
    const count = Number(participantCount);
    if (!Number.isInteger(count) || count < 1 || count > 5000) {
      errs.participantCount = 'Participant count must be a whole number between 1 and 5,000.';
    }
    if (objectives.trim().length < 10) errs.objectives = 'Objectives must be at least 10 characters.';
    if (description.trim().length < 20) errs.description = 'Description must be at least 20 characters.';
    if (outcomes.trim().length < 10) errs.outcomes = 'Outcomes must be at least 10 characters.';
    if (totalPendingBytes > MAX_UPLOAD_BYTES) {
      errs.photos = 'Total upload exceeds the 4.00 MB limit per submission.';
    }
    return errs;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setGeneralError('');
    const errs = validateClient();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setGeneralError('Please review the highlighted fields before saving.');
      return;
    }

    if (!authToken) {
      setGeneralError('Please sign in as Admin before saving changes.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: ActivityFormInput = {
        title: title.trim(),
        type,
        date,
        venue: venue.trim(),
        coordinator: coordinator.trim(),
        resourcePerson: resourcePerson.trim(),
        participantCount: Number(participantCount),
        objectives: objectives.trim(),
        description: description.trim(),
        outcomes: outcomes.trim(),
        newPhotos,
        removedPhotoIds,
      };

      const url = editingActivity
        ? `/api/activities/${encodeURIComponent(editingActivity.id)}`
        : '/api/activities';
      const method = editingActivity ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        activity?: Activity;
        error?: string;
        fields?: Record<string, string>;
      };

      if (!response.ok || !data.activity) {
        if (data.fields) setFieldErrors(data.fields);
        setGeneralError(data.error || 'Could not save activity report.');
        return;
      }

      onSaved(data.activity, Boolean(editingActivity));
    } catch {
      setGeneralError('Network error while saving activity report.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'mt-1.5 w-full rounded-lg border border-[#D6CEBE] bg-[#F8F6F1] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E3A8A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20';

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#1C1917]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-form-title"
    >
      <div className="my-6 w-full max-w-3xl rounded-2xl border border-[#E2DDD3] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#E2DDD3] px-7 py-5">
          <div>
            <p className="text-xs font-medium text-[#78716C]">
              {editingActivity ? editingActivity.accessionNo : 'New Department Record'}
            </p>
            <h2
              id="activity-form-title"
              className="mt-1 font-serif text-2xl font-semibold text-[#1C1917]"
            >
              {editingActivity ? 'Edit Activity Report' : 'Add Activity Report'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="rounded-lg p-2 text-[#57534E] transition-colors hover:bg-[#F1EDE5] hover:text-[#1C1917]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-5 overflow-y-auto px-7 py-6">
          {generalError && (
            <div
              role="alert"
              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
            >
              {generalError}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <label htmlFor="act-title" className="block text-sm font-medium text-[#1C1917]">
                Activity Title *
              </label>
              <input
                id="act-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Spring Boot 3 & Cloud Storage Workshop"
                className={inputClass}
              />
              {fieldErrors.title && (
                <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.title}</p>
              )}
            </div>

            <div>
              <label htmlFor="act-type" className="block text-sm font-medium text-[#1C1917]">
                Activity Type *
              </label>
              <select
                id="act-type"
                value={type}
                onChange={(e) => setType(e.target.value as ActivityType)}
                className={inputClass}
              >
                {ACTIVITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {ACTIVITY_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
              {fieldErrors.type && (
                <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.type}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label htmlFor="act-date" className="block text-sm font-medium text-[#1C1917]">
                Date *
              </label>
              <input
                id="act-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputClass}
              />
              {fieldErrors.date && (
                <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.date}</p>
              )}
            </div>

            <div>
              <label htmlFor="act-venue" className="block text-sm font-medium text-[#1C1917]">
                Venue *
              </label>
              <input
                id="act-venue"
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g., CSE Seminar Hall"
                className={inputClass}
              />
              {fieldErrors.venue && (
                <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.venue}</p>
              )}
            </div>

            <div>
              <label htmlFor="act-count" className="block text-sm font-medium text-[#1C1917]">
                Participant Count *
              </label>
              <input
                id="act-count"
                type="number"
                min={1}
                max={5000}
                value={participantCount}
                onChange={(e) => setParticipantCount(e.target.value)}
                className={`${inputClass} font-mono tabular-nums`}
              />
              {fieldErrors.participantCount && (
                <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.participantCount}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="act-coord" className="block text-sm font-medium text-[#1C1917]">
                Faculty Coordinator *
              </label>
              <input
                id="act-coord"
                type="text"
                value={coordinator}
                onChange={(e) => setCoordinator(e.target.value)}
                placeholder="Enter faculty coordinator name"
                className={inputClass}
              />
              {fieldErrors.coordinator && (
                <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.coordinator}</p>
              )}
            </div>

            <div>
              <label htmlFor="act-resource" className="block text-sm font-medium text-[#1C1917]">
                Resource Person *
              </label>
              <input
                id="act-resource"
                type="text"
                value={resourcePerson}
                onChange={(e) => setResourcePerson(e.target.value)}
                placeholder="e.g., Ananya Rao, Principal Engineer"
                className={inputClass}
              />
              {fieldErrors.resourcePerson && (
                <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.resourcePerson}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="act-objectives" className="block text-sm font-medium text-[#1C1917]">
              Objectives *
            </label>
            <textarea
              id="act-objectives"
              rows={2}
              value={objectives}
              onChange={(e) => setObjectives(e.target.value)}
              placeholder="Key academic and technical goals of the event..."
              className={inputClass}
            />
            {fieldErrors.objectives && (
              <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.objectives}</p>
            )}
          </div>

          <div>
            <label htmlFor="act-desc" className="block text-sm font-medium text-[#1C1917]">
              Detailed Description *
            </label>
            <textarea
              id="act-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Walkthrough of sessions conducted, tools covered, and student participation..."
              className={inputClass}
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.description}</p>
            )}
          </div>

          <div>
            <label htmlFor="act-outcomes" className="block text-sm font-medium text-[#1C1917]">
              Outcomes *
            </label>
            <textarea
              id="act-outcomes"
              rows={2}
              value={outcomes}
              onChange={(e) => setOutcomes(e.target.value)}
              placeholder="Measurable takeaways, prototypes completed, or accreditation alignment..."
              className={inputClass}
            />
            {fieldErrors.outcomes && (
              <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.outcomes}</p>
            )}
          </div>

          {/* Photo upload with 4 MB total cap */}
          <div className="rounded-xl border border-[#E2DDD3] bg-[#F8F6F1] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="act-photos" className="text-sm font-medium text-[#1C1917]">
                Event Photographs (JPEG, PNG, WEBP · Max 4.00 MB total)
              </label>
              <span className="font-mono text-xs tabular-nums text-[#57534E]">
                {formatBytes(totalPendingBytes)} / 4.00 MB
              </span>
            </div>

            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2DDD3]">
              <div
                className={`h-full transition-all duration-200 ${
                  uploadPct > 90 ? 'bg-[#B45309]' : 'bg-[#1E3A8A]'
                }`}
                style={{ width: `${uploadPct}%` }}
              />
            </div>

            <label
              htmlFor="act-photos"
              className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#C7BFB1] bg-white px-4 py-3 text-sm font-medium text-[#1E3A8A] transition-colors hover:bg-[#F4F6FC]"
            >
              <Upload className="h-4 w-4" />
              Select Photographs
              <input
                id="act-photos"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {fieldErrors.photos && (
              <p className="mt-2 text-xs text-[#B91C1C]">{fieldErrors.photos}</p>
            )}

            {(existingVisiblePhotos.length > 0 || newPhotos.length > 0) && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {existingVisiblePhotos.map((photo) => (
                  <div
                    key={photo.id}
                    className="overflow-hidden rounded-lg border border-[#E2DDD3] bg-white"
                  >
                    <img
                      src={photo.url}
                      alt={photo.fileName}
                      referrerPolicy="no-referrer"
                      className="h-24 w-full object-cover"
                    />
                    <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                      <span className="truncate text-xs text-[#57534E]">{photo.fileName}</span>
                      <button
                        type="button"
                        onClick={() => setRemovedPhotoIds((prev) => [...prev, photo.id])}
                        aria-label={`Remove ${photo.fileName}`}
                        className="text-[#B91C1C] hover:opacity-75"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {newPhotos.map((photo, idx) => (
                  <div
                    key={`${photo.fileName}-${idx}`}
                    className="overflow-hidden rounded-lg border border-[#1E3A8A]/30 bg-white"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={photo.fileName}
                      className="h-24 w-full object-cover"
                    />
                    <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                      <span className="truncate text-xs text-[#1C1917]">
                        {photo.fileName} · {formatBytes(photo.sizeBytes)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setNewPhotos((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                        }
                        aria-label={`Remove ${photo.fileName}`}
                        className="text-[#B91C1C] hover:opacity-75"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#E2DDD3] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap rounded-lg border border-[#D6CEBE] px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F1EDE5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="whitespace-nowrap rounded-lg bg-[#1E3A8A] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#172E6E] disabled:opacity-60"
            >
              {submitting
                ? 'Saving...'
                : editingActivity
                  ? 'Save Changes'
                  : 'Create Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
