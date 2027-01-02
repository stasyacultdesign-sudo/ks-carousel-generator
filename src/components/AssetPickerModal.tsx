import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Search, Sparkles, Upload, X } from 'lucide-react';
import type { AssetManifest, AssetManifestItem, UiTheme } from '../types';
import { removeUserPhotoBackground } from '../engine/imagePipeline';
import { findKsLogoVariant } from '../constants/brandbook';
import { resolvePublicUrl } from '../utils/publicUrl';

interface AssetPickerModalProps {
  isOpen: boolean;
  mode: 'add' | 'replace';
  uiTheme: UiTheme;
  onClose: () => void;
  onSelectPhoto: (photo: {
    id: string;
    source: 'builtin' | 'upload';
    src: string;
    label: string;
  }) => void;
}

export const AssetPickerModal: React.FC<AssetPickerModalProps> = ({
  isOpen,
  mode,
  uiTheme,
  onClose,
  onSelectPhoto,
}) => {
  const [tab, setTab] = useState<'builtin' | 'upload'>('builtin');
  const [manifest, setManifest] = useState<AssetManifestItem[]>([]);
  const [loadingManifest, setLoadingManifest] = useState(false);
  const [missingIds, setMissingIds] = useState<Record<string, boolean>>({});
  const [showMissing, setShowMissing] = useState(false);
  const [category, setCategory] = useState<string>('Усі');
  const [query, setQuery] = useState('');

  // Upload state
  const [skipBgRemoval, setSkipBgRemoval] = useState(false);
  const [processingUpload, setProcessingUpload] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isLight = uiTheme === 'light';
  const isTrian = uiTheme === 'trian';

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoadingManifest(true);
    fetch(resolvePublicUrl('assets/manifest.json'))
      .then((res) => {
        if (!res.ok) throw new Error('manifest.json не знайдено');
        return res.json() as Promise<AssetManifest>;
      })
      .then((data) => {
        if (active && Array.isArray(data.assets)) {
          setManifest(data.assets);
        }
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        if (active) setLoadingManifest(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  const categories = useMemo(() => {
    const set = new Set<string>(['Усі']);
    manifest.forEach((item) => set.add(item.category));
    return Array.from(set);
  }, [manifest]);

  const filteredAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return manifest.filter((item) => {
      if (!showMissing && missingIds[item.id]) return false;
      if (category !== 'Усі' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [manifest, category, query, missingIds, showMissing]);

  const missingCount = Object.keys(missingIds).length;

  const handleFileChosen = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);

    if (skipBgRemoval) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onSelectPhoto({
            id: `upload_${Date.now()}`,
            source: 'upload',
            src: reader.result,
            label: file.name,
          });
          onClose();
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    setProcessingUpload(true);
    setUploadProgress(0.08);
    setUploadStatus('Ініціалізація @imgly/background-removal...');
    try {
      const transparentDataUrl = await removeUserPhotoBackground(file, (label, ratio) => {
        setUploadStatus(label);
        setUploadProgress(ratio);
      });
      onSelectPhoto({
        id: `upload_${Date.now()}`,
        source: 'upload',
        src: transparentDataUrl,
        label: file.name,
      });
      onClose();
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? `Помилка видалення фону: ${err.message}. Спробуйте інше фото або увімкніть режим «Вже без фону».`
          : 'Не вдалося обробити зображення'
      );
    } finally {
      setProcessingUpload(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 z-[60] flex items-center justify-center p-4 backdrop-blur-sm ${
        isTrian ? 'bg-[#082B28]/75' : 'bg-[#03122E]/70'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="asset-picker-modal-title"
        className={`flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl shadow-2xl ${
          isLight
            ? 'bg-[#F2F5FF] text-[#03122E]'
            : isTrian
            ? 'bg-[#0C3F3B] text-[#EFFDFB]'
            : 'bg-[#03122E] text-[#F2F5FF]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 ${
            isLight ? 'bg-[#FFFFFF]' : isTrian ? 'bg-[#135D57]' : 'bg-[#062159]/55'
          }`}
        >
          <div className="min-w-0">
            <h2
              id="asset-picker-modal-title"
              className="text-base font-extrabold tracking-tight sm:text-lg"
            >
              {mode === 'replace' ? 'Замінити фото' : 'Додати фото на слайд'}
            </h2>
            <p
              className={`text-[11px] sm:text-xs ${
                isLight
                  ? 'text-[#5A678A]'
                  : isTrian
                  ? 'text-[#AEE3DD]'
                  : 'text-[#DEE8FF]/75'
              }`}
            >
              Дуотон, текстури та ламана висічка застосуються автоматично
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`shrink-0 cursor-pointer rounded-full p-2 transition ${
              isLight
                ? 'bg-[#EAF0FF] text-[#062159] hover:bg-[#8D0517] hover:text-[#F7FAFF]'
                : isTrian
                ? 'bg-[#0A3532] text-[#DDF7F3] hover:bg-[#8D0517] hover:text-[#F7FAFF]'
                : 'bg-[#03122E] text-[#DEE8FF]/80 hover:bg-[#8D0517] hover:text-[#F7FAFF]'
            }`}
            aria-label="Закрити"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div
          className={`flex gap-2 px-4 py-3 sm:px-6 ${
            isLight ? 'bg-[#EAF0FF]/70' : isTrian ? 'bg-[#0A3532]/75' : 'bg-[#03122E]'
          }`}
        >
          <button
            type="button"
            onClick={() => setTab('builtin')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-3.5 py-2 text-xs font-bold transition sm:flex-none sm:px-4 sm:text-sm ${
              tab === 'builtin'
                ? 'bg-[#1E8E96] text-[#F7FAFF] shadow-sm'
                : isLight
                ? 'bg-[#FFFFFF] text-[#062159] hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
                : isTrian
                ? 'bg-[#15635D] text-[#DDF7F3] hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
                : 'bg-[#071A40] text-[#DEE8FF]/80 hover:bg-[#1E8E96] hover:text-[#F7FAFF]'
            }`}
          >
            <ImageIcon className="h-4 w-4 shrink-0" />
            <span>Вбудований пак КС ({manifest.length - missingCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('upload')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-3.5 py-2 text-xs font-bold transition sm:flex-none sm:px-4 sm:text-sm ${
              tab === 'upload'
                ? 'bg-[#ED6B40] text-[#F7FAFF] shadow-sm'
                : isLight
                ? 'bg-[#FFFFFF] text-[#062159] hover:bg-[#ED6B40] hover:text-[#F7FAFF]'
                : isTrian
                ? 'bg-[#15635D] text-[#DDF7F3] hover:bg-[#ED6B40] hover:text-[#F7FAFF]'
                : 'bg-[#071A40] text-[#DEE8FF]/80 hover:bg-[#ED6B40] hover:text-[#F7FAFF]'
            }`}
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span>Завантажити з пристрою</span>
          </button>
        </div>

        {/* Body */}
        {tab === 'builtin' ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Search & Categories */}
            <div className="space-y-3 px-6 py-3.5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[220px] flex-1">
                  <Search
                    className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${
                      isLight ? 'text-[#5A678A]' : 'text-[#A6ADBF]'
                    }`}
                  />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Пошук за назвою або тегом (напр. бюджет, вибори, папери)..."
                    className={`w-full rounded-xl py-2.5 pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0075B2] ${
                      isLight
                        ? 'bg-[#FFFFFF] text-[#03122E] placeholder-[#5A678A] shadow-sm'
                        : isTrian
                        ? 'bg-[#0A3532] text-[#EFFDFB] placeholder-[#AEE3DD]/75'
                        : 'bg-[#071A40] text-[#F7FAFF] placeholder-[#A6ADBF]'
                    }`}
                  />
                </div>
                {missingCount > 0 && (
                  <label
                    className={`flex cursor-pointer items-center gap-2 text-xs ${
                      isLight ? 'text-[#5A678A]' : 'text-[#A6ADBF]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={showMissing}
                      onChange={(e) => setShowMissing(e.target.checked)}
                      className="rounded accent-[#0075B2]"
                    />
                    Показати ще не додані ({missingCount})
                  </label>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                      category === cat
                        ? 'bg-[#F5B012] text-[#03122E] shadow-sm'
                        : isLight
                        ? 'bg-[#FFFFFF] text-[#062159] hover:bg-[#DAE5FF]'
                        : isTrian
                        ? 'bg-[#15635D] text-[#DDF7F3] hover:bg-[#F5B012] hover:text-[#03122E]'
                        : 'bg-[#071A40] text-[#DEE8FF]/85 hover:bg-[#0D2863]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-y-auto px-6 pb-6 pt-1">
              {loadingManifest ? (
                <div className="flex h-48 items-center justify-center gap-2 opacity-70">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Завантаження manifest.json...
                </div>
              ) : filteredAssets.length === 0 ? (
                <div className="flex h-48 flex-col items-center justify-center text-center opacity-75">
                  <p className="text-sm font-bold">Нічого не знайдено</p>
                  <p className="mt-1 text-xs">
                    Спробуйте інший запит або додайте власне фото у вкладці «Завантажити з пристрою»
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {filteredAssets.map((item) => {
                    const isMissing = !!missingIds[item.id];
                    const portableSrc = `./assets/${item.file}`;
                    const assetUrl = resolvePublicUrl(portableSrc);
                    const logoVariant = findKsLogoVariant({ id: item.id, src: portableSrc });
                    const previewSurfaceCls = logoVariant
                      ? logoVariant.previewBg === 'dark'
                        ? 'bg-[#03122E]'
                        : 'bg-[#F2F5FF]'
                      : 'bg-checkerboard';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isMissing}
                        onClick={() => {
                          onSelectPhoto({
                            id: item.id,
                            source: 'builtin',
                            src: portableSrc,
                            label: item.title,
                          });
                          onClose();
                        }}
                        className={`group flex flex-col overflow-hidden rounded-2xl text-left transition ${
                          isMissing
                            ? 'cursor-not-allowed opacity-45'
                            : isLight
                            ? 'bg-[#FFFFFF] shadow-sm hover:-translate-y-0.5 hover:shadow-md'
                            : isTrian
                            ? 'bg-[#15635D] shadow-sm hover:-translate-y-0.5 hover:bg-[#1B7871]'
                            : 'bg-[#071A40] hover:-translate-y-0.5 hover:bg-[#0D2863]'
                        }`}
                      >
                        <div className={`${previewSurfaceCls} relative flex aspect-square w-full items-center justify-center p-3`}>
                          {isMissing ? (
                            <div className="px-2 text-center text-[11px] opacity-70">
                              Додайте файл
                              <div className="mt-1 font-mono text-[10px] text-[#F5B012]">
                                {item.file}
                              </div>
                            </div>
                          ) : (
                            <img
                              src={assetUrl}
                              alt={item.title}
                              loading="lazy"
                              onError={() => {
                                setMissingIds((prev) =>
                                  prev[item.id] ? prev : { ...prev, [item.id]: true }
                                );
                              }}
                              className="max-h-full max-w-full object-contain transition duration-200 group-hover:scale-105"
                            />
                          )}
                        </div>
                        <div className="px-3 py-2.5">
                          <div className="truncate text-xs font-bold">{item.title}</div>
                          <div
                            className={`truncate text-[10px] ${
                              isLight ? 'text-[#5A678A]' : 'text-[#A6ADBF]'
                            }`}
                          >
                            {item.category}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-8">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleFileChosen(e.target.files?.[0])}
            />

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!processingUpload) {
                  handleFileChosen(e.dataTransfer.files?.[0]);
                }
              }}
              className={`flex w-full max-w-lg flex-col items-center rounded-3xl p-8 text-center transition ${
                isLight
                  ? 'bg-[#FFFFFF] shadow-sm'
                  : isTrian
                  ? 'bg-[#15635D] shadow-sm'
                  : 'bg-[#071A40]'
              }`}
            >
              {processingUpload ? (
                <div className="flex w-full flex-col items-center gap-4 py-4">
                  <Loader2 className="h-10 w-10 animate-spin text-[#F5B012]" />
                  <div className="text-sm font-bold">{uploadStatus}</div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0D52BF]/20">
                    <div
                      className="h-full rounded-full bg-[#0075B2] transition-all duration-300"
                      style={{ width: `${Math.max(8, Math.round(uploadProgress * 100))}%` }}
                    />
                  </div>
                  <p className={`text-xs ${isLight ? 'text-[#5A678A]' : 'text-[#A6ADBF]'}`}>
                    Обробка виконується локально у вашому браузері — фото нікуди не завантажується
                  </p>
                </div>
              ) : (
                <>
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0075B2]/15 text-[#0075B2]">
                    <Sparkles className="h-7 w-7" />
                  </div>
                  <h3 className="text-base font-extrabold">
                    Завантажте фото з пристрою
                  </h3>
                  <p
                    className={`mt-1.5 max-w-sm text-xs ${
                      isLight ? 'text-[#5A678A]' : 'text-[#A6ADBF]'
                    }`}
                  >
                    Перетягніть JPG / PNG / WebP сюди або оберіть файл. Фон буде автоматично видалено локально у браузері.
                  </p>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold shadow-sm transition hover:bg-[#006E30] hover:text-[#F7FAFF] hover:shadow-md ${
                      isLight
                        ? 'bg-[#EAF0FF] text-[#062159]'
                        : isTrian
                        ? 'bg-[#0A3532] text-[#EFFDFB]'
                        : 'bg-[#03122E] text-[#F7FAFF]'
                    }`}
                  >
                    <Upload className="h-4 w-4 shrink-0" />
                    Обрати файл з пристрою
                  </button>

                  <label
                    className={`mt-5 flex cursor-pointer items-center gap-2 text-xs ${
                      isLight ? 'text-[#5A678A]' : 'text-[#A6ADBF]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={skipBgRemoval}
                      onChange={(e) => setSkipBgRemoval(e.target.checked)}
                      className="rounded accent-[#006E30]"
                    />
                    Пропустити видалення фону (якщо PNG вже на прозорому фоні)
                  </label>

                  {uploadError && (
                    <div className="mt-4 w-full rounded-xl bg-[#8D0517] px-4 py-2.5 text-xs font-semibold text-[#F7FAFF]">
                      {uploadError}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
