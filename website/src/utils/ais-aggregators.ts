import { z } from "astro/zod";

export const aisAggregatorRepository =
  "https://github.com/openwatersio/awesome-ais-aggregators";
const release = "v1.0.0";
const directoryUrl = `${aisAggregatorRepository}/releases/download/${release}/aggregators.json`;

const text = z.string().trim().min(1);
const directory = z
  .array(
    z.object({
      id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
      name: text,
      protocols: text,
      signup: text,
      benefit: text,
      setupUrl: z.url({ protocol: /^https$/ }),
      checkedOn: z.iso.date(),
      needsVerification: z.boolean().optional(),
    }),
  )
  .nonempty()
  .refine(
    (entries) => new Set(entries.map(({ id }) => id)).size === entries.length,
    "Network IDs must be unique",
  );

export async function loadAisAggregators() {
  const response = await fetch(directoryUrl, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(
      `Cannot fetch AIS aggregator directory ${release} (HTTP ${response.status})`,
    );
  }
  const result = directory.safeParse(await response.json());
  if (!result.success) {
    throw new Error(
      `Invalid AIS aggregator directory ${release}\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
