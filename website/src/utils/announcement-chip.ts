// Picks the announcement floated at the top of each page. Pure, so the
// rules are testable without Astro; MainLayout passes in the collection and the time.

import { changelogPath, isPublished, type Project } from "./changelog.ts";

/** Path prefixes that belong to each project. */
const SECTIONS: Record<Project, string[]> = {
  ais: ["/ais/", "/api/ais/"],
  tides: ["/tides/", "/api/tides/", "/api/currents/"],
  charts: ["/charts/", "/bathymetry/"],
  sky: ["/sky/"],
};

const withSlash = (path: string) => (path.endsWith("/") ? path : `${path}/`);

/** The project a page belongs to, or undefined for pages about all of Open Waters. */
export function pageProject(pathname: string): Project | undefined {
  const path = withSlash(pathname);
  return (Object.keys(SECTIONS) as Project[]).find(
    (project) =>
      path.startsWith(changelogPath({ project })) ||
      SECTIONS[project].some((prefix) => path.startsWith(prefix)),
  );
}

export interface Promotable {
  id: string;
  data: {
    date: Date;
    draft: boolean;
    projects: string[];
    promoteUntil?: Date;
  };
}

interface Options {
  pathname: string;
  now: number;
  /** Count drafts and future-dated announcements as published, as dev does. */
  includeUnpublished?: boolean;
}

/**
 * The announcement promoted on this page: published, its promotion not yet over,
 * and either for this page's project or for all of Open Waters. A project's own
 * announcement beats a sitewide one, whichever is newer. Within a scope the
 * newest wins, then the id decides. The announcement's own page never links to
 * itself.
 */
export function promotedAnnouncement<T extends Promotable>(
  announcements: T[],
  { pathname, now, includeUnpublished = false }: Options,
): T | undefined {
  const path = withSlash(pathname);
  const project = pageProject(path);
  const specific = (a: T) => (a.data.projects.length ? 1 : 0);
  return announcements
    .filter((a) => includeUnpublished || isPublished(a.data, now))
    .filter((a) => a.data.promoteUntil && now < +a.data.promoteUntil)
    .filter(
      (a) =>
        !a.data.projects.length ||
        (project !== undefined && a.data.projects.includes(project)),
    )
    .filter((a) => !path.startsWith(`/updates/${a.id}/`))
    .sort(
      (a, b) =>
        specific(b) - specific(a) ||
        +b.data.date - +a.data.date ||
        a.id.localeCompare(b.id),
    )[0];
}
