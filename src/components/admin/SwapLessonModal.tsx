import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeftRight, AlertTriangle, RotateCcw, Film, FileText, Image as ImageIcon, Youtube, CheckCircle2 } from 'lucide-react';
import { Lesson } from '../../types';
import { apiFetch } from '../../lib/api';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';

interface SwapHistoryItem {
  id: string;
  createdAt: string;
  undone: boolean;
  user?: { id: string; name: string; email: string } | null;
  lesson1: { id: string; lessonNumber: number; title: string } | null;
  lesson2: { id: string; lessonNumber: number; title: string } | null;
}

interface SwapLessonModalProps {
  isOpen: boolean;
  onClose: () => void;
  courseId: string;
  lessons: Lesson[];
  onSwapped: () => void;
}

function stripHtml(html?: string | null): string {
  if (!html) return '';
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function LessonPreviewCard({ lesson, label }: { lesson: Lesson | undefined; label: string }) {
  if (!lesson) {
    return (
      <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-4 text-center text-sm text-gray-500">
        Select {label} to preview its content
      </div>
    );
  }

  const textPreview = stripHtml(lesson.content);
  const mediaList = lesson.media || [];
  const youtubeCount = (lesson.youtubeUrl ? 1 : 0) + mediaList.filter((m) => m.type === 'YOUTUBE').length;
  const imageCount = mediaList.filter((m) => m.type === 'IMAGE').length;
  const videoCount = mediaList.filter((m) => m.type === 'VIDEO').length;
  const pdfCount = mediaList.filter((m) => m.type === 'PDF').length;

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          {label} · Lesson {lesson.lessonNumber}
        </span>
        <span className="text-[11px] text-gray-400 font-mono truncate max-w-[140px]" title={lesson.slug}>
          /{lesson.slug}
        </span>
      </div>

      <div>
        <h4 className="font-semibold text-gray-900 text-sm line-clamp-1">{lesson.title}</h4>
        {lesson.description && (
          <p className="text-xs text-gray-600 mt-0.5 line-clamp-2">{lesson.description}</p>
        )}
      </div>

      {textPreview ? (
        <p className="text-xs text-gray-500 bg-gray-50 rounded p-2 line-clamp-3">{textPreview}</p>
      ) : (
        <p className="text-xs italic text-gray-400">No rich text content</p>
      )}

      <div className="flex flex-wrap gap-2 pt-1 text-xs text-gray-600">
        {youtubeCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded bg-red-50 px-2 py-0.5 text-red-700">
            <Youtube className="w-3.5 h-3.5" /> {youtubeCount} YouTube
          </span>
        )}
        {imageCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-blue-700">
            <ImageIcon className="w-3.5 h-3.5" /> {imageCount} Image{imageCount > 1 ? 's' : ''}
          </span>
        )}
        {videoCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded bg-purple-50 px-2 py-0.5 text-purple-700">
            <Film className="w-3.5 h-3.5" /> {videoCount} Video{videoCount > 1 ? 's' : ''}
          </span>
        )}
        {pdfCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-amber-700">
            <FileText className="w-3.5 h-3.5" /> {pdfCount} PDF{pdfCount > 1 ? 's' : ''}
          </span>
        )}
        {!lesson.youtubeUrl && mediaList.length === 0 && (
          <span className="text-gray-400 italic">No media or video links</span>
        )}
      </div>

      <div className="pt-1 border-t border-gray-100 text-[11px] text-gray-500">
        QR Code &amp; Lesson #{lesson.lessonNumber} stay fixed
      </div>
    </div>
  );
}

export const SwapLessonModal: React.FC<SwapLessonModalProps> = ({
  isOpen,
  onClose,
  courseId,
  lessons,
  onSwapped,
}) => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'swap' | 'history'>('swap');
  const [lesson1Id, setLesson1Id] = useState('');
  const [lesson2Id, setLesson2Id] = useState('');
  const [swapping, setSwapping] = useState(false);

  const [history, setHistory] = useState<SwapHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [undoingId, setUndoingId] = useState<string | null>(null);

  const sortedLessons = [...lessons].sort((a, b) => a.lessonNumber - b.lessonNumber);
  const lesson1 = sortedLessons.find((l) => l.id === lesson1Id);
  const lesson2 = sortedLessons.find((l) => l.id === lesson2Id);

  const fetchHistory = useCallback(async () => {
    if (!courseId) return;
    setLoadingHistory(true);
    try {
      const data = await apiFetch<{ swaps: SwapHistoryItem[] }>(`/lessons/swap-history/${courseId}`);
      setHistory(data.swaps || []);
    } catch (err: any) {
      toast(err.message || 'Failed to load swap history', 'error');
    } finally {
      setLoadingHistory(false);
    }
  }, [courseId, toast]);

  useEffect(() => {
    if (isOpen && activeTab === 'history') {
      fetchHistory();
    }
  }, [isOpen, activeTab, fetchHistory]);

  const handleClose = () => {
    if (swapping || undoingId) return;
    setLesson1Id('');
    setLesson2Id('');
    setActiveTab('swap');
    onClose();
  };

  const handleSwap = async () => {
    if (!lesson1Id || !lesson2Id || lesson1Id === lesson2Id) return;
    setSwapping(true);
    try {
      await apiFetch('/lessons/swap', {
        method: 'POST',
        body: JSON.stringify({ lesson1Id, lesson2Id }),
      });
      toast('Lesson content swapped successfully. QR codes preserved.', 'success');
      setLesson1Id('');
      setLesson2Id('');
      onSwapped();
      onClose();
    } catch (err: any) {
      toast(err.message || 'Failed to swap lesson content', 'error');
    } finally {
      setSwapping(false);
    }
  };

  const handleUndo = async (auditId: string) => {
    setUndoingId(auditId);
    try {
      await apiFetch(`/lessons/swap/${auditId}/undo`, { method: 'POST' });
      toast('Swap undone. Original lesson content restored.', 'success');
      await fetchHistory();
      onSwapped();
    } catch (err: any) {
      toast(err.message || 'Failed to undo swap', 'error');
    } finally {
      setUndoingId(null);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Swap Lesson Content">
      <div className="space-y-4">
        <div className="flex border-b border-gray-200 gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('swap')}
            className={`pb-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'swap'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Swap Content
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`pb-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'history'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Swap History &amp; Undo
          </button>
        </div>

        {activeTab === 'swap' ? (
          <div className="space-y-4">
            <p className="text-xs text-gray-600 bg-indigo-50/60 border border-indigo-100 rounded-lg px-3 py-2">
              Exchange content between two lessons. Content is <strong>exchanged, not merged</strong> — lesson IDs, QR codes, slugs, and lesson numbers remain unchanged.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">First Lesson</label>
                <select
                  value={lesson1Id}
                  onChange={(e) => {
                    setLesson1Id(e.target.value);
                    if (e.target.value === lesson2Id) setLesson2Id('');
                  }}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">Select first lesson...</option>
                  {sortedLessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      Lesson {l.lessonNumber}: {l.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Second Lesson</label>
                <select
                  value={lesson2Id}
                  onChange={(e) => setLesson2Id(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">Select second lesson...</option>
                  {sortedLessons
                    .filter((l) => l.id !== lesson1Id)
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        Lesson {l.lessonNumber}: {l.title}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-3">
              <LessonPreviewCard lesson={lesson1} label="Source Lesson" />
              <div className="flex justify-center">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center border transition-all duration-300 ${
                    lesson1 && lesson2
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-md scale-105'
                      : 'bg-gray-100 text-gray-400 border-gray-200'
                  }`}
                  title="Content will be exchanged between these two lessons"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </div>
              </div>
              <LessonPreviewCard lesson={lesson2} label="Destination Lesson" />
            </div>

            <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Content-Only Exchange</p>
                <p className="mt-0.5">
                  This will exchange the complete content (title, description, rich text, YouTube video,
                  reading time, and all uploaded media/attachments) between the two selected lessons.
                  Their Lesson IDs, lesson numbers, public URLs, and QR codes will remain unchanged.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={handleClose} disabled={swapping}>
                Cancel
              </Button>
              <Button
                onClick={handleSwap}
                disabled={!lesson1Id || !lesson2Id || lesson1Id === lesson2Id || swapping}
              >
                <ArrowLeftRight className="w-4 h-4 mr-1.5" />
                {swapping ? 'Swapping...' : 'Confirm Swap'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {loadingHistory ? (
              <p className="text-sm text-gray-500 py-6 text-center">Loading swap history...</p>
            ) : history.length === 0 ? (
              <p className="text-sm text-gray-500 py-6 text-center">
                No lesson content swaps have been performed for this book yet.
              </p>
            ) : (
              <div className="divide-y divide-gray-200 max-h-80 overflow-y-auto">
                {history.map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="text-sm">
                      <p className="font-medium text-gray-900">
                        Lesson {item.lesson1?.lessonNumber ?? '?'} ({item.lesson1?.title ?? 'Unknown'})
                        {' ↔ '}
                        Lesson {item.lesson2?.lessonNumber ?? '?'} ({item.lesson2?.title ?? 'Unknown'})
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {new Date(item.createdAt).toLocaleString()}
                        {item.user?.name ? ` · by ${item.user.name}` : ''}
                      </p>
                    </div>

                    {item.undone ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">
                        <CheckCircle2 className="w-3.5 h-3.5 text-green-600" /> Undone
                      </span>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleUndo(item.id)}
                        disabled={undoingId === item.id}
                      >
                        <RotateCcw className="w-3.5 h-3.5 mr-1" />
                        {undoingId === item.id ? 'Undoing...' : 'Undo'}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={handleClose}>
                Close
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
