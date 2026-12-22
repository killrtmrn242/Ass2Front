"""Builds report figures and the before/after comparison table from results/*.json.

    python scripts/figures.py
Outputs: docs/figures/*.png and docs/comparison.md
"""
import gzip
import json
import os
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
RES = os.path.join(ROOT, "results")
FIG = os.path.join(ROOT, "docs", "figures")
os.makedirs(FIG, exist_ok=True)

C_INI = "#c0392b"
C_OPT = "#2e7d32"
plt.rcParams.update({"font.size": 10, "axes.spines.top": False, "axes.spines.right": False, "figure.dpi": 150})


def load(name):
    p = os.path.join(RES, name)
    return json.load(open(p, encoding="utf8")) if os.path.exists(p) else None


m = load("measure-summary.json")
b = load("bundles.json")
lh = load("lighthouse-summary.json")
if m is None or b is None:
    sys.exit("run measure.mjs and bundles.mjs first")

STEPS = ["idle5s", "search", "clearSearch", "sort", "select", "nOpt", "date", "scroll", "navigate"]
SHORT = {
    "idle5s": "Idle 5 s",
    "search": "Type search",
    "clearSearch": "Clear search",
    "sort": "Sort ×2",
    "select": "Select 3 rows",
    "nOpt": "N_opt slider ×5",
    "date": "Date slider ×2",
    "scroll": "Scroll table",
    "navigate": "→ Analytics",
}
I = m["initial"]
O = m["optimized"]


def pct(a, b_):
    if a in (None, 0):
        return None
    return (a - b_) / a * 100


def paired_bars(ax, labels, a, b_, title, ylabel, log=False):
    x = range(len(labels))
    w = 0.38
    ax.bar([i - w / 2 for i in x], a, w, label="initial", color=C_INI)
    ax.bar([i + w / 2 for i in x], b_, w, label="optimized", color=C_OPT)
    ax.set_xticks(list(x))
    ax.set_xticklabels(labels, rotation=25, ha="right")
    ax.set_title(title, fontweight="bold")
    ax.set_ylabel(ylabel)
    if log:
        ax.set_yscale("log")
    ax.legend(frameon=False)
    ax.grid(axis="y", alpha=0.3)


# Figure 1 - interaction latency (max Event Timing duration ~ INP of the step)
fig, ax = plt.subplots(figsize=(9, 3.6))
steps = [s for s in STEPS if s not in ("idle5s", "scroll", "navigate")]
paired_bars(ax, [SHORT[s] for s in steps], [max(I["steps"][s]["maxInput"], 1) for s in steps],
            [max(O["steps"][s]["maxInput"], 1) for s in steps],
            "Worst interaction latency per step (input → next frame, ≈ INP)", "ms (log scale)", log=True)
ax.axhline(200, ls="--", color="#555", lw=0.8)
ax.text(len(steps) - 0.5, 215, "INP 'good' threshold 200 ms", ha="right", fontsize=8, color="#555")
fig.tight_layout()
fig.savefig(os.path.join(FIG, "fig1-interaction-latency.png"))

# Figure 2 - React render time per step (sum of Profiler actualDuration) + TBT
fig, axes = plt.subplots(1, 2, figsize=(11, 3.8))
paired_bars(axes[0], [SHORT[s] for s in STEPS], [max(I["steps"][s]["renderTime"], 0.1) for s in STEPS],
            [max(O["steps"][s]["renderTime"], 0.1) for s in STEPS], "React render time (Σ Profiler actualDuration)",
            "ms (log scale)", log=True)
paired_bars(axes[1], [SHORT[s] for s in STEPS], [max(I["steps"][s]["tbt"], 0.1) for s in STEPS],
            [max(O["steps"][s]["tbt"], 0.1) for s in STEPS], "Main-thread blocking (Σ long tasks − 50 ms)",
            "ms (log scale)", log=True)
fig.tight_layout()
fig.savefig(os.path.join(FIG, "fig2-render-time-tbt.png"))

# Figure 3 - component render counts during 5 s of idling and one row selection
fig, axes = plt.subplots(1, 2, figsize=(11, 3.6))
for ax, step, title in ((axes[0], "idle5s", "Renders per component - idle 5 s"),
                        (axes[1], "sort", "Renders per component - sort ×2")):
    names = sorted(set(I["steps"][step]["renders"]) | set(O["steps"][step]["renders"]) - {"TableRow"})
    names = [n for n in names if n != "TableRow"]
    a = [I["steps"][step]["renders"].get(n, 0) for n in names]
    o = [O["steps"][step]["renders"].get(n, 0) for n in names]
    y = range(len(names))
    ax.barh([i + 0.2 for i in y], a, 0.4, color=C_INI, label="initial")
    ax.barh([i - 0.2 for i in y], o, 0.4, color=C_OPT, label="optimized")
    ax.set_yticks(list(y))
    ax.set_yticklabels(names)
    tr_i = I["steps"][step]["renders"].get("TableRow", 0)
    tr_o = O["steps"][step]["renders"].get("TableRow", 0)
    ax.set_title(f"{title}\n(TableRow: {tr_i:,.0f} → {tr_o:,.0f})", fontweight="bold")
    ax.legend(frameon=False)
    ax.grid(axis="x", alpha=0.3)
fig.tight_layout()
fig.savefig(os.path.join(FIG, "fig3-render-counts.png"))

# Figure 4 - bundle composition
fig, ax = plt.subplots(figsize=(8, 3.2))
for i, v in enumerate(["initial", "optimized"]):
    t = b[v]["totals"]
    ax.barh(i, t["initialJsRawKB"], color=C_INI if v == "initial" else C_OPT, label="critical path (index.html)" if i == 0 else None)
    ax.barh(i, t["lazyJsRawKB"], left=t["initialJsRawKB"], color="#bdbdbd", label="lazy chunks (on demand)" if i == 0 else None)
    ax.text(t["initialJsRawKB"] / 2, i, f"{t['initialJsRawKB']:.0f} KB\n({t['initialJsGzipKB']:.0f} KB gz)", ha="center",
            va="center", color="white", fontsize=9, fontweight="bold")
    ax.text(t["initialJsRawKB"] + t["lazyJsRawKB"] + 15, i, f"{t['jsFiles']} JS files", va="center", fontsize=9)
ax.set_yticks([0, 1])
ax.set_yticklabels(["initial", "optimized"])
ax.set_xlabel("JavaScript, KB (minified, uncompressed)")
ax.set_title("JavaScript loaded before first paint vs. deferred", fontweight="bold")
ax.legend(frameon=False, loc="lower right")
ax.set_xlim(0, 1900)
fig.tight_layout()
fig.savefig(os.path.join(FIG, "fig4-bundles.png"))

# Figure 5 - Lighthouse
if lh:
    fig, axes = plt.subplots(1, 2, figsize=(11, 3.6))
    for ax, preset in zip(axes, ["mobile", "desktop"]):
        if preset not in lh:
            continue
        keys = ["fcp", "lcp", "si", "tbt"]
        labels = ["FCP", "LCP", "Speed Index", "TBT"]
        paired_bars(ax, labels, [lh[preset]["initial"]["median"][k] for k in keys],
                    [lh[preset]["optimized"]["median"][k] for k in keys],
                    f"Lighthouse ({preset}) · score {lh[preset]['initial']['median']['score']:.0f} → "
                    f"{lh[preset]['optimized']['median']['score']:.0f}", "ms")
    fig.tight_layout()
    fig.savefig(os.path.join(FIG, "fig5-lighthouse.png"))

# Figure 6 - main-thread timeline from Chrome traces of the "search" step
def main_thread_tasks(path):
    with gzip.open(path, "rt", encoding="utf8") as f:
        data = json.load(f)
    ev = data["traceEvents"] if isinstance(data, dict) else data
    names = {}
    for e in ev:
        if e.get("ph") == "M" and e.get("name") == "thread_name" and e.get("args", {}).get("name") == "CrRendererMain":
            names[(e["pid"], e["tid"])] = True
    tasks = {}
    for e in ev:
        if e.get("ph") == "X" and e.get("name") == "RunTask" and (e.get("pid"), e.get("tid")) in names:
            tasks.setdefault((e["pid"], e["tid"]), []).append((e["ts"], e.get("dur", 0)))
    if not tasks:
        return []
    best = max(tasks.values(), key=lambda t: sum(d for _, d in t))
    t0 = min(t for t, _ in best)
    return [((t - t0) / 1000, d / 1000) for t, d in best if d > 1000]


traces = {v: os.path.join(RES, "traces", f"{v}-search.json.gz") for v in ("initial", "optimized")}
if all(os.path.exists(p) for p in traces.values()):
    fig, axes = plt.subplots(2, 1, figsize=(11, 3.4), sharex=True)
    for ax, v in zip(axes, ("initial", "optimized")):
        tasks = main_thread_tasks(traces[v])
        for start, dur in tasks:
            ax.broken_barh([(start, dur)], (0, 1), color=C_INI if dur > 50 else "#9e9e9e")
        busy = sum(d for _, d in tasks)
        long_ = sum(1 for _, d in tasks if d > 50)
        ax.set_yticks([])
        ax.set_ylabel(v, rotation=0, ha="right", va="center")
        ax.set_title(f"{v}: {busy:,.0f} ms of main-thread tasks > 1 ms, {long_} long tasks (red, > 50 ms)", fontsize=9, loc="left")
    axes[1].set_xlabel("time since trace start, ms  (typing “loam”, 120 ms between keys)")
    fig.suptitle("Chrome trace - renderer main thread during the search interaction", fontweight="bold")
    fig.tight_layout()
    fig.savefig(os.path.join(FIG, "fig6-main-thread-trace.png"))

# Comparison table (Markdown)
rows = []


def add(group, metric, a, b_, unit, digits=0, lower_better=True):
    if a is None or b_ is None:
        return
    p = pct(a, b_) if lower_better else (pct(b_, a) if a else None)
    if not lower_better and a:
        p = (b_ - a) / a * 100
    rows.append((group, metric, a, b_, unit, digits, p))


L_I, L_O = I["load"], O["load"]
add("Load (profiling build)", "First React commit (dashboard mounted)", L_I["firstCommit"], L_O["firstCommit"], "ms")
add("Load (profiling build)", "Mount render duration (Profiler)", L_I["mountRender"], L_O["mountRender"], "ms", 1)
add("Load (profiling build)", "Long-task time during load", L_I["longTaskTime"], L_O["longTaskTime"], "ms")
add("Load (profiling build)", "DOM nodes after load", L_I["domNodes"], L_O["domNodes"], "")
add("Load (profiling build)", "JS heap after load (after GC)", L_I["heapMB"], L_O["heapMB"], "MB", 1)
for s in STEPS:
    si, so = I["steps"][s], O["steps"][s]
    if si["inputs"] or so["inputs"]:
        add(f"Step: {SHORT[s]}", "Worst interaction latency (input → next frame)", si["maxInput"], so["maxInput"], "ms")
    add(f"Step: {SHORT[s]}", "React commits", si["commits"], so["commits"], "")
    add(f"Step: {SHORT[s]}", "Σ render time (Profiler)", si["renderTime"], so["renderTime"], "ms", 1)
    add(f"Step: {SHORT[s]}", "TableRow renders", si["renders"].get("TableRow", 0), so["renders"].get("TableRow", 0), "")
    add(f"Step: {SHORT[s]}", "Total blocking time", si["tbt"], so["tbt"], "ms")
    if s == "scroll":
        add("Step: " + SHORT[s], "Average FPS while scrolling", si["scroll"]["avgFps"], so["scroll"]["avgFps"], "fps", 1, lower_better=False)
        add("Step: " + SHORT[s], "p95 frame time", si["scroll"]["p95FrameMs"], so["scroll"]["p95FrameMs"], "ms", 1)
        add("Step: " + SHORT[s], "JS heap after scrolling", si["heapMB"], so["heapMB"], "MB", 1)
    if s == "navigate":
        add("Step: " + SHORT[s], "Time until 4 charts are drawn", si["navTime"], so["navTime"], "ms")
TI, TO = b["initial"]["totals"], b["optimized"]["totals"]
add("Bundle", "JS on critical path (raw)", TI["initialJsRawKB"], TO["initialJsRawKB"], "KB", 1)
add("Bundle", "JS on critical path (gzip)", TI["initialJsGzipKB"], TO["initialJsGzipKB"], "KB", 1)
add("Bundle", "Total JS emitted (raw)", TI["allJsRawKB"], TO["allJsRawKB"], "KB", 1)
if lh:
    for preset in ("mobile", "desktop"):
        if preset not in lh:
            continue
        a, o = lh[preset]["initial"]["median"], lh[preset]["optimized"]["median"]
        g = f"Lighthouse ({preset})"
        add(g, "Performance score", a["score"], o["score"], "/100", 0, lower_better=False)
        for k, lbl in (("fcp", "First Contentful Paint"), ("lcp", "Largest Contentful Paint"), ("si", "Speed Index"),
                       ("tbt", "Total Blocking Time"), ("bootup", "JS execution time"), ("mainThread", "Main-thread work"),
                       ("domSize", "DOM size"), ("unusedJs", "Unused JavaScript")):
            unit = "" if k == "domSize" else ("KB" if k == "unusedJs" else "ms")
            add(g, lbl, a.get(k), o.get(k), unit)


def f(v, d):
    return f"{v:,.{d}f}"


with open(os.path.join(ROOT, "docs", "comparison.md"), "w", encoding="utf8") as out:
    out.write("# Before / after comparison\n\n")
    out.write(f"Runtime: median of {m['meta']['runs']} runs, Chrome headless, 1440×900, CPU throttling ×{m['meta']['cpuThrottling']}. ")
    if lh:
        out.write(f"Lighthouse: median of {lh['meta']['runs']} runs per preset.\n\n")
    out.write("| Group | Metric | Initial | Optimized | Change |\n|---|---|---:|---:|---:|\n")
    for g, metric, a, b_, unit, d, p in rows:
        if p is None:
            ch = "—"
        elif metric == "Performance score":
            ch = f"+{b_ - a:.0f} pts"
        elif metric == "Average FPS while scrolling":
            ch = f"×{b_ / a:.0f}" if a else "—"
        elif abs(p) < 0.05:
            ch = "0 %"
        else:
            ch = f"−{p:.1f} %" if p > 0 else f"+{-p:.1f} %"
        out.write(f"| {g} | {metric} | {f(a, d)} {unit} | {f(b_, d)} {unit} | {ch} |\n")
json.dump([dict(group=g, metric=mt, initial=a, optimized=b_, unit=u, digits=d, change=p) for g, mt, a, b_, u, d, p in rows],
          open(os.path.join(RES, "comparison.json"), "w", encoding="utf8"), indent=1)
print("figures:", sorted(os.listdir(FIG)))
