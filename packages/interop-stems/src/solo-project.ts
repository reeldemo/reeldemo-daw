import { cloneProject, type Project } from '@reeldemo/core';

/** Render request where only `soloTrackId` is audible (others muted via solo logic). */
export function projectWithSoloTrack(project: Project, soloTrackId: string): Project {
  const solo = cloneProject(project);
  for (const track of solo.tracks) {
    track.solo = track.id === soloTrackId;
    track.muted = false;
  }
  return solo;
}