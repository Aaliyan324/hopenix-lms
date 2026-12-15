import React, { useState, useEffect, useMemo } from 'react';
import { Lesson } from '../../types';
import { apiFetch } from '../../lib/api';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { useToast } from '../ui/Toast';
import {
  GitMerge,
  AlertTriangle,
  ArrowRight,
  RotateCcw,
  Eye,
  CheckCircle2,
  FileText,
  Video,
  Image as ImageIcon,
  Clock,
} from 'lucide-react';

interface MergeHistoryItem {
  id: string;
  createdAt: string;
  sourceLessonId: string;
  sourceLessonTitle: string;
  sourceLessonNumber: number;
  destinationLessonId: string;
  destinationLessonTitle: string;
  destinationLessonNumber: number;
  placement: 'append' | 'prepend';
  createdMediaIds?: string[];
  undone?: boolean;
  undoneAt?: string | null;
  user?: { id: string; name: string; email: string } | null;
}

interface MergeLessonModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookId: string;
  lessons: Lesson[];
  onMerged: () => void;
}

export const MergeLessonModal: React.FC<MergeLessonModalProps> = ({
  isOpen,
  onClose,
  bookId,
  lessons,
  onMerged,
}) => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'merge' | 'history'>('merge');
  const [sourceLessonId, setSourceLessonId] = useState('');
  const [destinationLessonId, setDestinationLessonId] = useState('');
  const [placement, setPlacement] = useState<'append' | 'prepend'>('append');
  const [confirmStep, setConfirmStep] = useState(false);
  const [merging, setMerging] = useState(false);

  const [history, setHistory] = useState<MergeHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [undoingId, setUndoingId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setConfirmStep(false);
      if (lessons.length >= 2 && !sourceLessonId && !destinationLessonId) {
        setSourceLessonId(lessons[0].id);
        setDestinationLessonId(lessons[1].id);
      }
      fetchHistory();
    }
  }, [isOpen, bookId]);

  const fetchHistory = async () => {
    try {
      setLoadingHistory(true);
      const data = await apiFetch<{ history: MergeHistoryItem[] }>(`/lessons/merge/history/${bookId}`);
      setHistory(data.history || []);
    } catch {
      // Non-blocking
    } finally {
      setLoadingHistory(false);
    }
  };

  const sourceLesson = useMemo(
    () => lessons.find((l) => l.id === sourceLessonId) || null,
    [lessons, sourceLessonId]
  );
  const destinationLesson = useMemo(
    () => lessons.find((l) => l.id === destinationLessonId) || null,
    [lessons, destinationLessonId]
  );

  const isSameLesson = Boolean(sourceLessonId && destinationLessonId && sourceLessonId === destinationLessonId);

  const handleMerge = async () => {
    if (!sourceLesson || !destinationLesson || isSameLesson) return;

    try {
      setMerging(true);
      const res = await apiFetch<{ message: string }>('/lessons/merge', {
        method: 'POST',
        body: JSON.stringify({
          sourceLessonId,
          destinationLessonId,
          placement,
        }),
      });
      toast(res.message || 'Lesson content merged successfully!', 'success');
      setConfirmStep(false);
      await fetchHistory();
      onMerged();
      onClose();
    } catch (err: any) {
      toast(err.message || 'Failed to merge lesson content.', 'error');
    } finally {
      setMerging(false);
    }
  };

  const handleUndo = async (item: MergeHistoryItem) => {
    try {
      setUndoingId(item.id);
      const res = await apiFetch<{ message: string }>(`/lessons/merge/${item.id}/undo`, {
        method: 'POST',
      });
      toast(res.message || 'Merge undone successfully!', 'success');
      await fetchHistory();
      onMerged();
    } catch (err: any) {
      toast(err.message || 'Failed to undo merge.', 'error');
    } finally {
      setUndoingId(null);
    }
  };

  const previewSections = useMemo(() => {
    if (!sourceLesson || !destinationLesson) return [];
    const src = {
      label: `Source: Lesson ${sourceLesson.lessonNumber} — ${sourceLesson.title}`,
      description: sourceLesson.description,
      hasContent: Boolean(sourceLesson.content?.trim()),
      youtubeUrl: sourceLesson.youtubeUrl,
      mediaCount: sourceLesson.media?.length || 0,
      isSource: true,
    };
    const dst = {
      label: `Destination (Original): Lesson ${destinationLesson.lessonNumber} — ${destinationLesson.title}`,
      description: destinationLesson.description,
      hasContent: Boolean(destinationLesson.content?.trim()),
      youtubeUrl: destinationLesson.youtubeUrl,
      mediaCount: destinationLesson.media?.length || 0,
      isSource: false,
    };
    return placement === 'prepend' ? [src, dst] : [dst, src];
  }, [sourceLesson, destinationLesson, placement]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Merge / Copy Lesson Content">
      <div className="space-y-5">
        {/* Tabs */}
        <div className="flex border-b border-stone-200 gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('merge')}
            className={`pb-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'merge'
                ? 'border-stone-900 text-stone-900'
                : 'border-transparent text-stone-500 hover:text-stone-700'
            }`}
          >
            <GitMerge className="w-4 h-4" />
            Merge Content
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`pb-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'history'
                ? 'border-stone-900 text-stone-900'
                : 'border-transparent text-stone-500 hover:text-stone-700'
            }`}
          >
            <Clock className="w-4 h-4" />
            Merge History &amp; Undo
            {history.filter((h) => !h.undone).length > 0 && (
              <Badge variant="slate">{history.filter((h) => !h.undone).length}</Badge>
            )}
          </button>
        </div>

        {activeTab === 'merge' ? (
          <div className="space-y-5">
            <p className="text-sm text-stone-600">
              Copy content, videos, and downloadable resources from a source lesson into a destination lesson.
              Both lessons&apos; existing QR codes, URLs, and original content remain intact.
            </p>

            {/* Lesson Selectors */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1.5">
                  Source Lesson (Copy From)
                </label>
                <select
                  value={sourceLessonId}
                  onChange={(e) => {
                    setSourceLessonId(e.target.value);
                    setConfirmStep(false);
                  }}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900"
                >
                  <option value="">Select source lesson...</option>
                  {lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      Lesson {l.lessonNumber}: {l.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1.5">
                  Destination Lesson (Merge Into)
                </label>
                <select
                  value={destinationLessonId}
                  onChange={(e) => {
                    setDestinationLessonId(e.target.value);
                    setConfirmStep(false);
                  }}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900"
                >
                  <option value="">Select destination lesson...</option>
                  {lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      Lesson {l.lessonNumber}: {l.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {isSameLesson && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Source and destination lessons cannot be the same.
              </div>
            )}

            {/* Placement */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2">
                Content Placement
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPlacement('append')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    placement === 'append'
                      ? 'border-stone-900 bg-stone-50 ring-1 ring-stone-900'
                      : 'border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <div className="text-sm font-semibold text-stone-900">Append (After)</div>
                  <div className="text-xs text-stone-500 mt-0.5">
                    Add source lesson content after destination&apos;s existing content.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPlacement('prepend')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    placement === 'prepend'
                      ? 'border-stone-900 bg-stone-50 ring-1 ring-stone-900'
                      : 'border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <div className="text-sm font-semibold text-stone-900">Prepend (Before)</div>
                  <div className="text-xs text-stone-500 mt-0.5">
                    Add source lesson content before destination&apos;s existing content.
                  </div>
                </button>
              </div>
            </div>

            {/* Preview */}
            {sourceLesson && destinationLesson && !isSameLesson && (
              <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-600">
                    <Eye className="w-4 h-4" />
                    Resulting Content Preview (when scanning Lesson {destinationLesson.lessonNumber}&apos;s QR)
                  </div>
                </div>
                <div className="space-y-2.5">
                  {previewSections.map((sec, idx) => (
                    <div
                      key={idx}
                      className={`rounded-xl border p-3 ${
                        sec.isSource ? 'bg-amber-50/60 border-amber-200' : 'bg-white border-stone-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-stone-900">{sec.label}</span>
                        <Badge variant={sec.isSource ? 'warning' : 'slate'}>
                          {sec.isSource ? 'Added Content' : 'Original'}
                        </Badge>
                      </div>
                      {sec.description && (
                        <p className="text-xs text-stone-600 mt-1 line-clamp-2">{sec.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-stone-500">
                        <span className="inline-flex items-center gap-1">
                          <FileText className="w-3.5 h-3.5" />
                          {sec.hasContent ? 'Rich text included' : 'No text body'}
                        </span>
                        {sec.youtubeUrl && (
                          <span className="inline-flex items-center gap-1">
                            <Video className="w-3.5 h-3.5" />
                            YouTube video
                          </span>
                        )}
                        {sec.mediaCount > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <ImageIcon className="w-3.5 h-3.5" />
                            {sec.mediaCount} media file{sec.mediaCount > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Warning & Confirmation */}
            {confirmStep && sourceLesson && destinationLesson && !isSameLesson && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-2">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-900">
                    <p className="font-semibold">Confirm Lesson Content Merge</p>
                    <p className="text-xs text-amber-800 mt-1">
                      Destination lesson <strong>&ldquo;{destinationLesson.title}&rdquo;</strong> will now display
                      additional content from <strong>&ldquo;{sourceLesson.title}&rdquo;</strong>. Both lessons&apos;
                      existing QR codes will remain unchanged, and you can undo this merge anytime from the
                      Merge History tab.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Footer Actions */}
            <div className="flex justify-end gap-3 pt-2 border-t border-stone-200">
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              {!confirmStep ? (
                <Button
                  type="button"
                  disabled={!sourceLesson || !destinationLesson || isSameLesson}
                  onClick={() => setConfirmStep(true)}
                >
                  Review &amp; Confirm
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              ) : (
                <Button type="button" onClick={handleMerge} loading={merging}>
                  <GitMerge className="w-4 h-4 mr-1.5" />
                  Confirm Merge
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {loadingHistory ? (
              <p className="text-sm text-stone-500 py-6 text-center">Loading merge history...</p>
            ) : history.length === 0 ? (
              <p className="text-sm text-stone-500 py-6 text-center">
                No lesson merges have been performed for this book yet.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-stone-200 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-stone-900">
                        <span>
                          Lesson {item.sourceLessonNumber}: {item.sourceLessonTitle}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-stone-400" />
                        <span>
                          Lesson {item.destinationLessonNumber}: {item.destinationLessonTitle}
                        </span>
                        <Badge variant={item.undone ? 'slate' : 'success'}>
                          {item.undone ? 'Undone' : 'Active'}
                        </Badge>
                      </div>
                      <div className="text-xs text-stone-500">
                        {item.placement === 'prepend' ? 'Prepended' : 'Appended'} on{' '}
                        {new Date(item.createdAt).toLocaleString()}
                        {item.user?.name ? ` by ${item.user.name}` : ''}
                      </div>
                    </div>
                    {!item.undone ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        loading={undoingId === item.id}
                        onClick={() => handleUndo(item)}
                      >
                        <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                        Undo Merge
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-stone-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Restored
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
