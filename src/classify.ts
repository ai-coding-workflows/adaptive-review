import type { GeneratedMark } from "./attributes.ts";
import type { ChangedFile, TreeEntry } from "./github.ts";

export type State = "new" | "changed" | "moved" | "deleted";
export type Content = "source" | "tests" | "other";
export type Kind = "lockfile" | "generated" | "asset" | "binary" | "documentation" | "translation";

export const STATES: readonly State[] = ["new", "changed", "moved", "deleted"];

const LOCKFILE = /(^|\/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock|bun\.lockb?|[^/]+\.lock|go\.sum|go\.work\.sum|packages\.lock\.json)$/;
const GENERATED =
  /(^|\/)(generated|__generated__|__snapshots__|snapshots|dist|vendor|third_party|node_modules)\/|\.(snap|snap\.new|min\.js|min\.css|map)$|\.(g|gen|gr|freezed|drift|generated|pb)\.\w+$|_(gen|generated)\.\w+$|_pb2(_grpc)?\.pyi?$/i;
const ASSET = /\.(step|stp|iges|igs|stl|obj|ply|gltf|dae|dxf|svg)$/i;
const TESTS =
  /(^|\/)(tests?|__tests__|__mocks__|spec|e2e|testdata|fixtures|cypress)\/|[._-](test|tests|spec|e2e|cy)\.\w+$|\.test-d\.ts$|(^|\/)test_[^/]+\.py$|(^|\/)tests?\.rs$|(^|\/)conftest\.py$|[a-z]Tests?\.(java|kt|cs|swift)$/;
// By extension and not by directory: a documentation website contains source code.
const DOCUMENTATION = /\.(md|mdx|rst|adoc)$/i;
const TRANSLATION = /(^|\/)(i18n|locales?|translations?|lang)\/.*\.(json|ya?ml|properties|xlf)$|\.(po|pot|arb|xlf)$/i;

export function stateOf(status: string): State {
  if (status === "added" || status === "copied") return "new";
  if (status === "renamed") return "moved";
  return status === "removed" ? "deleted" : "changed";
}

/** What a file contains, judged by its path. Configuration and unknown types count as source, so that nothing is overlooked. */
export function classify(path: string, binary: boolean, mark: GeneratedMark): { content: Content; kind: Kind | null } {
  const other = (kind: Kind) => ({ content: "other" as const, kind });
  if (LOCKFILE.test(path)) return other("lockfile");
  if (mark ?? GENERATED.test(path)) return other("generated");
  if (ASSET.test(path)) return other("asset");
  if (binary) return other("binary");
  if (TESTS.test(path)) return { content: "tests", kind: null };
  if (DOCUMENTATION.test(path)) return other("documentation");
  if (TRANSLATION.test(path)) return other("translation");
  return { content: "source", kind: null };
}

/** Bytes before and after the change. A side without the file is 0. */
export interface Size {
  before: number;
  after: number;
}

export type Entries = Map<string, TreeEntry>;

/**
 * Finds files whose content changed although GitHub counts no lines, such as images.
 * Without the project trees, the size stays unknown and only the missing patch gives them away.
 */
export function uncountedSize(file: ChangedFile, before: Entries | null, after: Entries | null): { binary: boolean; size: Size | null } {
  if (file.additions + file.deletions > 0 || file.hasPatch) return { binary: false, size: null };
  const state = stateOf(file.status);
  if (!before || !after) return { binary: state !== "moved", size: null };
  const old = state === "new" ? undefined : before.get(file.previousPath ?? file.path);
  const now = state === "deleted" ? undefined : after.get(file.path);
  if (!old && !now) return { binary: state !== "moved", size: null };
  const size = { before: old?.size ?? 0, after: now?.size ?? 0 };
  const changed = old?.sha !== now?.sha && size.before + size.after > 0;
  return changed ? { binary: true, size } : { binary: false, size: null };
}
