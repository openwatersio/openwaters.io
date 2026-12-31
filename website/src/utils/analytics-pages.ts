export const analyticsPages = Object.keys(
  import.meta.glob("../pages/**/*.astro"),
)
  .filter((path) => !path.includes("["))
  .map((path) =>
    path
      .replace("../pages", "")
      .replace(/(?:index)?\.astro$/, "/")
      .replace(/\/+/g, "/"),
  );
