// Picks the announcement floated at the top of each page. Pure, so the
// rules are testable without Astro; MainLayout passes in the collection and the time.

import type { Project } from "./changelog.ts";

/** Path prefixes that belong to each project. */
const SECTIONS: Record<Project, string[]> = {
  ais: ["/ais/", "/api/ais/", "/updates/ais/"],
  tides: ["/tides/", "/api/tides/", "/api/currents/", "/updates/tides/"],
  charts: ["/charts/", "/bathymetry/", "/updates/charts/"],
  sky: ["/sky/", "/updates/sky/"],
};

/** The project a page belongs to, or undefined for pages about all of Open Waters. */
export function pageProject(pathname: string): Project | undefined {
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  return (Object.keys(SECTIONS) as Project[]).find((project) =>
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
 * The newest announcement promoted on this page: published, its promotion not yet
 * over, and either for this page's project or for all of Open Waters. A project's
 * own announcement wins a tie with a sitewide one. The announcement's own page
 * never links to itself.
 */
export function promotedAnnouncement<T extends Promotable>(
  announcements: T[],
  { pathname, now, includeUnpublished = false }: Options,
): T | undefined {
  const project = pageProject(pathname);
  const specific = (a: T) => (a.data.projects.length ? 1 : 0);
  return announcements
    .filter((a) => includeUnpublished || (!a.data.draft && +a.data.date <= now))
    .filter((a) => a.data.promoteUntil && now < +a.data.promoteUntil)
    .filter(
      (a) =>
        !a.data.projects.length ||
        (project !== undefined && a.data.projects.includes(project)),
    )
    .filter((a) => !pathname.startsWith(`/updates/${a.id}/`))
    .sort(
      (a, b) => +b.data.date - +a.data.date || specific(b) - specific(a),
    )[0];
}
