import { z } from "astro/zod";

export const aisAggregatorRepository =
  "https://github.com/openwatersio/awesome-ais-aggregators";
const release = "v1.1.0";
const directoryUrl = `${aisAggregatorRepository}/releases/download/${release}/aggregators.json`;

const text = z.string().trim().min(1);
const httpsUrl = z.url({ protocol: /^https$/ });
const evidence = z.object({ detail: text, sourceUrl: httpsUrl });
const availability = z.discriminatedUnion("status", [
  evidence.extend({ status: z.enum(["yes", "conditional", "no"]) }),
  z.object({
    status: z.literal("unconfirmed"),
    detail: text.optional(),
    sourceUrl: httpsUrl.optional(),
  }),
]);
const directory = z
  .array(
    z.object({
      id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
      name: text,
      protocols: text,
      signup: text,
      benefit: text,
      setupUrl: httpsUrl,
      checkedOn: z.iso.date(),
      benefitSourceUrl: httpsUrl.optional(),
      access: z.object({
        free: availability,
        research: availability,
        contributors: availability,
        commercial: availability,
        shareElsewhere: availability,
        redistribute: availability,
      }),
      receptionLicense: evidence.nullable(),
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
