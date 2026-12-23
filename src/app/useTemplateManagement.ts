import { useEffect, useState } from 'react';
import { AppView, IconProject, PresetTemplate, SavedTemplate, SwatchTheme } from '../types/icon';
import { ICO_SIZES } from '../types/icon';
import { SWATCH_THEMES, cloneLayers, getActiveSwatch } from '../data/presets';
import { preloadProjectImages, renderProjectDataUrl } from '../utils/folderRenderer';
import { loadCustomSwatches, loadSavedTemplates, saveCustomSwatches, saveSavedTemplates } from '../utils/storage';
import { cloneProject, makeId } from './useEditorApp';

type CommitProject = (updater: (prev: IconProject) => IconProject, recordHistory?: boolean) => void;

export function useTemplateManagement({ project, commitProject, setSelectedLayerId, setActiveSize, setView, showToast }: {
  project: IconProject;
  commitProject: CommitProject;
  setSelectedLayerId: (id: string | null) => void;
  setActiveSize: (size: 256) => void;
  setView: (view: AppView) => void;
  showToast: (message: string) => void;
}) {
  const [savedTemplates, setSavedTemplates] = useState<SavedTemplate[]>([]);
  const [customSwatches, setCustomSwatches] = useState<SwatchTheme[]>([]);

  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [saveTemplateName, setSaveTemplateName] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([loadSavedTemplates(), loadCustomSwatches()]).then(([templates, swatches]) => {
      if (!active) return;
      setSavedTemplates(templates);
      setCustomSwatches(swatches);
    });
    return () => { active = false; };
  }, []);

  const handleSaveCustomSwatch = async (name: string) => {
    const current = getActiveSwatch(project);
    const saved: SwatchTheme = {
      ...current,
      id: makeId('swatch'),
      name,
      isCustom: true,
    };
    const next = [...customSwatches, saved];
    setCustomSwatches(next);
    await saveCustomSwatches(next);
    commitProject((p) => {
      p.swatchThemeId = saved.id;
      p.customSwatch = saved;
      return p;
    });
    showToast(`Saved swatch theme "${name}"`);
  };

  // Templates Gallery actions
  const handleLoadPreset = (tpl: PresetTemplate, swatchOverrideId?: string) => {
    const themeId = swatchOverrideId || tpl.swatchThemeId;
    const customMatch = customSwatches.find((s) => s.id === themeId);
    const presetMatch = SWATCH_THEMES.find((s) => s.id === themeId);
    commitProject(() => ({
      id: makeId('proj'),
      name: tpl.name,
      swatchThemeId: customMatch ? 'custom' : presetMatch ? presetMatch.id : 'aero-sky',
      customSwatch: customMatch ? { ...customMatch } : undefined,
      layers: cloneLayers(tpl.layers),
      enabledSizes: [...ICO_SIZES],
      encodeSmallAsPng: project.encodeSmallAsPng,
      overrides: {},
      updatedAt: Date.now(),
    }));
    setSelectedLayerId(tpl.layers[tpl.layers.length - 1]?.id ?? null);
    setActiveSize(256);
    setView('editor');
    showToast(`Opened template "${tpl.name}"`);
  };

  const handleLoadSaved = async (saved: SavedTemplate) => {
    await preloadProjectImages(saved.project);
    commitProject(() => cloneProject(saved.project));
    setSelectedLayerId(saved.project.layers[saved.project.layers.length - 1]?.id ?? null);
    setView('editor');
    showToast(`Opened saved template "${saved.name}"`);
  };

  const handleConfirmSaveTemplate = async () => {
    const name = saveTemplateName.trim() || project.name || 'Custom Folder';
    const thumb = renderProjectDataUrl(project, 128, false);
    const entry: SavedTemplate = {
      id: makeId('saved'),
      name,
      category: 'My Templates',
      project: cloneProject({ ...project, name }),
      thumbnailDataUrl: thumb,
      createdAt: Date.now(),
    };
    const next = [entry, ...savedTemplates];
    setSavedTemplates(next);
    await saveSavedTemplates(next);
    setSaveDialogOpen(false);
    setSaveTemplateName('');
    showToast(`Saved "${name}" to My Templates`);
  };

  const handleDeleteSaved = async (id: string) => {
    const next = savedTemplates.filter((s) => s.id !== id);
    setSavedTemplates(next);
    await saveSavedTemplates(next);
    showToast('Removed saved template');
  };

  const handleDuplicateSaved = async (saved: SavedTemplate) => {
    const copy: SavedTemplate = {
      ...saved,
      id: makeId('saved'),
      name: `${saved.name} Copy`,
      createdAt: Date.now(),
      project: cloneProject(saved.project),
    };
    const next = [copy, ...savedTemplates];
    setSavedTemplates(next);
    await saveSavedTemplates(next);
    showToast(`Duplicated "${saved.name}"`);
  };


  return {
    savedTemplates, customSwatches, saveDialogOpen, setSaveDialogOpen,
    saveTemplateName, setSaveTemplateName, handleSaveCustomSwatch,
    handleLoadPreset, handleLoadSaved, handleConfirmSaveTemplate,
    handleDeleteSaved, handleDuplicateSaved,
  };
}
