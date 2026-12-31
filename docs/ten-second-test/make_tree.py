#!/usr/bin/env python3
"""Creates a clickable tree overview of one or more pull requests.

Throwaway prototype, not part of the tool. Needs Python 3.9+ and a signed-in `gh`.
Only reads from GitHub. The pages contain no scripts. Results go to out/.

    python3 make_tree.py owner/repository#184 ...
"""
import collections, hashlib, html, json, re, sys
from rules import ASSETS, DOCS, I18N, OUT, STATES, clean, gh, load, matching_rules, part_of, states

ROWS, CHILDREN = 10, 8  # rows visible at first, entries per directory before the rest is folded
STATE = {key: name for name, keys in STATES for key in keys}
esc = lambda s: html.escape(clean(s))
lines = lambda files: sum(f["changes"] for f in files)
key = lambda f: hashlib.sha256(f["filename"].encode()).hexdigest()[:16]
plural = lambda n, one, many: f"{n:,} {one if n == 1 else many}"


def kind(f):
    """Only for the heading of the last category."""
    if DOCS.search(f["filename"]) or I18N.search(f["filename"]):
        return "docs"
    binary = f.get("patch") is None and not f["changes"] and f["status"] != "renamed"
    return "assets" if ASSETS.search(f["filename"]) or binary else "generated"


def size(files):
    """Bytes of files whose lines cannot be counted: as they are now, or as they were if deleted."""
    return sum(f["size"] for f in files)


def bytes_text(n):
    for unit, step in (("GB", 1e9), ("MB", 1e6), ("KB", 1e3)):
        if n >= step:
            return f"{n / step:,.1f} {unit}" if n < 10 * step else f"{n / step:,.0f} {unit}"
    return f"{n} bytes"


def add_sizes(files, before, after):
    """`before` and `after` map paths to entries of the project tree with `sha` and `size`."""
    for f in files:
        old = before.get(f.get("previous_filename") or f["filename"], {}) if f["status"] != "added" else {}
        new = after.get(f["filename"], {}) if f["status"] != "removed" else {}
        uncounted = not f["changes"] and f.get("patch") is None and old.get("sha") != new.get("sha")
        f["size"] = (new or old).get("size", 0) if uncounted else 0
        f["size_before"] = old.get("size", 0) if uncounted else 0
        f["uncounted"] = bool(uncounted and max(f["size"], f["size_before"]))


class Folder:
    def __init__(self, path, files):
        self.path, self.files, depth = path, files, len(path)
        below = collections.defaultdict(list)
        self.direct = []
        for f in files:
            parts = f["filename"].split("/")
            if len(parts) == depth + 1:
                self.direct.append(f)
            else:
                below[path + (parts[depth],)].append(f)
        order = lambda fs: (-lines(fs), -size(fs), fs[0]["filename"])
        self.folders = [Folder(p, fs) for p, fs in sorted(below.items(), key=lambda x: order(x[1]))]
        self.direct.sort(key=lambda f: (-f["changes"], -f["size"], f["filename"]))
        self.skipped, self.open = [], False
        # A directory whose only change is one subdirectory shares its row with it.
        if path and not self.direct and len(self.folders) == 1:
            only = self.folders[0]
            self.skipped = [self.path] + only.skipped
            self.path, self.direct, self.folders = only.path, only.direct, only.folders

    def rows(self):
        n = len(self.folders) + (1 if len(self.direct) > 3 else len(self.direct))
        return min(n, CHILDREN + 1)


def open_first(root):
    """Opens the heaviest directories while the page still fits on one screen."""
    visible, shown = [root], 0
    while True:
        closed = [f for f in visible if not f.open and (f is root or lines(f.files) >= 0.2 * lines(root.files))]
        closed = [f for f in closed if f is root or shown + f.rows() <= ROWS]
        if not closed:
            return
        best = max(closed, key=lambda f: lines(f.files))
        best.open = True
        shown += best.rows()
        visible += best.folders[:CHILDREN]


class Page:
    def __init__(self, pr, tree):
        self.pr, self.children = pr, collections.defaultdict(lambda: (set(), set()))
        self.count = collections.Counter()
        for e in tree:
            *folder, name = e["path"].split("/")
            self.children[tuple(folder)][e["type"] != "tree"].add(name)
            if e["type"] != "tree":
                for n in range(len(folder)):
                    self.count[tuple(folder[:n + 1])] += 1
        self.touched = {tuple(f[k].split("/")[:n]) for f in pr["files"] for k in ("filename", "previous_filename") if f.get(k) for n in range(1, f[k].count("/") + 2)}
        for f in pr["files"]:
            f["base_part"] = part_of(f, pr["marks"])
            f["rules"] = matching_rules(f, f["base_part"])
            f["state"] = STATE[f["status"]]
        code = [f for f in pr["files"] if f["base_part"] != "other"]
        self.rest = [f for f in pr["files"] if f["base_part"] == "other"] if code else []
        self.root = Folder((), code or pr["files"])
        self.scale = max([lines(f.files) for f in self.root.folders] + [lines(self.root.direct), 1])

    def bar(self, files):
        out = []
        for state in ("new", "changed", "moved", "deleted"):
            n = sum(f["changes"] for f in files if f["state"] == state)
            if n:
                out.append(f'<i class="{state}" style="width:{max(0.6, 100 * n / self.scale):.2f}%"></i>')
        return f'<span class="bar" aria-hidden="true">{"".join(out)}</span>'

    def row(self, name, files, depth, bar=True, words=None, heading=False):
        spots = [f for f in files if f["rules"]]
        moved = [f for f in files if f["state"] == "moved"]
        tests = files and words is None and all(f["base_part"] == "tests" for f in files)
        words = words or states(files).replace(" files", "").replace(" file", "").replace(", all ", " ")
        if moved:
            groups = {self.move_of[key(f)] for f in moved}
            target = "o-" + key(moved[0]) if len(moved) == 1 else f"m-{groups.pop()}" if len(groups) == 1 else "moved"
            words = re.sub(r"([\d,]+ )?moved", lambda m: f'<a href="#{target}">{m[0]}</a>', words)
        amount = f"{lines(files):,}" if lines(files) or not size(files) else ""
        if size(files):
            amount += f"<small> lines</small><small class=size>+ {bytes_text(size(files))}</small>" if amount else f"<small class=size>{bytes_text(size(files))}</small>"
        elif heading:
            amount += "<small> lines</small>"
        reading = f'<a href="#{"s-" + key(spots[0]) if len(spots) == 1 else "read"}">{len(spots)} to read</a>' if spots else ""
        return (f'<span class="name{"" if bar else " wide"}" style="padding-left:{depth * 20 + 17}px">{name}{" <small>tests</small>" if tests else ""}</span>'
                f'{self.bar(files) if bar else ""}<span class="n">{amount}</span>'
                f'<span class="words">{words}</span><span class="spots">{reading}</span>')

    def file(self, f, depth, bar, name=None):
        anchor = hashlib.sha256(f["filename"].encode()).hexdigest()
        repo, number = self.pr["ref"].split("#")
        link = f'<a href="https://github.com/{repo}/pull/{number}/files#diff-{anchor}" target="_blank" rel="noreferrer">{esc(name or f["filename"].split("/")[-1])}</a>'
        return f'<div class="row file"{f" id=f-{key(f)}" if name is None else ""}>{self.row(link, [f], depth, bar, f["state"] + (f", was {bytes_text(f['size_before'])}" if f["uncounted"] and f["state"] in ("changed", "moved") else ""))}</div>'

    def details(self, row, inner, opened=False, cls=""):
        return f'<details class="{cls}"{" open" if opened else ""}><summary class="row">{row}</summary>{inner}</details>'

    def context(self, folder):
        """What the project already contains next to the changes. Sits at the end of the row of an open folder."""
        parts, total = [], 0
        for path in folder.skipped + [folder.path]:
            folders, files = self.children.get(path, (set(), set()))
            folders = sorted(n for n in folders if path + (n,) not in self.touched)
            files = sorted(n for n in files if path + (n,) not in self.touched)
            if not folders and not files:
                continue
            total += len(folders) + len(files)
            where = esc("/".join(path)) + "/" if path else "the project root"
            names = "".join(f"<li>{esc(n)}/ <small>{plural(self.count[path + (n,)], 'file', 'files')}</small></li>" for n in folders)
            names += "".join(f"<li>{esc(n)}</li>" for n in files[:40]) + (f"<li>and {len(files) - 40:,} more files</li>" if len(files) > 40 else "")
            parts.append((where, f"<p>Unchanged in {where}</p><ul>{names}</ul>"))
        if not parts:
            return ""
        where = " in " + " and ".join(w for w, _ in parts)
        return f'<details class="context next"><summary>{total:,} unchanged<span class="hidden">{where}</span></summary>{"".join(p for _, p in parts)}</details>'

    def folder(self, folder, depth, bar=True):
        entries = [self.details(self.row(esc("/".join(f.path[len(folder.path):])) + "/", f.files, depth, bar), self.folder(f, depth + 1, bar), f.open) for f in folder.folders]
        direct = "".join(self.file(f, depth + (len(folder.direct) > 3), bar) for f in folder.direct)
        if len(folder.direct) > 3:
            label = f"{len(folder.direct):,} files" + (" directly here" if folder.folders else "")
            entries.append(self.details(self.row(label, folder.direct, depth, bar), direct, not folder.folders))
        elif direct:
            entries.append(direct)
        if len(folder.folders) > CHILDREN:
            small = [f for x in folder.folders[CHILDREN:] for f in x.files]
            fold = self.details(self.row(f"{len(folder.folders) - CHILDREN} smaller folders", small, depth, bar), "".join(entries[CHILDREN:len(folder.folders)]))
            entries[CHILDREN:len(folder.folders)] = [fold]
        return self.context(folder) + "".join(entries)

    def moves(self):
        """Groups moved files by where they came from and where they went."""
        groups = collections.defaultdict(list)
        for f in self.pr["files"]:
            if f["state"] == "moved":
                old, new = f["previous_filename"].split("/")[:-1], f["filename"].split("/")[:-1]
                while old and new and old[-1] == new[-1] and old != new:
                    old, new = old[:-1], new[:-1]
                groups[tuple(old), tuple(new)].append(f)
        self.move_groups = sorted(groups.items(), key=lambda g: (-len(g[1]), g[0]))
        self.move_of = {key(f): n for n, (_, fs) in enumerate(self.move_groups) for f in fs}

    def moved_list(self):
        if not self.move_groups:
            return ""
        out = []
        for n, ((old, new), files) in enumerate(self.move_groups):
            same = 0
            while same < min(len(old), len(new)) and old[same] == new[same]:
                same += 1
            place = "/".join(old[:same]) + "/" if same else "the project root"
            path = lambda p: esc("/".join(p[same:]) + "/") if p[same:] else "directly here"
            title = f"{path(old)} → {path(new)}" if old != new else "renamed"
            items = []
            for f in sorted(files, key=lambda f: f["filename"]):
                a, b = (f[k].split("/")[-1] for k in ("previous_filename", "filename"))
                edited = f"{f['changes']:,} lines changed" if f["changes"] else "content changed" if f["uncounted"] else "content unchanged"
                items.append(f'<li id="o-{key(f)}"><a href="#f-{key(f)}">{esc(b)}</a>{f" <small>was {esc(a)}</small>" if a != b else ""} <small>{edited}</small></li>')
            out.append(f'<details class="move"><summary>{title} <small>{plural(len(files), "file", "files")}, in {esc(place)}</small></summary><ul id="m-{n}">{"".join(items)}</ul></details>')
        rest = f'<details class="move"><summary>{len(out) - 8} smaller moves</summary>{"".join(out[8:])}</details>' if len(out) > 9 else "".join(out[8:])
        return f'<section id="moved"><h2>Moved files</h2>{"".join(out[:8])}{rest}</section>'

    def section(self, title, note, files, inner, opened):
        """A category. Looks different from a folder on purpose."""
        return self.details(self.row(f"{title} <small>{note}</small>", files, 0, False, heading=True), inner, opened, "category")

    def description(self):
        """The author's text as plain text, closed by default. Hidden comments from templates are left out."""
        body = re.sub(r"<!--.*?(-->|$)", "", self.pr["body"].replace("\r\n", "\n"), flags=re.S).strip()
        if not body:
            return '<p class="facts">The author wrote no description.</p>'
        text = "\n".join(esc(line.replace("\t", "    ")) for line in re.sub(r"\n{3,}", "\n\n", body).split("\n"))
        return f'<details class="context about"><summary>Author\'s description</summary><div>{text}</div></details>'

    def html(self):
        pr, files = self.pr, self.pr["files"]
        open_first(self.root)
        self.moves()
        part = lambda name: lines([f for f in files if name == ("deleted" if f["state"] == "deleted" else f["base_part"])])
        sizes = [f"{n:,} {label}" for label, n in (("source", part("source")), ("tests", part("tests")), ("in deleted files", part("deleted")), ("docs, assets, generated", part("other"))) if n]
        blobs = [f for f in files if f["uncounted"]]
        binary = ""
        if blobs:
            grown = sum((0 if f["state"] == "deleted" else f["size"]) - f["size_before"] for f in blobs)
            change = f"{bytes_text(abs(grown))} {'more' if grown > 0 else 'less'} than before" if grown else "same size as before"
            change = "all new" if all(f["state"] == "new" for f in blobs) else change
            binary = f"<br>{plural(len(blobs), 'file', 'files')} without countable lines: {bytes_text(size(blobs))}, {change}"
        spots = sorted((f for f in files if f["rules"]), key=lambda f: (-f["changes"], f["filename"]))
        if spots:
            reads = "<h2>Read these line by line</h2>" + "".join(f'<div class="spot" id="s-{key(f)}">{self.file(f, 0, False, f["filename"])}<small>{", ".join(f["rules"])} · <a href="#f-{key(f)}">show in the tree</a></small></div>' for f in spots)
        else:
            reads = "<h2>No built-in rule matched</h2><p>This does not mean there is nothing to check. The rules only know a few critical areas.</p>"
        kinds = collections.Counter(kind(f) for f in self.rest or files)
        note = ", ".join(f"{kinds[k]:,} {k}" for k in ("docs", "assets", "generated") if kinds[k])
        code = "Source and tests" if any(f["base_part"] != "other" for f in files) else "Docs, assets, generated"
        rest, keep = "", self.children
        if self.rest:
            root = Folder((), self.rest)
            root.skipped, self.children = [], {}
            rest = self.section("Docs, assets, generated", note, self.rest, self.folder(root, 0, False), False)
            self.children = keep
        tree = self.section(code, "" if code[0] == "S" else note, self.root.files, self.folder(self.root, 0), True)
        used = [s for s in ("new", "changed", "moved", "deleted") if any(f["state"] == s for f in files)]
        legend = "".join(f'<span><i class="{s}"></i>{s} files</span>' for s in used)
        return f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>{esc(pr["ref"])}</title><style>{CSS}</style>
<h1>{esc(pr["title"])}</h1><p class="facts">{esc(pr["ref"])} · <b>{states(files)}</b><br>{lines(files):,} changed lines: {" · ".join(sizes)}{binary}</p>
{self.description()}
<p class="legend">{legend}</p><main>{tree}{rest}</main><section id="read">{reads}</section>{self.moved_list()}</html>"""


CSS = """body{font:15px/1.45 system-ui,sans-serif;color:#191919;background:#fff;max-width:1080px;margin:28px auto;padding:0 20px}
h1{font-size:21px;margin:0 0 4px}h2{font-size:16px;margin:28px 0 6px}p{margin:4px 0}small,.facts,.n,.words,.context,.legend{color:#5f5f5f}.facts b{color:#191919}small{font-size:12.5px}
main{margin-top:10px}
.row{display:grid;grid-template-columns:minmax(0,1fr) 200px 104px 205px 62px 112px;gap:12px;align-items:center;min-height:32px;border-bottom:1px solid #efefef}
summary{cursor:pointer;list-style:none}summary::-webkit-details-marker{display:none}summary.row:hover,.file:hover{background:#f6f8fa}
.name{overflow-wrap:anywhere;text-indent:-17px}.name>*{text-indent:0}.wide{grid-column:span 2}summary .name::before{content:"";display:inline-block;border:4.5px solid transparent;border-left:6px solid #777;margin:0 4px 0 3px}
details[open]>summary .name::before{transform:translate(-2px,2px) rotate(90deg)}.file .name::before{content:"";display:inline-block;width:17px}
.bar{display:flex;gap:1px;height:13px}.bar i,.legend i{border-radius:2px;flex:none}.legend i{display:inline-block;width:11px;height:11px;margin-right:6px}.legend span{margin-right:18px;font-size:13px}
.new{background:#c98500}.changed{background:#2a6fdb}.moved{background:#fff;box-shadow:inset 0 0 0 2px #2a6fdb}.deleted{background:repeating-linear-gradient(135deg,#8a8a8a 0 2px,#e3e3e3 2px 5px)}
.n{text-align:right;font-variant-numeric:tabular-nums}.n{white-space:nowrap}.n .size{display:block;line-height:1.2}.words{font-size:13px}.spots a{color:#b3123c;font-weight:600;font-size:13px;white-space:nowrap}.words a,.spot small a,.move a{color:inherit}
.file .name a{color:inherit;text-decoration:none}.file .name a:hover{text-decoration:underline}
.context{font-size:13px;padding:5px 0}.context>summary:hover{text-decoration:underline}.context>summary::before{content:"+ "}.context[open]>summary::before{content:"− "}
.next{position:relative;margin-top:-33px;padding:0;pointer-events:none}.next>*{pointer-events:auto}.next>summary{width:max-content;min-width:112px;height:32px;line-height:32px;margin-left:auto;text-align:right;cursor:pointer;white-space:nowrap}.next[open]{border-bottom:1px solid #efefef}.next p{margin:6px 0 0;font-weight:600}
.hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.context ul{columns:4 170px;margin:2px 0 8px;padding:0;list-style:none}.context li{overflow-wrap:anywhere}
.about div{white-space:pre-wrap;overflow-wrap:anywhere;max-width:75ch;max-height:320px;overflow:auto;color:#191919;border-left:3px solid #e0e0e0;padding:2px 12px;margin:4px 0}.about>summary{cursor:pointer;width:max-content}
.category>summary{background:#f1f3f5;border-bottom:1px solid #d9dde1}.category>summary .name{font-weight:650}.category>summary .name small{font-weight:400}.category+.category{margin-top:18px}.category>summary.row:hover{background:#e8ebee}
.move{margin:6px 0}.move summary{cursor:pointer}.move summary::before{content:"+ ";color:#5f5f5f}.move[open]>summary::before{content:"− "}.move ul{margin:4px 0 8px;padding-left:18px;list-style:none}
:target,.file:target{background:#fff3c4}[id]{scroll-margin-top:12px}.move [id]{scroll-margin-top:64px}
.spot{border-left:4px solid #b3123c;padding-left:8px;margin:8px 0}.spot .row{border:0;min-height:0;grid-template-columns:minmax(0,1fr) 0 104px 90px}.spot .name{padding-left:0!important;text-indent:0}.spot .file .name::before,.spot .spots{display:none}
:focus-visible{outline:2px solid #2a6fdb;outline-offset:-2px}
@media(max-width:760px){.row{grid-template-columns:minmax(0,1fr) 54px 104px;gap:8px}.words,.spots:empty{display:none}.spots{grid-column:1/-1;padding-left:20px}.context ul{columns:2}.next{margin-top:0}.next>summary{width:auto;text-align:left;padding-left:20px}}"""


def overview(ref):
    pr = load(ref)
    tree, after = (json.loads(gh(f"repos/{pr['ref'].split('#')[0]}/git/trees/{pr[k]}?recursive=1")) for k in ("base", "head"))
    add_sizes(pr["files"], *({e["path"]: e for e in t["tree"]} for t in (tree, after)))
    page = Page(pr, tree["tree"])
    return pr, page, page.html(), tree["truncated"]


def main():
    if len(sys.argv) < 2 or sys.argv[1] in ("-h", "--help"):
        sys.exit(__doc__)
    OUT.mkdir(exist_ok=True)
    for ref in sys.argv[1:]:
        pr, _, content, truncated = overview(ref)
        page = OUT / f"tree-{re.sub('[^A-Za-z0-9.-]+', '-', pr['ref'])}.html"
        page.write_text(content, encoding="utf-8")
        print(page, "(project tree incomplete)" if truncated else "")


if __name__ == "__main__":
    main()
