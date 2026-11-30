import { cloneProject, type Project } from '@reeldemo/core';

/** Project containing a single arrangement track (and its clips only). */
export function projectWithSingleTrack(project: Project, trackId: string): Project {
  const isolated = cloneProject(project);
  isolated.tracks = isolated.tracks.filter((t) => t.id === trackId);
  const clipIds = new Set(isolated.tracks.flatMap((t) => t.clipIds));
  isolated.clips = Object.fromEntries(
    Object.entries(isolated.clips).filter(([id]) => clipIds.has(id)),
  );
  return isolated;
}