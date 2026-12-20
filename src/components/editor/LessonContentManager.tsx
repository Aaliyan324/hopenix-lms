import React, { useState, useRef } from 'react';
import {
  Plus,
  Youtube,
  Image as ImageIcon,
  Film,
  FileText,
  Trash2,
  Pencil,
  Check,
  X,
  Upload,
  Loader2,
  ExternalLink,
  AlertCircle,
  Layers,
  Play,
} from 'lucide-react';
import { Media, MediaType } from '../../types';
import { apiFetch } from '../../lib/api';
import { extractYouTubeVideoId } from './YouTubeVideoSection';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { useToast } from '../ui/Toast';

export interface PendingYouTubeItem {
  tempId: string;
  url: string;
  videoId: string;
  title: string;
}

interface LessonContentManagerProps {
  /** Existing lesson ID when editing; undefined when creating a new lesson */
  lessonId?: string;
  /** Legacy single youtubeUrl on the Lesson record (backward compatibility) */
  legacyYoutubeUrl?: string | null;
  onLegacyYoutubeChange?: (url: string | null, videoId: string | null) => void;
  /** Existing media items from the database */
  media: Media[];
  onMediaAdded: (media: Media) => void;
  onMediaUpdated: (media: Media) => void;
  onMediaDeleted: (mediaId: string) => void;
  /** For new lesson creation before lessonId exists */
  pendingYouTubeItems?: PendingYouTubeItem[];
  onPendingYouTubeAdd?: (item: PendingYouTubeItem) => void;
  onPendingYouTubeUpdate?: (tempId: string, url: string, videoId: string, title: string) => void;
  onPendingYouTubeRemove?: (tempId: string) => void;
}

type AddContentType = 'YOUTUBE' | 'IMAGE' | 'VIDEO' | 'PDF';

function formatBytes(bytes: number): string {
  if (!bytes || bytes === 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const LessonContentManager: React.FC<LessonContentManagerProps> = ({
  lessonId,
  legacyYoutubeUrl,
  onLegacyYoutubeChange,
  media,
  onMediaAdded,
  onMediaUpdated,
  onMediaDeleted,
  pendingYouTubeItems = [],
  onPendingYouTubeAdd,
  onPendingYouTubeUpdate,
  onPendingYouTubeRemove,
}) => {
  const { toast: showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isAdding, setIsAdding] = useState(false);
  const [selectedType, setSelectedType] = useState<AddContentType>('YOUTUBE');

  // YouTube add form state
  const [ytUrl, setYtUrl] = useState('');
  const [ytTitle, setYtTitle] = useState('');
  const [ytError, setYtError] = useState<string | null>(null);
  const [isSubmittingYt, setIsSubmittingYt] = useState(false);

  // File upload state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Inline edit state for YouTube items (keyed by id or 'legacy' or tempId)
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editUrl, setEditUrl] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'media'; item: Media }
    | { kind: 'legacy' }
    | { kind: 'pending'; tempId: string; title: string }
    | null
  >(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [playingVideoKey, setPlayingVideoKey] = useState<string | null>(null);

  const legacyVideoId = legacyYoutubeUrl ? extractYouTubeVideoId(legacyYoutubeUrl) : null;
  const youtubeMedia = media.filter((m) => m.type === 'YOUTUBE');
  const fileMedia = media.filter((m) => m.type !== 'YOUTUBE');

  const totalItems =
    (legacyVideoId ? 1 : 0) + youtubeMedia.length + fileMedia.length + pendingYouTubeItems.length;

  const resetAddForm = () => {
    setYtUrl('');
    setYtTitle('');
    setYtError(null);
    setUploadError(null);
    setIsAdding(false);
  };

  const handleAddYouTube = async (e?: React.SyntheticEvent) => {
    if (e) e.preventDefault();
    if (isSubmittingYt) return;

    setYtError(null);
    const trimmedUrl = ytUrl.trim();
    if (!trimmedUrl) {
      setYtError('Please enter a YouTube URL.');
      return;
    }

    const videoId = extractYouTubeVideoId(trimmedUrl);
    if (!videoId) {
      setYtError('Please enter a valid YouTube video URL (e.g., youtube.com/watch?v=... or youtu.be/...).');
      return;
    }

    const title = ytTitle.trim() || `YouTube Video (${videoId})`;

    if (!lessonId) {
      // Creating a new lesson: store in pending list
      if (onPendingYouTubeAdd) {
        onPendingYouTubeAdd({
          tempId: `pending-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url: trimmedUrl,
          videoId,
          title,
        });
        showToast('YouTube video added to lesson.', 'success');
        resetAddForm();
      }
      return;
    }

    setIsSubmittingYt(true);
    try {
      const res = await apiFetch<{ media: Media }>('/media/youtube', {
        method: 'POST',
        body: JSON.stringify({ lessonId, url: trimmedUrl, title }),
      });
      onMediaAdded(res.media);
      showToast('YouTube video added successfully.', 'success');
      resetAddForm();
    } catch (err: any) {
      setYtError(err.message || 'Failed to add YouTube video.');
      showToast(err.message || 'Failed to add YouTube video.', 'error');
    } finally {
      setIsSubmittingYt(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || isUploading) return;

    if (!lessonId) {
      setUploadError('Please save the lesson first before uploading files.');
      return;
    }

    setUploadError(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('lessonId', lessonId);

      const res = await apiFetch<{ media: Media }>('/media/upload', {
        method: 'POST',
        body: formData,
      });
      onMediaAdded(res.media);
      showToast(`${file.name} uploaded successfully.`, 'success');
      resetAddForm();
    } catch (err: any) {
      const msg = err.message || 'File upload failed. Please try again.';
      setUploadError(msg);
      showToast(msg, 'error');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const startEdit = (key: string, currentUrl: string, currentTitle: string) => {
    setEditingKey(key);
    setEditUrl(currentUrl);
    setEditTitle(currentTitle);
    setEditError(null);
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setEditUrl('');
    setEditTitle('');
    setEditError(null);
  };

  const saveEdit = async () => {
    if (!editingKey || isSavingEdit) return;
    setEditError(null);

    const trimmedUrl = editUrl.trim();
    const videoId = extractYouTubeVideoId(trimmedUrl);
    if (!videoId) {
      setEditError('Please enter a valid YouTube URL.');
      return;
    }

    if (editingKey === 'legacy') {
      onLegacyYoutubeChange?.(trimmedUrl, videoId);
      showToast('YouTube video updated.', 'success');
      cancelEdit();
      return;
    }

    if (editingKey.startsWith('pending-')) {
      onPendingYouTubeUpdate?.(editingKey, trimmedUrl, videoId, editTitle.trim() || `YouTube Video (${videoId})`);
      showToast('YouTube video updated.', 'success');
      cancelEdit();
      return;
    }

    setIsSavingEdit(true);
    try {
      const res = await apiFetch<{ media: Media }>(`/media/${editingKey}`, {
        method: 'PUT',
        body: JSON.stringify({
          url: trimmedUrl,
          title: editTitle.trim() || `YouTube Video (${videoId})`,
        }),
      });
      onMediaUpdated(res.media);
      showToast('YouTube video updated.', 'success');
      cancelEdit();
    } catch (err: any) {
      setEditError(err.message || 'Failed to update YouTube video.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);

    try {
      if (deleteTarget.kind === 'legacy') {
        onLegacyYoutubeChange?.(null, null);
        showToast('YouTube video removed.', 'success');
      } else if (deleteTarget.kind === 'pending') {
        onPendingYouTubeRemove?.(deleteTarget.tempId);
        showToast('YouTube video removed.', 'success');
      } else {
        await apiFetch(`/media/${deleteTarget.item.id}`, { method: 'DELETE' });
        onMediaDeleted(deleteTarget.item.id);
        showToast('Content item removed.', 'success');
      }
      setDeleteTarget(null);
    } catch (err: any) {
      showToast(err.message || 'Failed to remove content item.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const acceptForType = (type: AddContentType) => {
    if (type === 'IMAGE') return 'image/*';
    if (type === 'VIDEO') return 'video/*';
    if (type === 'PDF') return 'application/pdf,.pdf';
    return '*/*';
  };

  const renderTypeBadge = (type: MediaType) => {
    switch (type) {
      case 'YOUTUBE':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 border border-red-200">
            <Youtube className="w-3 h-3" /> YouTube
          </span>
        );
      case 'IMAGE':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 border border-blue-200">
            <ImageIcon className="w-3 h-3" /> Image
          </span>
        );
      case 'VIDEO':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2.5 py-0.5 text-xs font-medium text-purple-700 border border-purple-200">
            <Film className="w-3 h-3" /> Video
          </span>
        );
      case 'PDF':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 border border-amber-200">
            <FileText className="w-3 h-3" /> PDF
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-indigo-600" />
          <div>
            <h3 className="text-sm font-semibold text-gray-900">
              Lesson Content ({totalItems})
            </h3>
            <p className="text-xs text-gray-500">
              Add unlimited YouTube videos, images, videos, and PDF documents.
            </p>
          </div>
        </div>
        {!isAdding && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setIsAdding(true)}
            className="inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Content
          </Button>
        )}
      </div>

      {/* Add Content Panel */}
      {isAdding && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-4 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-gray-900">Add New Content</span>
            <button
              type="button"
              onClick={resetAddForm}
              className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
              aria-label="Close add content panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Type Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { type: 'YOUTUBE', label: 'YouTube Video', icon: Youtube, color: 'text-red-600' },
                { type: 'IMAGE', label: 'Image', icon: ImageIcon, color: 'text-blue-600' },
                { type: 'VIDEO', label: 'Video File', icon: Film, color: 'text-purple-600' },
                { type: 'PDF', label: 'PDF Document', icon: FileText, color: 'text-amber-600' },
              ] as const
            ).map(({ type, label, icon: Icon, color }) => {
              const active = selectedType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setSelectedType(type);
                    setYtError(null);
                    setUploadError(null);
                  }}
                  className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-all ${
                    active
                      ? 'border-indigo-600 bg-white text-indigo-700 shadow-sm ring-1 ring-indigo-600'
                      : 'border-gray-200 bg-white/70 text-gray-700 hover:bg-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${color}`} />
                  {label}
                </button>
              );
            })}
          </div>

          {/* YouTube Form */}
          {selectedType === 'YOUTUBE' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Video Title (optional)
                  </label>
                  <input
                    type="text"
                    value={ytTitle}
                    onChange={(e) => setYtTitle(e.target.value)}
                    placeholder="e.g., Part 1: Introduction"
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    YouTube URL <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={ytUrl}
                    onChange={(e) => {
                      setYtUrl(e.target.value);
                      if (ytError) setYtError(null);
                    }}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {ytError && (
                <div className="flex items-center gap-1.5 text-xs text-red-600">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{ytError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={resetAddForm}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={isSubmittingYt}
                  onClick={handleAddYouTube}
                >
                  {isSubmittingYt ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                      Adding...
                    </>
                  ) : (
                    'Add YouTube Video'
                  )}
                </Button>
              </div>
            </div>
          ) : (
            /* File Upload Form */
            <div className="space-y-3">
              {!lessonId ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  Save the lesson first to upload {selectedType.toLowerCase()} files. You can add YouTube videos now.
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-white p-6 text-center">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={acceptForType(selectedType)}
                    onChange={handleFileSelect}
                    className="hidden"
                    disabled={isUploading}
                  />
                  {isUploading ? (
                    <div className="flex flex-col items-center gap-2 text-indigo-600">
                      <Loader2 className="w-7 h-7 animate-spin" />
                      <span className="text-sm font-medium">Uploading file...</span>
                    </div>
                  ) : (
                    <>
                      <Upload className="w-7 h-7 text-gray-400 mb-2" />
                      <p className="text-sm font-medium text-gray-700">
                        Choose a {selectedType.toLowerCase()} file to upload
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5 mb-3">
                        Max file size: 100 MB
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Select File
                      </Button>
                    </>
                  )}
                </div>
              )}

              {uploadError && (
                <div className="flex items-center gap-1.5 text-xs text-red-600">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {totalItems === 0 && !isAdding && (
        <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50/70 p-8 text-center">
          <Layers className="w-8 h-8 text-gray-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-gray-700">No content added yet</p>
          <p className="text-xs text-gray-500 mt-1 mb-4">
            Click &ldquo;Add Content&rdquo; to attach YouTube videos, images, videos, or PDFs.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => setIsAdding(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            Add Content
          </Button>
        </div>
      )}

      {/* Content List */}
      {totalItems > 0 && (
        <div className="space-y-2.5">
          {/* Legacy Single YouTube Video (if present) */}
          {legacyVideoId && legacyYoutubeUrl && (
            <div className="rounded-xl border border-gray-200 bg-white p-3.5 shadow-sm">
              {editingKey === 'legacy' ? (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={editUrl}
                    onChange={(e) => setEditUrl(e.target.value)}
                    placeholder="YouTube URL"
                    className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                  />
                  {editError && <p className="text-xs text-red-600">{editError}</p>}
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={cancelEdit}>
                      Cancel
                    </Button>
                    <Button type="button" variant="primary" size="sm" onClick={saveEdit}>
                      <Check className="w-3.5 h-3.5 mr-1" /> Save
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={`https://img.youtube.com/vi/${legacyVideoId}/mqdefault.jpg`}
                      alt="YouTube thumbnail"
                      className="w-20 h-12 rounded-lg object-cover border border-gray-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        {renderTypeBadge('YOUTUBE')}
                        <span className="text-xs text-gray-400">Primary</span>
                      </div>
                      <p className="text-sm font-medium text-gray-900 truncate">
                        YouTube Video ({legacyVideoId})
                      </p>
                      <p className="text-xs text-gray-500 truncate">{legacyYoutubeUrl}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPlayingVideoKey(playingVideoKey === 'legacy' ? null : 'legacy')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                      title={playingVideoKey === 'legacy' ? 'Hide video' : 'Watch video'}
                    >
                      {playingVideoKey === 'legacy' ? (
                        <>
                          <X className="w-3.5 h-3.5" />
                          <span>Hide</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Watch</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit('legacy', legacyYoutubeUrl, `YouTube Video (${legacyVideoId})`)}
                      className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                      title="Edit"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ kind: 'legacy' })}
                      className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Remove"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
              {playingVideoKey === 'legacy' && editingKey !== 'legacy' && (
                <div className="mt-3 aspect-video w-full overflow-hidden rounded-lg border border-gray-200 bg-black">
                  <iframe
                    src={`https://www.youtube.com/embed/${legacyVideoId}?rel=0`}
                    title={`YouTube Video (${legacyVideoId})`}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              )}
            </div>
          )}

          {/* Pending YouTube Items (for new lesson creation) */}
          {pendingYouTubeItems.map((item) => (
            <div key={item.tempId} className="rounded-xl border border-gray-200 bg-white p-3.5 shadow-sm">
              {editingKey === item.tempId ? (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="Title"
                    className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                  />
                  <input
                    type="text"
                    value={editUrl}
                    onChange={(e) => setEditUrl(e.target.value)}
                    placeholder="YouTube URL"
                    className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                  />
                  {editError && <p className="text-xs text-red-600">{editError}</p>}
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={cancelEdit}>
                      Cancel
                    </Button>
                    <Button type="button" variant="primary" size="sm" onClick={saveEdit}>
                      <Check className="w-3.5 h-3.5 mr-1" /> Save
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={`https://img.youtube.com/vi/${item.videoId}/mqdefault.jpg`}
                      alt={item.title}
                      className="w-20 h-12 rounded-lg object-cover border border-gray-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        {renderTypeBadge('YOUTUBE')}
                      </div>
                      <p className="text-sm font-medium text-gray-900 truncate">{item.title}</p>
                      <p className="text-xs text-gray-500 truncate">{item.url}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPlayingVideoKey(playingVideoKey === item.tempId ? null : item.tempId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                      title={playingVideoKey === item.tempId ? 'Hide video' : 'Watch video'}
                    >
                      {playingVideoKey === item.tempId ? (
                        <>
                          <X className="w-3.5 h-3.5" />
                          <span>Hide</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Watch</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(item.tempId, item.url, item.title)}
                      className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                      title="Edit"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ kind: 'pending', tempId: item.tempId, title: item.title })}
                      className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Remove"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
              {playingVideoKey === item.tempId && editingKey !== item.tempId && (
                <div className="mt-3 aspect-video w-full overflow-hidden rounded-lg border border-gray-200 bg-black">
                  <iframe
                    src={`https://www.youtube.com/embed/${item.videoId}?rel=0`}
                    title={item.title}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              )}
            </div>
          ))}

          {/* Saved YouTube Media Items */}
          {youtubeMedia.map((item) => {
            const vid = extractYouTubeVideoId(item.url);
            return (
              <div key={item.id} className="rounded-xl border border-gray-200 bg-white p-3.5 shadow-sm">
                {editingKey === item.id ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="Video title"
                      className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      value={editUrl}
                      onChange={(e) => setEditUrl(e.target.value)}
                      placeholder="YouTube URL"
                      className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                    />
                    {editError && <p className="text-xs text-red-600">{editError}</p>}
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={cancelEdit}>
                        Cancel
                      </Button>
                      <Button type="button" variant="primary" size="sm" onClick={saveEdit} disabled={isSavingEdit}>
                        {isSavingEdit ? 'Saving...' : 'Save'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {vid ? (
                        <img
                          src={`https://img.youtube.com/vi/${vid}/mqdefault.jpg`}
                          alt={item.name}
                          className="w-20 h-12 rounded-lg object-cover border border-gray-200 shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-12 rounded-lg bg-red-50 flex items-center justify-center shrink-0">
                          <Youtube className="w-5 h-5 text-red-600" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          {renderTypeBadge('YOUTUBE')}
                        </div>
                        <p className="text-sm font-medium text-gray-900 truncate">{item.name}</p>
                        <p className="text-xs text-gray-500 truncate">{item.url}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {vid && (
                        <button
                          type="button"
                          onClick={() => setPlayingVideoKey(playingVideoKey === item.id ? null : item.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                          title={playingVideoKey === item.id ? 'Hide video' : 'Watch video'}
                        >
                          {playingVideoKey === item.id ? (
                            <>
                              <X className="w-3.5 h-3.5" />
                              <span>Hide</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Watch</span>
                            </>
                          )}
                        </button>
                      )}
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                        title="Open on YouTube"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => startEdit(item.id, item.url, item.name)}
                        className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Edit"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ kind: 'media', item })}
                        className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Remove"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
                {vid && playingVideoKey === item.id && editingKey !== item.id && (
                  <div className="mt-3 aspect-video w-full overflow-hidden rounded-lg border border-gray-200 bg-black">
                    <iframe
                      src={`https://www.youtube.com/embed/${vid}?rel=0`}
                      title={item.name}
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                )}
              </div>
            );
          })}

          {/* Uploaded File Media Items (IMAGE, VIDEO, PDF) */}
          {fileMedia.map((item) => (
            <div key={item.id} className="rounded-xl border border-gray-200 bg-white p-3.5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {item.type === 'IMAGE' ? (
                    <img
                      src={item.url}
                      alt={item.name}
                      className="w-20 h-12 rounded-lg object-cover border border-gray-200 shrink-0"
                    />
                  ) : item.type === 'VIDEO' ? (
                    <div className="w-20 h-12 rounded-lg bg-purple-50 flex items-center justify-center shrink-0">
                      <Film className="w-5 h-5 text-purple-600" />
                    </div>
                  ) : (
                    <div className="w-20 h-12 rounded-lg bg-amber-50 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5 text-amber-600" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      {renderTypeBadge(item.type)}
                      {item.size > 0 && (
                        <span className="text-xs text-gray-400">{formatBytes(item.size)}</span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-gray-900 truncate">{item.name}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                    title="Open file"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ kind: 'media', item })}
                    className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Confirmation Dialog for Removal */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Remove Content Item"
        message={
          deleteTarget?.kind === 'media'
            ? `Are you sure you want to remove "${deleteTarget.item.name}"? This cannot be undone.`
            : 'Are you sure you want to remove this YouTube video from the lesson?'
        }
        confirmText="Remove"
        loading={isDeleting}
      />
    </div>
  );
};
