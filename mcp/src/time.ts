import {
  DEFAULT_SUPPORTED_END,
  DEFAULT_SUPPORTED_START,
} from "@openwaters/almanac";
import { z } from "zod";

export const DAY_MS = 86_400_000;

/** An error whose message is written for the person asking. */
export class ToolError extends Error {}

const EXAMPLES =
  "a UTC date such as 2026-12-24, or a time with an offset such as 2026-12-24T08:32Z";

/** A plain string: a date pattern here would be repeated in every tool's schema. */
export const instant = z.string().describe(EXAMPLES);

function parse(value: string): number {
  const match =
    /^(\d{4}-\d{2}-\d{2})(?:T([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d))?$/.exec(
      value,
    );
  const day = match && new Date(`${match[1]}T00:00:00Z`);
  // Date rolls February 30 into March, so compare it with what was asked.
  if (
    !match ||
    !day ||
    Number.isNaN(day.getTime()) ||
    day.toISOString().slice(0, 10) !== match[1]
  )
    throw new ToolError(`“${value.slice(0, 40)}” is not ${EXAMPLES}.`);
  return Math.floor(Date.parse(value) / 1000) * 1000;
}

function supported(time: number, last: number): Date {
  if (time < DEFAULT_SUPPORTED_START || time > last)
    throw new ToolError("Almanac covers 1950 through 2100 (UTC).");
  return new Date(time);
}

export function toInstant(value: string): Date {
  return supported(parse(value), DEFAULT_SUPPORTED_END - 1);
}

export function toRange(start: string, end: string, maxDays: number) {
  const range = {
    start: supported(parse(start), DEFAULT_SUPPORTED_END),
    end: supported(parse(end), DEFAULT_SUPPORTED_END),
  };
  const length = range.end.getTime() - range.start.getTime();
  if (length <= 0) throw new ToolError("The range must end after it starts.");
  if (length > maxDays * DAY_MS)
    throw new ToolError(`Ask for at most ${maxDays} days at a time.`);
  return range;
}

/**
 * To the minute, since Almanac's event times are good to about one. Rounds down,
 * as the links do, so an event never prints outside the range it was found in.
 */
export function toMinute(time: Date | number): string {
  const minute = Math.floor(Number(time) / 60_000) * 60_000;
  return `${new Date(minute).toISOString().slice(0, 16)}Z`;
}
