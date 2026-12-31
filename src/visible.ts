/** Control characters, invisible characters, characters that change the reading direction, and line separators. Joined emoji stay as they are. */
const DECEPTIVE = /(?!(?<=\p{Extended_Pictographic}[\uFE0F\u{1F3FB}-\u{1F3FF}]?)\u200D\p{Extended_Pictographic})[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/gu;

/** Makes such characters visible as a code, so that foreign text cannot fake the display. */
export const visible = (text: string): string => text.replace(DECEPTIVE, (c) => `\\u{${c.codePointAt(0)!.toString(16)}}`);

/** The same for a text with several lines. */
export const visibleLines = (text: string): string[] =>
  text.replace(/\r\n?/g, "\n").split("\n").map((line) => visible(line.replaceAll("\t", "    ")));
