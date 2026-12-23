import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { AERO_WALLPAPER_URL } from './data/presets';
import { useUiSettings } from './app/useUiSettings';
import { useEditorApp } from './app/useEditorApp';
import { useTemplateManagement } from './app/useTemplateManagement';
import { TopBar } from './components/TopBar';
import { Toolbox } from './components/Toolbox';
import { CanvasStage } from './components/CanvasStage';
import { InspectorPanel } from './components/InspectorPanel';
import { ResolutionStrip } from './components/ResolutionStrip';
import { TemplatesGallery } from './components/TemplatesGallery';
import { PreviewMode } from './components/PreviewMode';
import { ExportModal } from './components/ExportModal';


export default function App() {
  const { view, setView, uiTheme, handleChangeUiTheme, toast, showToast } = useUiSettings();
  const editor = useEditorApp({ view, setView, showToast });
  const {
    project, history, activeSize, setActiveSize,
    activeTool, setActiveTool, activeShapeSubtool, autoSelect, setAutoSelect,
    selectedLayerId, setSelectedLayerId, brushColor, setBrushColor,
    brushSize, setBrushSize, brushOpacity, setBrushOpacity, brushHardPixel, setBrushHardPixel,
    fillTolerance, setFillTolerance, strokeWidth, setStrokeWidth, shapeFilled, setShapeFilled,
    zoom, setZoom, showGrid, setShowGrid, checkerMode, setCheckerMode,
    renderTick, textFocusTick, isExportOpen, setIsExportOpen, fileInputRef, jsonInputRef,
    commitProject, handleUndo, handleRedo, handleUpdateLayer, handleMoveLayerOrder,
    handleDuplicateLayer, handleDeleteLayer, handleAddLayer, handleEnsurePixelLayerAndDraw,
    handleCommitLayerRaster, handleCommitPixelOverlay, handleCreateShapeLayer,
    handleSelectShapeSubtool, handleCreateTextAt, handleUpdateTextLayer, handleTransformLayer,
    handleMoveSelectedLayer, handleSelectSwatchTheme, handleUpdateCustomSwatch,
    handleChangeFolderStyle, handleChangePaperStyle, handleChangeBadge,
    handleToggleOverrideForSize, handleResetOverrideForSize, handleUpdateOverrideLayer,
    handleUpdateOverrideSmoothing, handleClearOverrideOverlay, handleToggleIncludeSize,
    handleImportFiles,
  } = editor;
  const {
    savedTemplates, customSwatches, saveDialogOpen, setSaveDialogOpen,
    saveTemplateName, setSaveTemplateName, handleSaveCustomSwatch,
    handleLoadPreset, handleLoadSaved, handleConfirmSaveTemplate,
    handleDeleteSaved, handleDuplicateSaved,
  } = useTemplateManagement({ project, commitProject, setSelectedLayerId, setActiveSize, setView, showToast });

  return (
    <div
      data-theme={uiTheme}
      className={`relative flex h-screen w-screen flex-col overflow-hidden transition-colors duration-200 ${
        uiTheme === 'bauhaus'
          ? 'studio-bg-bauhaus'
          : uiTheme === 'plasma'
          ? 'studio-bg-plasma'
          : ''
      }`}
      style={
        uiTheme === 'aero'
          ? {
              backgroundImage: `url(${AERO_WALLPAPER_URL})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : undefined
      }
    >
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.svg,.jpg,.jpeg,.webp,.ico,.json"
        className="hidden"
        onChange={(e) => {
          handleImportFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => {
          handleImportFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Persistent Windows 7 Aero Glass Top Bar */}
      <TopBar
        activeView={view}
        onChangeView={setView}
        onOpenExport={() => setIsExportOpen(true)}
      />

      {/* Main Workspace Switcher */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
        {view === 'editor' && (
          <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 overflow-hidden">
            {/* Project Name & Workspace Theme Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={project.name}
                  onChange={(e) =>
                    commitProject((p) => ({ ...p, name: e.target.value }), false)
                  }
                  aria-label="Project name"
                  className="aero-inset rounded-md px-2.5 py-1 text-sm font-semibold text-[var(--aero-text)] focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
                <span className="text-xs text-[var(--aero-text)] opacity-80 font-medium">
                  Saved offline locally
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div
                  role="group"
                  aria-label="Editor workspace theme"
                  className="flex items-center gap-1 rounded-md bg-white/50 p-0.5 border border-black/15"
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
                      onClick={() => handleChangeUiTheme(id)}
                      className={`rounded px-2.5 py-0.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-all ${
                        uiTheme === id
                          ? 'aero-tab-active'
                          : 'text-[var(--aero-text)] opacity-75 hover:opacity-100 hover:bg-white/60'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="hidden md:flex items-center gap-1.5 text-xs text-[var(--aero-text)] opacity-85 font-medium">
                  <span>Tool:</span>
                  <span className="capitalize font-semibold">{activeTool}</span>
                </div>
              </div>
            </div>

            {/* 3-Column Studio */}
            <div className="flex min-h-0 flex-1 gap-3 overflow-hidden">
              <Toolbox
                activeTool={activeTool}
                activeShapeSubtool={activeShapeSubtool}
                brushColor={brushColor}
                canUndo={history.past.length > 0}
                canRedo={history.future.length > 0}
                onSelectTool={setActiveTool}
                onSelectShapeSubtool={handleSelectShapeSubtool}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onSaveTemplate={() => {
                  setSaveTemplateName(project.name);
                  setSaveDialogOpen(true);
                }}
                onImportFile={() => fileInputRef.current?.click()}
                onChangeColor={setBrushColor}
              />

              <CanvasStage
                project={project}
                activeSize={activeSize}
                activeTool={activeTool}
                activeShapeSubtool={activeShapeSubtool}
                selectedLayerId={selectedLayerId}
                autoSelect={autoSelect}
                brushColor={brushColor}
                brushSize={brushSize}
                brushOpacity={brushOpacity}
                brushHardPixel={brushHardPixel}
                fillTolerance={fillTolerance}
                strokeWidth={strokeWidth}
                shapeFilled={shapeFilled}
                zoom={zoom}
                showGrid={showGrid}
                checkerMode={checkerMode}
                renderTick={renderTick}
                textFocusTick={textFocusTick}
                onChangeZoom={setZoom}
                onToggleGrid={() => setShowGrid((g) => !g)}
                onChangeChecker={setCheckerMode}
                onToggleAutoSelect={setAutoSelect}
                onSelectShapeSubtool={handleSelectShapeSubtool}
                onSelectLayer={setSelectedLayerId}
                onPickColor={(hex) => {
                  setBrushColor(hex);
                  setActiveTool('brush');
                  showToast(`Picked ${hex}`);
                }}
                onCommitPixelOverlay={handleCommitPixelOverlay}
                onCommitLayerRaster={handleCommitLayerRaster}
                onCreateShapeLayer={handleCreateShapeLayer}
                onCreateTextAt={handleCreateTextAt}
                onMoveSelectedLayer={handleMoveSelectedLayer}
                onTransformLayer={handleTransformLayer}
                onUpdateTextLayer={handleUpdateTextLayer}
                onEnsurePixelLayerAndDraw={handleEnsurePixelLayerAndDraw}
                onDropFiles={handleImportFiles}
                onToggleOverrideForSize={handleToggleOverrideForSize}
                onResetOverrideForSize={handleResetOverrideForSize}
                onSetBrushColor={setBrushColor}
                onSetBrushSize={setBrushSize}
                onSetBrushOpacity={setBrushOpacity}
                onSetBrushHardPixel={setBrushHardPixel}
                onSetFillTolerance={setFillTolerance}
                onSetStrokeWidth={setStrokeWidth}
                onSetShapeFilled={setShapeFilled}
                onNotify={showToast}
              />

              <InspectorPanel
                project={project}
                activeSize={activeSize}
                activeTool={activeTool}
                selectedLayerId={selectedLayerId}
                customSwatches={customSwatches}
                brushColor={brushColor}
                brushSize={brushSize}
                brushOpacity={brushOpacity}
                brushHardPixel={brushHardPixel}
                fillTolerance={fillTolerance}
                strokeWidth={strokeWidth}
                shapeFilled={shapeFilled}
                onSelectLayer={setSelectedLayerId}
                onUpdateLayer={handleUpdateLayer}
                onMoveLayerOrder={handleMoveLayerOrder}
                onDuplicateLayer={handleDuplicateLayer}
                onDeleteLayer={handleDeleteLayer}
                onAddLayer={handleAddLayer}
                onTriggerImageImport={() => fileInputRef.current?.click()}
                onSelectSwatchTheme={handleSelectSwatchTheme}
                onUpdateCustomSwatch={handleUpdateCustomSwatch}
                onSaveCustomSwatch={handleSaveCustomSwatch}
                onChangeFolderStyle={handleChangeFolderStyle}
                onChangePaperStyle={handleChangePaperStyle}
                onChangeBadge={handleChangeBadge}
                onSetBrushColor={setBrushColor}
                onSetBrushSize={setBrushSize}
                onSetBrushOpacity={setBrushOpacity}
                onSetBrushHardPixel={setBrushHardPixel}
                onSetFillTolerance={setFillTolerance}
                onSetStrokeWidth={setStrokeWidth}
                onSetShapeFilled={setShapeFilled}
                onUpdateOverrideLayer={handleUpdateOverrideLayer}
                onUpdateOverrideSmoothing={handleUpdateOverrideSmoothing}
                onClearOverrideOverlay={handleClearOverrideOverlay}
              />
            </div>

            {/* Bottom 7-Size Windows ICO Frame Strip */}
            <ResolutionStrip
              project={project}
              activeSize={activeSize}
              renderTick={renderTick}
              onSelectSize={setActiveSize}
              onToggleIncludeSize={handleToggleIncludeSize}
            />
          </div>
        )}

        {view === 'templates' && (
          <TemplatesGallery
            uiTheme={uiTheme}
            savedTemplates={savedTemplates}
            customSwatches={customSwatches}
            onLoadPreset={handleLoadPreset}
            onLoadSaved={handleLoadSaved}
            onDeleteSaved={handleDeleteSaved}
            onDuplicateSaved={handleDuplicateSaved}
            onSaveCurrentAsTemplate={() => {
              setSaveTemplateName(project.name);
              setSaveDialogOpen(true);
            }}
            onImportProjectJson={() => jsonInputRef.current?.click()}
          />
        )}

        {view === 'preview' && (
          <PreviewMode
            project={project}
            renderTick={renderTick}
            onJumpToSize={(sz) => {
              setActiveSize(sz);
              setView('editor');
            }}
          />
        )}
      </main>

      {/* Export Dialog */}
      <ExportModal
        project={project}
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        onToggleIncludeSize={handleToggleIncludeSize}
        onToggleEncodeSmallAsPng={(val) =>
          commitProject((p) => {
            p.encodeSmallAsPng = val;
            return p;
          })
        }
        onExportComplete={showToast}
      />

      {/* Save Custom Template Dialog */}
      {saveDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09233e]/40 backdrop-blur-sm p-4">
          <div className="aero-window w-full max-w-sm rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-sky-900/15 bg-white/55 px-4 py-3">
              <h2 className="font-display text-base font-bold text-[#0c2d50]">
                Save to My Templates
              </h2>
              <button
                type="button"
                onClick={() => setSaveDialogOpen(false)}
                className="aero-btn-glass rounded p-1 cursor-pointer"
                aria-label="Close save dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <label className="block text-xs font-semibold text-[#183858]">
                Template Name
                <input
                  type="text"
                  autoFocus
                  value={saveTemplateName}
                  onChange={(e) => setSaveTemplateName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleConfirmSaveTemplate();
                  }}
                  placeholder="e.g. Cyan Projects Folder"
                  className="aero-inset mt-1.5 w-full rounded-md px-3 py-1.5 text-sm text-[#102943]"
                />
              </label>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSaveDialogOpen(false)}
                  className="aero-btn-glass rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSaveTemplate}
                  className="aero-btn-emerald flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save Template
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="aero-window fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold text-[#0d3054] shadow-lg"
        >
          <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
