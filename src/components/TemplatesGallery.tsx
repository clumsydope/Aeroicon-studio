import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  ChevronDown,
  Copy,
  Folder,
  FolderOpen,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  IconProject,
  PresetTemplate,
  SavedTemplate,
  SwatchTheme,
  TemplateCategory,
  UiThemeId,
} from '../types/icon';
import {
  PRESET_TEMPLATES,
  SWATCH_THEMES,
  cloneLayers,
} from '../data/presets';
import { renderProjectDataUrl } from '../utils/folderRenderer';

interface TemplatesGalleryProps {
  uiTheme: UiThemeId;
  savedTemplates: SavedTemplate[];
  customSwatches: SwatchTheme[];
  onLoadPreset: (template: PresetTemplate, swatchOverrideId?: string) => void;
  onLoadSaved: (saved: SavedTemplate) => void;
  onDeleteSaved: (id: string) => void;
  onDuplicateSaved: (saved: SavedTemplate) => void;
  onSaveCurrentAsTemplate: () => void;
  onImportProjectJson: () => void;
}

const COLLAPSE_KEY = 'aeroicon_collapsed_folders_v1';

const FOLDER_GROUPS: Exclude<TemplateCategory, 'All'>[] = [
  'My Templates',
  'System',
  'Media & Creative',
  'Development',
  'Utilities',
];

const THEME_LABELS: Record<UiThemeId, string> = {
  aero: 'Frutiger Aero',
  bauhaus: 'Bauhaus Material',
  plasma: 'KDE Plasma',
};

export const TemplatesGallery: React.FC<TemplatesGalleryProps> = ({
  uiTheme,
  savedTemplates,
  customSwatches,
  onLoadPreset,
  onLoadSaved,
  onDeleteSaved,
  onDuplicateSaved,
  onSaveCurrentAsTemplate,
  onImportProjectJson,
}) => {
  const [galleryTheme, setGalleryTheme] = useState<UiThemeId>(uiTheme);
  const [search, setSearch] = useState('');
  const [previewThemeId, setPreviewThemeId] = useState<string>('original');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(COLLAPSE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, JSON.stringify(collapsed));
    } catch {
      // Ignore storage errors
    }
  }, [collapsed]);

  const allSwatches = useMemo(() => [...SWATCH_THEMES, ...customSwatches], [customSwatches]);
  const query = search.trim().toLowerCase();

  // Only show presets belonging to the currently active theme!
  const themePresets = useMemo(
    () => PRESET_TEMPLATES.filter((t) => t.theme === galleryTheme),
    [galleryTheme],
  );

  const toggleFolder = (folderId: string) => {
    setCollapsed((prev) => ({ ...prev, [folderId]: !prev[folderId] }));
  };

  const expandAll = () => setCollapsed({});
  const collapseAll = () => {
    const next: Record<string, boolean> = {};
    for (const group of FOLDER_GROUPS) next[group] = true;
    setCollapsed(next);
  };

  const filteredPresetsByGroup = useMemo(() => {
    const map: Partial<Record<Exclude<TemplateCategory, 'All' | 'My Templates'>, PresetTemplate[]>> = {};
    for (const t of themePresets) {
      const match =
        !query ||
        t.name.toLowerCase().includes(query) ||
        t.subtitle.toLowerCase().includes(query) ||
        t.category.toLowerCase().includes(query);
      if (!match) continue;
      if (!map[t.category]) map[t.category] = [];
      map[t.category]!.push(t);
    }
    return map;
  }, [themePresets, query]);

  const filteredSaved = useMemo(() => {
    return savedTemplates.filter((s) => !query || s.name.toLowerCase().includes(query));
  }, [savedTemplates, query]);

  const presetThumbs = useMemo(() => {
    const map: Record<string, string> = {};
    for (const tpl of themePresets) {
      const themeId = previewThemeId === 'original' ? tpl.swatchThemeId : previewThemeId;
      const customSwatch =
        allSwatches.find((s) => s.id === themeId && s.isCustom) ?? undefined;
      const synthetic: IconProject = {
        id: tpl.id,
        name: tpl.name,
        swatchThemeId: customSwatch ? 'custom' : themeId,
        customSwatch,
        layers: cloneLayers(tpl.layers),
        enabledSizes: [128],
        encodeSmallAsPng: false,
        overrides: {},
        updatedAt: 0,
      };
      map[tpl.id] = renderProjectDataUrl(synthetic, 128, true);
    }
    return map;
  }, [themePresets, previewThemeId, allSwatches]);

  const totalMatches =
    filteredSaved.length +
    Object.values(filteredPresetsByGroup).reduce((sum, list) => sum + (list?.length ?? 0), 0);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3">
      {/* Header & Controls Panel */}
      <div className="aero-panel flex flex-col gap-3 rounded-xl px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-[var(--aero-text)]">
              Folder Template Gallery
            </h1>
            <p className="text-xs text-[var(--aero-text-muted)] tabular-nums">
              {themePresets.length} {THEME_LABELS[galleryTheme]} presets Â· 4 functional folders Â· {savedTemplates.length} saved locally
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--aero-text-muted)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search templates..."
                className="aero-inset w-52 rounded-md py-1.5 pl-8 pr-3 text-xs text-[var(--aero-text)] placeholder:opacity-60 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </div>
            <button
              type="button"
              onClick={onImportProjectJson}
              className="aero-btn-glass flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              Import JSON
            </button>
            <button
              type="button"
              onClick={onSaveCurrentAsTemplate}
              className="aero-btn-emerald flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Save Current Icon
            </button>
          </div>
        </div>

        {/* Folder Expand Controls + Theme Selector (immediately to the right) + Swatch Preview Dots */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-black/10">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={expandAll}
                className="aero-btn-glass rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Expand All Folders
              </button>
              <button
                type="button"
                onClick={collapseAll}
                className="aero-btn-glass rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Collapse All
              </button>
            </div>

            {/* Theme Selector placed directly to the right of Expand/Collapse buttons */}
            <div
              role="group"
              aria-label="Gallery template theme"
              className="flex items-center gap-1 rounded-md bg-white/55 p-0.5 border border-black/15"
            >
              {(
                [
                  ['aero', 'Aero'],
                  ['bauhaus', 'Bauhaus'],
                  ['plasma', 'Plasma'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setGalleryTheme(id)}
                  className={`rounded px-2.5 py-0.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-all ${
                    galleryTheme === id
                      ? 'aero-tab-active'
                      : 'text-[var(--aero-text-muted)] hover:text-[var(--aero-text)] hover:bg-white/65'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-[var(--aero-text-muted)] mr-1">
              Preview color:
            </span>
            <button
              type="button"
              onClick={() => setPreviewThemeId('original')}
              className={`rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer border ${
                previewThemeId === 'original'
                  ? 'aero-tab-active'
                  : 'bg-white/60 border-black/15 text-[var(--aero-text)]'
              }`}
            >
              Default
            </button>
            {SWATCH_THEMES.map((sw) => (
              <button
                key={sw.id}
                type="button"
                onClick={() => setPreviewThemeId(sw.id)}
                title={`Preview icons in ${sw.name}`}
                aria-label={sw.name}
                className={`h-5 w-5 rounded-full border cursor-pointer transition-transform ${
                  previewThemeId === sw.id
                    ? 'border-black ring-2 ring-sky-400 scale-110'
                    : 'border-black/25 hover:scale-110'
                }`}
                style={{
                  background: `linear-gradient(180deg, ${sw.frontTop}, ${sw.frontBottom})`,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Collapsible Functional Dropdown Folder Sections */}
      <div className="aero-panel aero-scroll flex-1 overflow-y-auto rounded-xl p-4 space-y-3">
        {FOLDER_GROUPS.map((group) => {
          const isSavedGroup = group === 'My Templates';
          const presetItems = isSavedGroup ? [] : filteredPresetsByGroup[group] ?? [];
          const count = isSavedGroup ? filteredSaved.length : presetItems.length;

          if (query && count === 0) return null;

          const isOpen = query ? true : !collapsed[group];

          return (
            <section
              key={group}
              className="rounded-lg border border-black/12 bg-white/40 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggleFolder(group)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-white/55 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <ChevronDown
                    className={`h-4 w-4 text-[var(--aero-text-muted)] transition-transform duration-150 ${
                      isOpen ? 'rotate-0' : '-rotate-90'
                    }`}
                  />
                  {isOpen ? (
                    <FolderOpen className="h-4 w-4 text-[var(--aero-accent)]" />
                  ) : (
                    <Folder className="h-4 w-4 text-[var(--aero-text-muted)]" />
                  )}
                  <span className="font-display text-sm font-bold text-[var(--aero-text)]">
                    {group}
                  </span>
                </div>
                <span className="text-xs text-[var(--aero-text-muted)] tabular-nums">
                  {count} {count === 1 ? 'icon' : 'icons'}
                </span>
              </button>

              {isOpen && (
                <div className="border-t border-black/8 p-3.5">
                  {isSavedGroup ? (
                    filteredSaved.length === 0 ? (
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-lg bg-white/55 px-4 py-3 text-xs text-[var(--aero-text-muted)]">
                        <span>
                          No custom templates saved yet. Save your active icon to organize it here offline.
                        </span>
                        <button
                          type="button"
                          onClick={onSaveCurrentAsTemplate}
                          className="aero-btn-emerald flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <BookmarkPlus className="h-3.5 w-3.5" />
                          Save Current Icon
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                        {filteredSaved.map((saved) => (
                          <div
                            key={saved.id}
                            className="group flex flex-col rounded-lg border border-black/12 bg-white/75 p-3 transition-all hover:bg-white hover:shadow-md"
                          >
                            <button
                              type="button"
                              onClick={() => onLoadSaved(saved)}
                              className="checker-light flex h-28 w-full items-center justify-center rounded-md border border-black/10 mb-2.5 cursor-pointer"
                            >
                              <img
                                src={saved.thumbnailDataUrl}
                                alt={saved.name}
                                className="h-24 w-24 object-contain transition-transform group-hover:scale-105"
                              />
                            </button>
                            <div className="min-w-0 flex-1">
                              <h3 className="truncate text-sm font-semibold text-[var(--aero-text)]">
                                {saved.name}
                              </h3>
                              <p className="text-[11px] text-[var(--aero-text-muted)] tabular-nums">
                                {saved.project.layers.length} layers Â· Saved locally
                              </p>
                            </div>
                            <div className="mt-2.5 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onLoadSaved(saved)}
                                className="aero-btn-primary flex-1 rounded px-2 py-1 text-xs font-semibold cursor-pointer"
                              >
                                Open
                              </button>
                              <button
                                type="button"
                                onClick={() => onDuplicateSaved(saved)}
                                title="Duplicate template"
                                className="aero-btn-glass rounded p-1.5 cursor-pointer"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteSaved(saved.id)}
                                title="Delete template"
                                className="aero-btn-glass rounded p-1.5 text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                      {presetItems.map((tpl) => {
                        const chosenTheme =
                          previewThemeId === 'original' ? tpl.swatchThemeId : previewThemeId;
                        return (
                          <div
                            key={tpl.id}
                            className="group flex flex-col rounded-lg border border-black/12 bg-white/75 p-3 transition-all hover:bg-white hover:shadow-md"
                          >
                            <button
                              type="button"
                              onClick={() => onLoadPreset(tpl, chosenTheme)}
                              className="checker-light flex h-28 w-full items-center justify-center rounded-md border border-black/10 mb-2.5 cursor-pointer"
                            >
                              <img
                                src={presetThumbs[tpl.id]}
                                alt={`${tpl.name} (${THEME_LABELS[tpl.theme]})`}
                                className="h-24 w-24 object-contain transition-transform group-hover:scale-105"
                              />
                            </button>
                            <h3 className="truncate text-sm font-semibold text-[var(--aero-text)]">
                              {tpl.name}
                            </h3>
                            <p className="text-[11px] text-[var(--aero-text-muted)] leading-snug line-clamp-2 mt-0.5 flex-1">
                              {tpl.subtitle}
                            </p>
                            <div className="mt-2.5 flex items-center justify-between gap-2">
                              <span className="text-[11px] text-[var(--aero-text-muted)] truncate">
                                {THEME_LABELS[tpl.theme]}
                              </span>
                              <button
                                type="button"
                                onClick={() => onLoadPreset(tpl, chosenTheme)}
                                className="aero-btn-glass rounded px-2.5 py-1 text-xs font-semibold cursor-pointer whitespace-nowrap"
                              >
                                Customize
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}

        {query && totalMatches === 0 && (
          <div className="flex h-56 flex-col items-center justify-center text-center">
            <p className="font-display text-base font-semibold text-[var(--aero-text)]">
              No {THEME_LABELS[galleryTheme]} templates match &ldquo;{search}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => setSearch('')}
              className="aero-btn-glass mt-3 rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              Clear Search
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
