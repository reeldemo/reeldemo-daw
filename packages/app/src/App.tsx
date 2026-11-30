import { useCallback, useEffect, useMemo, useState } from 'react';

import { WebAudioPreviewEngine } from '@reeldemo/audio';
import type { ActivityEntry, AiDiff } from '@reeldemo/commands';
import type { Project } from '@reeldemo/core';
import { getClipsForTrack } from '@reeldemo/core';

import { getDawBridge } from './bridge.js';

export function App() {
  const bridge = useMemo(() => getDawBridge(), []);
  const [project, setProject] = useState<Project | null>(null);
  const [prompt, setPrompt] = useState('dark groove 4 bars');
  const [pending, setPending] = useState<AiDiff | null>(null);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [trialNote, setTrialNote] = useState('');
  const [status, setStatus] = useState('');

  const refresh = useCallback(async () => {
    const [p, diff, act, lic] = await Promise.all([
      bridge.getProject(),
      bridge.getPendingAiDiff(),
      bridge.getActivity(),
      bridge.getLicense(),
    ]);
    setProject(p);
    setPending(diff);
    setActivity(act);
    setTrialNote(
      lic.canUseAiGeneration
        ? `Trial · ends ${lic.trialEndsAt.slice(0, 10)}`
        : 'AI generation locked (trial ended)',
    );
  }, [bridge]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const onGenerate = async () => {
    setStatus('Running stub AI generation…');
    const res = await bridge.runStubAiGeneration(prompt);
    if (res.blocked) {
      setStatus('AI generation is locked after trial.');
      return;
    }
    setProject(res.project);
    setPending(res.pendingAiDiff);
    await refresh();
    setStatus(res.pendingAiDiff ? 'Review AI Diff below.' : 'Applied.');
  };

  const onAcceptDiff = async () => {
    await bridge.acceptAiDiff();
    await refresh();
    setStatus('Accepted AI Diff.');
  };

  const onRejectDiff = async () => {
    await bridge.rejectAiDiff();
    await refresh();
    setStatus('Rejected AI Diff.');
  };

  const onPlay = async () => {
    if (!project) return;
    const engine = new WebAudioPreviewEngine();
    await engine.playProject(project);
    setStatus('Preview playing (Web Audio).');
  };

  if (!project) {
    return (
      <div className="app-shell">
        <p className="muted">Loading…</p>
      </div>
    );
  }

  const selectedClip =
    selectedClipId && project.clips[selectedClipId]
      ? project.clips[selectedClipId]
      : null;

  return (
    <div className="app-shell">
      <header className="panel row">
        <div>
          <strong>Reeldemo DAW</strong>
          <div className="muted">
            {project.name} · {project.tempo} BPM · {trialNote}
            {bridge.isElectron ? ' · Desktop' : ' · Browser dev shell'}
          </div>
        </div>
        <div className="row grow">
          <button type="button" className="btn btn-ghost" onClick={() => void onPlay()}>
            Play
          </button>
        </div>
      </header>

      <section className="panel prompt-bar" aria-label="Prompt bar">
        <span className="muted">AI</span>
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe your track…"
          aria-label="AI prompt"
        />
        <button type="button" className="btn" onClick={() => void onGenerate()}>
          Generate
        </button>
      </section>

      {status ? (
        <p className="muted" role="status">
          {status}
        </p>
      ) : null}

      <div className="row">
        <section className="panel grow" aria-label="Tracks">
          <h2 className="muted">Tracks</h2>
          {project.tracks.map((track) => (
            <div className="track-row" key={track.id}>
              <strong>{track.name}</strong>
              <div className="grow">
                {getClipsForTrack(project, track.id).map((clip) => (
                  <button
                    type="button"
                    key={clip.id}
                    className="btn btn-ghost"
                    onClick={() => setSelectedClipId(clip.id)}
                  >
                    {clip.name} ({clip.lengthBeats}b)
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section className="panel grow" aria-label="Piano roll">
          <h2 className="muted">Piano roll</h2>
          {selectedClip ? (
            <ul className="muted">
              {selectedClip.notes.map((n) => (
                <li key={n.id}>
                  pitch {n.pitch} @ {n.startBeat.toFixed(2)} ({n.durationBeats}b)
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Select a clip to view notes.</p>
          )}
        </section>
      </div>

      <section className="panel" aria-label="AI Diff review">
        <h2 className="muted">AI Diff</h2>
        {pending ? (
          <>
            <p>
              {pending.label}: {pending.items.length} change(s)
            </p>
            <ul className="muted">
              {pending.items.slice(0, 12).map((item, i) => (
                <li key={`${item.entity}-${i}`}>
                  {item.kind} {item.entity}{' '}
                  {'trackId' in item && item.trackId}
                  {'clipId' in item && item.clipId}
                </li>
              ))}
            </ul>
            <div className="row">
              <button type="button" className="btn" onClick={() => void onAcceptDiff()}>
                Accept
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => void onRejectDiff()}>
                Reject
              </button>
            </div>
          </>
        ) : (
          <p className="muted">No pending AI proposal.</p>
        )}
      </section>

      <footer className="panel" aria-label="AI Activity Lane">
        <h2 className="muted">AI Activity</h2>
        <div className="row">
          {activity.slice(-6).map((entry) => (
            <span key={entry.id} className="muted">
              {entry.actor.displayName}: {entry.summary}
            </span>
          ))}
        </div>
      </footer>
    </div>
  );
}