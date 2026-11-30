import { useState } from 'react';

import { AboutDialog } from './components/AboutDialog.js';
import { StemsExportDialog } from './components/StemsExportDialog.js';

import type { Clip } from '@reeldemo/core';

import { ActivityLane } from './components/ActivityLane.js';
import { AiDiffPanel } from './components/AiDiffPanel.js';
import { AiSidebar } from './components/AiSidebar.js';
import { ClipLauncher } from './components/ClipLauncher.js';
import { Inspector, type DetailView } from './components/Inspector.js';
import { OnboardingBanner } from './components/OnboardingBanner.js';
import { PianoRoll, type DiffNoteHighlight } from './components/PianoRoll.js';
import { DEFAULT_CHIPS, PromptBar, type PromptChips, type PromptMode } from './components/PromptBar.js';
import { Timeline } from './components/Timeline.js';
import { TopBar } from './components/TopBar.js';
import { useDawSession } from './hooks/useDawSession.js';

export function Shell() {
  const session = useDawSession();
  const [prompt, setPrompt] = useState('dark tribal groove, driving bass');
  const [promptMode, setPromptMode] = useState<PromptMode>('simple');
  const [chips, setChips] = useState<PromptChips>(DEFAULT_CHIPS);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [detailView, setDetailView] = useState<DetailView>('piano_roll');
  const [aiSidebarOpen, setAiSidebarOpen] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [reviewMode, setReviewMode] = useState(false);
  const [selectedDiffItems, setSelectedDiffItems] = useState<Set<number>>(new Set());
  const [aboutOpen, setAboutOpen] = useState(false);
  const [stemsDialogOpen, setStemsDialogOpen] = useState(false);

  if (!session.project || !session.license) {
    return (
      <div className="loading">
        <p className="muted">Loading project…</p>
      </div>
    );
  }

  const project = session.project;
  const playheadBeat =
    session.playback?.isPlaying && session.playback.playbackSampleRate > 0
      ? (session.playback.playheadFrame * project.tempo) /
        (60 * session.playback.playbackSampleRate)
      : null;
  const selectedClip: Clip | null =
    selectedClipId && project.clips[selectedClipId] ? project.clips[selectedClipId] : null;

  const diffNoteHighlight: DiffNoteHighlight | undefined = (() => {
    const diff = session.pendingAiDiff;
    if (!diff || !selectedClipId) return undefined;
    const added = new Set<string>();
    const changed = new Set<string>();
    const removed = new Set<string>();
    for (const item of diff.items) {
      if (item.entity !== 'note' || item.clipId !== selectedClipId) continue;
      if (item.kind === 'added') added.add(item.noteId);
      if (item.kind === 'changed') changed.add(item.noteId);
      if (item.kind === 'removed') removed.add(item.noteId);
    }
    if (!added.size && !changed.size && !removed.size) return undefined;
    return { added, changed, removed };
  })();

  const detailPane =
    detailView === 'piano_roll' ? (
      <PianoRoll
        clip={selectedClip}
        onDispatch={(cmd) => session.dispatch(cmd)}
        diffHighlights={diffNoteHighlight}
      />
    ) : (
      <ClipLauncher
        project={project}
        onSelectClip={setSelectedClipId}
        onDispatch={(cmd) => session.dispatch(cmd)}
      />
    );

  const directApply = session.config?.aiApplyMode === 'direct';

  return (
    <div className="desktop-shell">
      <TopBar
        project={project}
        modeRung={session.modeRung}
        onModeChange={session.setModeRung}
        onPlay={() => void session.playPreview()}
        onStop={() => void session.stopPreview()}
        loop={session.playback?.loop ?? false}
        onToggleLoop={() => session.playback?.toggleLoop()}
        isPlaying={session.playback?.isPlaying ?? false}
        isRendering={session.playback?.isRendering ?? false}
        previewEngineLabel={session.webPlaybackLabel}
        aiSidebarOpen={aiSidebarOpen}
        onToggleAiSidebar={() => setAiSidebarOpen((v) => !v)}
        onAbout={() => setAboutOpen(true)}
        isElectron={session.bridge.isElectron}
      />

      {showOnboarding ? (
        <OnboardingBanner onDismiss={() => setShowOnboarding(false)} />
      ) : null}

      <PromptBar
        value={prompt}
        onChange={setPrompt}
        mode={promptMode}
        onModeChange={setPromptMode}
        chips={chips}
        onChipsChange={setChips}
        onGenerate={() => void session.runAiGeneration(prompt)}
        aiLocked={!session.license.canUseAiGeneration}
        offlineDemo={!session.aiProvider?.configured}
      />

      {session.status ? (
        <p className="status-bar" role="status">
          {session.status}
        </p>
      ) : null}

      <div className="workspace">
        <div className="workspace__main">
          <div className="workspace__center">
            <Timeline
              project={project}
              pendingAiDiff={session.pendingAiDiff}
              selectedClipId={selectedClipId}
              onSelectClip={setSelectedClipId}
              onDispatch={(cmd) => session.dispatch(cmd)}
              onMidiFileDrop={(file) => void session.importMidiFromFile(file)}
              onImportFiles={(files) => void session.importDroppedFiles(files)}
              playheadBeat={playheadBeat}
            />
            <AiDiffPanel
              diff={session.pendingAiDiff}
              directApply={directApply}
              onDirectApplyChange={(v) => void session.setDirectApply(v)}
              onAcceptAll={() => void session.acceptAiDiff()}
              onAcceptSelected={() => void session.applyAiDiffItems([...selectedDiffItems])}
              onDiscard={() => void session.rejectAiDiff()}
              onApplyItem={(index) => void session.applyAiDiffItems([index])}
              onDiscardItem={(index) => void session.discardAiDiffItems([index])}
              onPreviewPendingOnly={() => void session.playAiDiffPreview(false)}
              onPreviewWithArrangement={() => void session.playAiDiffPreview(true)}
              reviewMode={reviewMode}
              onReviewModeChange={setReviewMode}
              selectedItems={selectedDiffItems}
              onToggleItem={(index) => {
                setSelectedDiffItems((prev) => {
                  const next = new Set(prev);
                  if (next.has(index)) next.delete(index);
                  else next.add(index);
                  return next;
                });
              }}
            />
          </div>
          <section className="workspace-editor" aria-label="Detail editor">
            <div className="workspace-editor__head">
              <strong>{detailView === 'piano_roll' ? 'Piano roll' : 'Clip launcher'}</strong>
            </div>
            <div className="workspace-editor__body">{detailPane}</div>
          </section>
        </div>
        <Inspector
          project={project}
          modeRung={session.modeRung}
          selectedClip={selectedClip}
          detailView={detailView}
          onDetailViewChange={setDetailView}
          canExport={session.license.canExport}
          onExportMixdown={() => void session.exportMixdown()}
          onExportMidi={() => void session.exportMidi()}
          onImportMidi={() => void session.pickAndImportMidi()}
          onImportFile={() => void session.pickAndImportFile()}
          onExportDawproject={() => void session.exportDawproject()}
          onExportStems={() => setStemsDialogOpen(true)}
          exportStatus={session.exportStatus}
        />
        <AiSidebar
          open={aiSidebarOpen}
          onClose={() => setAiSidebarOpen(false)}
          engineLabel={session.engineLabel}
          showMinimaxCredit={session.aiProvider?.showMinimaxCredit}
          jobMessage={session.aiJobMessage}
        />
      </div>

      <ActivityLane entries={session.activity} onUndo={() => void session.undoLast()} />
      <AboutDialog
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        showMinimaxCredit={session.aiProvider?.showMinimaxCredit ?? false}
      />
      <StemsExportDialog
        open={stemsDialogOpen}
        canExport={session.license.canExport}
        exportStatus={session.exportStatus}
        onClose={() => setStemsDialogOpen(false)}
        onExport={(settings) => {
          void session.exportStems(settings).finally(() => setStemsDialogOpen(false));
        }}
      />
    </div>
  );
}