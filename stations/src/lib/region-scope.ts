/** Country paths whose administrative labels come from the reviewed registry. */
export const usesReviewedRegions = (path: string) => /^\/tides\/(de|fr|es)\//.test(path)
