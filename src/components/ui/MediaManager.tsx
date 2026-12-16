import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Download,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Link2,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type { MediaAttachment, MediaKind } from '../../types/artic';
import { uploadMediaFileApi } from '../../lib/localAuthClient';
import { Modal } from './SharedUI';

export function isSafeMediaHref(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/api/media/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function inferKindFromUrl(url: string): MediaKind {
  const lower = url.toLowerCase();
  if (/\.(mp4|webm|mov)(\?|$)/.test(lower)) return 'video';
  if (/\.(jpg|jpeg|png|webp|gif)(\?|$)/.test(lower)) return 'foto';
  return 'dokumen';
}

export function MediaPreviewModal({
  item,
  onClose,
}: {
  item: { title: string; url: string; mediaType: MediaKind; caption?: string } | null;
  onClose: () => void;
}) {
  const safe = item && isSafeMediaHref(item.url);

  return (
    <Modal
      open={Boolean(item && safe)}
      onClose={onClose}
      title={item?.title || 'Pratinjau Media'}
      subtitle={item?.caption}
      maxWidth="max-w-3xl"
    >
      {item && safe && (
        <div className="space-y-4">
          {item.mediaType === 'foto' ? (
            <div className="bg-slate-50 border border-slate-200/75 rounded-xl p-2 flex items-center justify-center max-h-[65vh] overflow-hidden">
              <img
                src={item.url}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="max-h-[60vh] w-auto object-contain rounded-lg"
              />
            </div>
          ) : item.mediaType === 'video' ? (
            <div className="bg-slate-900 border border-slate-200/75 rounded-xl overflow-hidden">
              <video
                src={item.url}
                controls
                playsInline
                className="w-full max-h-[60vh] mx-auto"
              />
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200/75 rounded-xl p-6 text-center space-y-3">
              <FileText className="w-10 h-10 text-[#0b2f63] mx-auto" />
              <p className="text-sm font-semibold text-slate-900">{item.title}</p>
              <p className="text-xs text-slate-500">
                Klik tombol di bawah untuk membuka atau mengunduh dokumen lampiran.
              </p>
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300/75 hover:bg-slate-50 rounded-lg"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Buka di Tab Baru
            </a>
            <a
              href={item.url}
              download={item.title}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Berkas
            </a>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function MediaGalleryStrip({
  fotoJuaraUrl,
  fotoJuaraTitle = 'Foto Juara',
  attachments = [],
  compact = false,
}: {
  fotoJuaraUrl?: string;
  fotoJuaraTitle?: string;
  attachments?: MediaAttachment[];
  compact?: boolean;
}) {
  const [preview, setPreview] = useState<{
    title: string;
    url: string;
    mediaType: MediaKind;
    caption?: string;
  } | null>(null);

  const validAttachments = useMemo(
    () => (attachments || []).filter((m) => isSafeMediaHref(m.url)),
    [attachments]
  );
  const hasFotoJuara = isSafeMediaHref(fotoJuaraUrl);

  if (!hasFotoJuara && validAttachments.length === 0) {
    return null;
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {hasFotoJuara && (
          <button
            type="button"
            onClick={() =>
              setPreview({
                title: fotoJuaraTitle,
                url: fotoJuaraUrl!,
                mediaType: 'foto',
              })
            }
            className={`group relative rounded-lg overflow-hidden border border-amber-300/75 bg-amber-50 hover:border-amber-500 transition-colors shrink-0 ${
              compact ? 'w-12 h-12' : 'w-16 h-16'
            }`}
            title={`Lihat ${fotoJuaraTitle}`}
          >
            <img
              src={fotoJuaraUrl}
              alt={fotoJuaraTitle}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <span className="absolute bottom-0 inset-x-0 bg-amber-950/75 text-[9px] font-semibold text-amber-100 px-1 py-0.5 truncate text-center">
              Juara
            </span>
          </button>
        )}

        {validAttachments.map((m) =>
          m.mediaType === 'foto' ? (
            <button
              key={m.id}
              type="button"
              onClick={() =>
                setPreview({
                  title: m.name,
                  url: m.url,
                  mediaType: 'foto',
                  caption: m.caption,
                })
              }
              className={`group relative rounded-lg overflow-hidden border border-slate-200/75 bg-slate-100 hover:border-[#0b2f63] transition-colors shrink-0 ${
                compact ? 'w-12 h-12' : 'w-16 h-16'
              }`}
              title={m.caption || m.name}
            >
              <img
                src={m.url}
                alt={m.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </button>
          ) : (
            <button
              key={m.id}
              type="button"
              onClick={() =>
                setPreview({
                  title: m.name,
                  url: m.url,
                  mediaType: m.mediaType,
                  caption: m.caption,
                })
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200/75 rounded-lg transition-colors max-w-[190px]"
              title={m.name}
            >
              {m.mediaType === 'video' ? (
                <Film className="w-3.5 h-3.5 text-sky-700 shrink-0" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              )}
              <span className="truncate">{m.name}</span>
            </button>
          )
        )}
      </div>

      <MediaPreviewModal item={preview} onClose={() => setPreview(null)} />
    </>
  );
}

export function FotoJuaraField({
  label = 'Foto Juara / Penyerahan Penghargaan',
  value,
  onChange,
}: {
  label?: string;
  value?: string;
  onChange: (nextUrl: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      const uploaded = await uploadMediaFileApi(null, file, label);
      onChange(uploaded.url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah foto juara.');
    } finally {
      setUploading(false);
    }
  };

  const hasPhoto = isSafeMediaHref(value);

  return (
    <div className="border border-slate-200/75 rounded-xl p-3.5 bg-slate-50/60 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-amber-700" />
          <span className="text-xs font-semibold text-slate-800">{label}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0b2f63] hover:bg-[#08244d] rounded-lg disabled:opacity-60"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            {uploading ? 'Mengunggah...' : hasPhoto ? 'Ganti Foto Juara' : 'Upload Foto Juara'}
          </button>
          {hasPhoto && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200/75 hover:bg-rose-50 rounded-lg"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus
            </button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
          onChange={handleFile}
          className="hidden"
        />
      </div>

      {hasPhoto && (
        <div className="flex items-center gap-3 bg-white border border-slate-200/75 rounded-lg p-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200/75 shrink-0"
          >
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </button>
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-semibold text-slate-800">Foto juara terpasang</p>
            <p className="text-[11px] text-slate-500 truncate">{value}</p>
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200/75 rounded-lg px-3 py-2">
          {errorMsg}
        </p>
      )}

      <MediaPreviewModal
        item={
          previewOpen && hasPhoto
            ? { title: label, url: value!, mediaType: 'foto' }
            : null
        }
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}

export function MediaUploadField({
  label = 'Lampiran Foto, Video & Dokumen',
  helperText = 'Unggah foto kegiatan (JPG/PNG/WEBP), video (MP4/WEBM/MOV), atau dokumen (PDF/DOCX/XLSX), maksimal 15 MB per berkas.',
  value = [],
  onChange,
  acceptTypes = 'all',
  maxItems = 12,
}: {
  label?: string;
  helperText?: string;
  value?: MediaAttachment[];
  onChange: (next: MediaAttachment[]) => void;
  acceptTypes?: 'all' | 'photo-video';
  maxItems?: number;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkKind, setLinkKind] = useState<MediaKind>('foto');
  const [preview, setPreview] = useState<{
    title: string;
    url: string;
    mediaType: MediaKind;
    caption?: string;
  } | null>(null);

  const acceptAttr =
    acceptTypes === 'photo-video'
      ? '.jpg,.jpeg,.png,.webp,.gif,.mp4,.webm,.mov,image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime'
      : '.jpg,.jpeg,.png,.webp,.gif,.mp4,.webm,.mov,.pdf,.doc,.docx,.xls,.xlsx,.txt';

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setErrorMsg(null);
    const remaining = Math.max(0, maxItems - value.length);
    if (remaining === 0) {
      setErrorMsg(`Maksimal ${maxItems} lampiran per data.`);
      return;
    }

    setUploading(true);
    try {
      const nextList = [...value];
      for (const file of files.slice(0, remaining)) {
        const uploaded = await uploadMediaFileApi(null, file);
        nextList.push(uploaded);
      }
      onChange(nextList);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah berkas.');
    } finally {
      setUploading(false);
    }
  };

  const handleAddExternalLink = () => {
    setErrorMsg(null);
    const trimmed = linkUrl.trim();
    if (!isSafeMediaHref(trimmed)) {
      setErrorMsg('URL harus diawali https://, http://, atau /api/media/.');
      return;
    }
    if (value.length >= maxItems) {
      setErrorMsg(`Maksimal ${maxItems} lampiran per data.`);
      return;
    }
    const inferred = linkKind || inferKindFromUrl(trimmed);
    const item: MediaAttachment = {
      id: `lnk-${Date.now().toString(36)}`,
      name: linkTitle.trim() || trimmed.split('/').pop() || 'Lampiran Tautan',
      url: trimmed.slice(0, 500),
      mediaType: inferred,
      uploadedAt: new Date().toISOString().slice(0, 10),
    };
    onChange([...value, item]);
    setLinkUrl('');
    setLinkTitle('');
    setShowLinkInput(false);
  };

  return (
    <div className="border border-slate-200/75 rounded-xl p-3.5 bg-slate-50/60 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-800">
            {label} ({value.length}/{maxItems})
          </p>
          <p className="text-[11px] text-slate-500">{helperText}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={uploading || value.length >= maxItems}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg disabled:opacity-60"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            {uploading
              ? 'Mengunggah...'
              : acceptTypes === 'photo-video'
                ? 'Upload Foto / Video'
                : 'Upload Foto / Video / Dokumen'}
          </button>
          <button
            type="button"
            onClick={() => setShowLinkInput((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300/75 hover:bg-slate-100 rounded-lg"
          >
            <Link2 className="w-3.5 h-3.5" />
            Tautan
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={acceptAttr}
          onChange={handleFilesSelected}
          className="hidden"
        />
      </div>

      {showLinkInput && (
        <div className="p-3 bg-white border border-slate-200/75 rounded-lg grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
          <div className="sm:col-span-5">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              URL Media (https://...)
            </label>
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300/75 rounded-lg"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Judul Berkas
            </label>
            <input
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="Foto kegiatan / SK"
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300/75 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Jenis</label>
            <select
              value={linkKind}
              onChange={(e) => setLinkKind(e.target.value as MediaKind)}
              className="w-full px-2 py-1.5 text-xs border border-slate-300/75 rounded-lg bg-white"
            >
              <option value="foto">Foto</option>
              <option value="video">Video</option>
              {acceptTypes !== 'photo-video' && <option value="dokumen">Dokumen</option>}
            </select>
          </div>
          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={handleAddExternalLink}
              className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0b2f63] hover:bg-[#08244d] rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200/75 rounded-lg px-3 py-2">
          {errorMsg}
        </p>
      )}

      {value.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {value.map((m) => (
            <div
              key={m.id}
              className="flex items-center gap-2.5 bg-white border border-slate-200/75 rounded-lg p-2"
            >
              <button
                type="button"
                onClick={() =>
                  setPreview({
                    title: m.name,
                    url: m.url,
                    mediaType: m.mediaType,
                    caption: m.caption,
                  })
                }
                className="w-12 h-12 rounded-lg overflow-hidden border border-slate-200/75 bg-slate-100 flex items-center justify-center shrink-0"
              >
                {m.mediaType === 'foto' && isSafeMediaHref(m.url) ? (
                  <img
                    src={m.url}
                    alt={m.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : m.mediaType === 'video' ? (
                  <Film className="w-5 h-5 text-sky-700" />
                ) : (
                  <FileText className="w-5 h-5 text-emerald-700" />
                )}
              </button>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 truncate">{m.name}</p>
                <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-0.5">
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium capitalize">
                    {m.mediaType === 'foto' && <ImageIcon className="w-2.5 h-2.5" />}
                    {m.mediaType === 'video' && <Film className="w-2.5 h-2.5" />}
                    {m.mediaType === 'dokumen' && <FileText className="w-2.5 h-2.5" />}
                    {m.mediaType}
                  </span>
                  {m.sizeBytes ? <span>{formatFileSize(m.sizeBytes)}</span> : null}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x.id !== m.id))}
                className="p-1.5 text-slate-400 hover:text-rose-700 rounded-lg shrink-0"
                title="Hapus lampiran"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <MediaPreviewModal item={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
