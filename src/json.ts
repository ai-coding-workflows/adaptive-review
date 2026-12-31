import type { Overview } from "./overview.ts";

/** Direction and control characters are escaped, so that they have no effect where the output is shown. */
export const toJson = (o: Overview): string =>
  `${JSON.stringify(o, null, 2).replace(/[\u007f-\u009f\p{Cf}\p{Zl}\p{Zp}]/gu, (c) => [...Array(c.length).keys()].map((i) => `\\u${c.charCodeAt(i).toString(16).padStart(4, "0")}`).join(""))}\n`;
