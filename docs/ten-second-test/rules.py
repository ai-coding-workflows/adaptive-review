"""Loads pull requests and applies the rules from openspec/changes/add-rule-based-overview.

Throwaway helper for make_tree.py, not part of the tool. Only reads from GitHub.
"""
import fnmatch, json, pathlib, re, subprocess, sys, unicodedata

OUT = pathlib.Path(__file__).resolve().parent / "out"

# --- Rules from openspec/changes/add-rule-based-overview ---------------------
LOCK = re.compile(r"(^|/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock|bun\.lockb?|[^/]+\.lock|go\.sum|go\.work\.sum|packages\.lock\.json)$")
GENERATED = re.compile(r"(^|/)(generated|__generated__|__snapshots__|snapshots|dist|vendor|third_party|node_modules)/|\.(snap|snap\.new|min\.js|min\.css|map)$|\.(g|gen|gr|freezed|drift|generated|pb)\.\w+$|_(gen|generated)\.\w+$|_pb2(_grpc)?\.pyi?$", re.I)
TESTS = re.compile(r"(^|/)(tests?|__tests__|__mocks__|spec|e2e|testdata|fixtures|cypress)/|[._-](test|tests|spec|e2e|cy)\.\w+$|\.test-d\.ts$|(^|/)test_[^/]+\.py$|(^|/)tests?\.rs$|(^|/)conftest\.py$|[a-z]Tests?\.(java|kt|cs|swift)$")
DOCS = re.compile(r"\.(md|mdx|rst|adoc)$", re.I)
I18N = re.compile(r"(^|/)(i18n|locales?|translations?|lang)/.*\.(json|ya?ml|properties|xlf)$|\.(po|pot|arb|xlf)$", re.I)
ASSETS = re.compile(r"\.(step|stp|iges|igs|stl|obj|ply|gltf|dae|dxf|svg)$", re.I)
PATH_RULES = {
    "CI and release workflows": re.compile(r"^\.github/(workflows|actions)/|(^|/)(\.gitlab-ci\.yml|Jenkinsfile|azure-pipelines\.yml)$|(^|/)\.circleci/"),
    "Review control": re.compile(r"(^|/)(CODEOWNERS|\.gitattributes)$"),
}
WORD_RULES = {
    "Access control": set("auth authn authz authentication authorization oauth oauth2 saml permission permissions acl rbac credential credentials password passwords secret secrets".split()),
    "Security and cryptography": set("crypto cryptography security encryption signing".split()),
    "Data migrations": {"migration", "migrations"},
    "Payments": {"payment", "payments", "billing"},
}


def gh(*args):
    r = subprocess.run(["gh", "api", "--hostname", "github.com", *args], capture_output=True, text=True, timeout=60)
    if r.returncode:
        raise RuntimeError(r.stderr.strip() or "gh failed")
    return r.stdout


def load(ref):
    m = re.fullmatch(r"(?:github:|https://github\.com/)?([\w-]+)/([\w.-]+)(?:#|/pull/)(\d+)(?:/\w*)?", ref)
    if not m:
        sys.exit(f"Not a pull request: {ref}")
    repo, number = f"{m[1]}/{m[2]}", m[3]
    pr = json.loads(gh(f"repos/{repo}/pulls/{number}"))
    pages = json.loads(gh("--paginate", "--slurp", f"repos/{repo}/pulls/{number}/files?per_page=100"))
    files = [f for page in pages for f in page]
    total = lambda k: sum(f[k] for f in files)
    if (total("additions"), total("deletions"), len(files)) != (pr["additions"], pr["deletions"], pr["changed_files"]):
        sys.exit(f"{ref}: GitHub did not deliver all files. Please choose another pull request.")
    try:
        attributes = gh("-H", "Accept: application/vnd.github.raw+json", f"repos/{repo}/contents/.gitattributes?ref={pr['base']['sha']}")
    except RuntimeError as e:
        if "404" not in str(e):
            raise
        attributes = ""
    marks = []
    for line in attributes.splitlines():
        pattern, *attrs = line.split() or [""]
        for a in attrs:
            if a in ("linguist-generated", "linguist-generated=true"):
                marks.append((pattern, True))
            elif a in ("-linguist-generated", "linguist-generated=false"):
                marks.append((pattern, False))
    return {"ref": f"{repo}#{number}", "title": pr["title"], "body": pr["body"] or "", "files": files, "marks": marks, "base": pr["base"]["sha"], "head": pr["head"]["sha"]}


def part_of(f, marks):
    path, generated = f["filename"], None
    for pattern, value in marks:
        if fnmatch.fnmatchcase(path, pattern.lstrip("/")) or "/" not in pattern and fnmatch.fnmatchcase(path.split("/")[-1], pattern):
            generated = value
    if generated is None:
        generated = bool(GENERATED.search(path))
    binary = f.get("patch") is None and not f["changes"] and f["status"] != "renamed"
    if LOCK.search(path) or generated or binary or ASSETS.search(path):
        return "other"
    if TESTS.search(path):
        return "tests"
    return "other" if DOCS.search(path) or I18N.search(path) else "source"


def words(path):
    parts = re.split(r"[/_.\-\s]+", path)
    return {p.lower() for p in parts} | {w.lower() for p in parts for w in re.findall(r"[A-Z]+(?![a-z])|[A-Z]?[a-z]+\d*", p)}


def matching_rules(f, part):
    paths = [f["filename"]] + ([f["previous_filename"]] if f.get("previous_filename") else [])
    if not f["changes"]:
        return [n for n, r in PATH_RULES.items() if len({bool(r.search(p)) for p in paths}) == 2]
    found = [n for n, r in PATH_RULES.items() if any(r.search(p) for p in paths)]
    if part == "source":
        found += [n for n, w in WORD_RULES.items() if any(words(p) & w for p in paths)]
    return found


STATES = [("new", ("added", "copied")), ("changed", ("modified", "changed", "unchanged")), ("moved", ("renamed",)), ("deleted", ("removed",))]


def states(files):
    """For example "3 new, 5 changed files" or "17 files, all new"."""
    counts = [(name, sum(f["status"] in keys for f in files)) for name, keys in STATES]
    counts = [(name, n) for name, n in counts if n]
    if len(counts) == 1:
        name, n = counts[0]
        return f"{n:,} files, all {name}" if n > 1 else f"1 {name} file"
    return ", ".join(f"{n:,} {name}" for name, n in counts) + " files"


def clean(s):
    return "".join(c if unicodedata.category(c) not in ("Cc", "Cf") else f"\\u{{{ord(c):x}}}" for c in s)
