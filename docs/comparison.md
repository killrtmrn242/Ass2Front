# Before / after comparison

Runtime: median of 5 runs, Chrome headless, 1440×900, CPU throttling ×1. Lighthouse: median of 3 runs per preset.

| Group | Metric | Initial | Optimized | Change |
|---|---|---:|---:|---:|
| Load (profiling build) | First React commit (dashboard mounted) | 716 ms | 312 ms | −56.5 % |
| Load (profiling build) | Mount render duration (Profiler) | 441.0 ms | 168.2 ms | −61.9 % |
| Load (profiling build) | Long-task time during load | 1,921 ms | 343 ms | −82.1 % |
| Load (profiling build) | DOM nodes after load | 80,117  | 5,466  | −93.2 % |
| Load (profiling build) | JS heap after load (after GC) | 63.2 MB | 16.5 MB | −73.8 % |
| Step: Idle 5 s | React commits | 7  | 6  | −14.3 % |
| Step: Idle 5 s | Σ render time (Profiler) | 881.2 ms | 0.4 ms | −100.0 % |
| Step: Idle 5 s | TableRow renders | 35,000  | 0  | −100.0 % |
| Step: Idle 5 s | Total blocking time | 2,607 ms | 0 ms | −100.0 % |
| Step: Type search | Worst interaction latency (input → next frame) | 1,140 ms | 20 ms | −98.3 % |
| Step: Type search | React commits | 10  | 11  | +10.0 % |
| Step: Type search | Σ render time (Profiler) | 1,109.8 ms | 15.3 ms | −98.6 % |
| Step: Type search | TableRow renders | 37,715  | 92  | −99.8 % |
| Step: Type search | Total blocking time | 2,808 ms | 0 ms | −100.0 % |
| Step: Clear search | Worst interaction latency (input → next frame) | 1,306 ms | 16 ms | −98.8 % |
| Step: Clear search | React commits | 11  | 12  | +9.1 % |
| Step: Clear search | Σ render time (Profiler) | 1,443.5 ms | 11.6 ms | −99.2 % |
| Step: Clear search | TableRow renders | 46,810  | 92  | −99.8 % |
| Step: Clear search | Total blocking time | 3,868 ms | 0 ms | −100.0 % |
| Step: Sort ×2 | Worst interaction latency (input → next frame) | 1,686 ms | 16 ms | −99.0 % |
| Step: Sort ×2 | React commits | 13  | 3  | −76.9 % |
| Step: Sort ×2 | Σ render time (Profiler) | 4,676.8 ms | 7.8 ms | −99.8 % |
| Step: Sort ×2 | TableRow renders | 65,000  | 46  | −99.9 % |
| Step: Sort ×2 | Total blocking time | 8,517 ms | 0 ms | −100.0 % |
| Step: Select 3 rows | Worst interaction latency (input → next frame) | 1,641 ms | 182 ms | −88.9 % |
| Step: Select 3 rows | React commits | 123  | 14  | −88.6 % |
| Step: Select 3 rows | Σ render time (Profiler) | 15,874.7 ms | 69.4 ms | −99.6 % |
| Step: Select 3 rows | TableRow renders | 230,000  | 69  | −100.0 % |
| Step: Select 3 rows | Total blocking time | 27,004 ms | 95 ms | −99.6 % |
| Step: N_opt slider ×5 | Worst interaction latency (input → next frame) | 3,101 ms | 85 ms | −97.3 % |
| Step: N_opt slider ×5 | React commits | 31  | 17  | −45.2 % |
| Step: N_opt slider ×5 | Σ render time (Profiler) | 6,339.7 ms | 84.0 ms | −98.7 % |
| Step: N_opt slider ×5 | TableRow renders | 65,000  | 115  | −99.8 % |
| Step: N_opt slider ×5 | Total blocking time | 10,281 ms | 33 ms | −99.7 % |
| Step: Date slider ×2 | Worst interaction latency (input → next frame) | 2,999 ms | 70 ms | −97.7 % |
| Step: Date slider ×2 | React commits | 21  | 8  | −61.9 % |
| Step: Date slider ×2 | Σ render time (Profiler) | 3,174.3 ms | 29.5 ms | −99.1 % |
| Step: Date slider ×2 | TableRow renders | 35,000  | 46  | −99.9 % |
| Step: Date slider ×2 | Total blocking time | 5,249 ms | 2 ms | −100.0 % |
| Step: Scroll table | React commits | 20  | 380  | +1800.0 % |
| Step: Scroll table | Σ render time (Profiler) | 2,022.0 ms | 197.7 ms | −90.2 % |
| Step: Scroll table | TableRow renders | 30,000  | 1,663  | −94.5 % |
| Step: Scroll table | Total blocking time | 4,335 ms | 0 ms | −100.0 % |
| Step: Scroll table | Average FPS while scrolling | 5.7 fps | 124.9 fps | ×22 |
| Step: Scroll table | p95 frame time | 499.3 ms | 13.9 ms | −97.2 % |
| Step: Scroll table | JS heap after scrolling | 68.0 MB | 24.9 MB | −63.4 % |
| Step: → Analytics | Worst interaction latency (input → next frame) | 55 ms | 12 ms | −78.1 % |
| Step: → Analytics | React commits | 36  | 10  | −72.2 % |
| Step: → Analytics | Σ render time (Profiler) | 3,058.3 ms | 183.0 ms | −94.0 % |
| Step: → Analytics | TableRow renders | 15,000  | 0  | −100.0 % |
| Step: → Analytics | Total blocking time | 7,605 ms | 551 ms | −92.8 % |
| Step: → Analytics | Time until 4 charts are drawn | 6,913 ms | 1,195 ms | −82.7 % |
| Bundle | JS on critical path (raw) | 1,196.8 KB | 290.1 KB | −75.8 % |
| Bundle | JS on critical path (gzip) | 364.0 KB | 93.0 KB | −74.5 % |
| Bundle | Total JS emitted (raw) | 1,579.2 KB | 1,531.4 KB | −3.0 % |
| Lighthouse (mobile) | Performance score | 70 /100 | 92 /100 | +22 pts |
| Lighthouse (mobile) | First Contentful Paint | 1,136 ms | 758 ms | −33.3 % |
| Lighthouse (mobile) | Largest Contentful Paint | 1,136 ms | 758 ms | −33.3 % |
| Lighthouse (mobile) | Speed Index | 2,696 ms | 1,148 ms | −57.4 % |
| Lighthouse (mobile) | Total Blocking Time | 19,935 ms | 348 ms | −98.3 % |
| Lighthouse (mobile) | JS execution time | 19,472 ms | 545 ms | −97.2 % |
| Lighthouse (mobile) | Main-thread work | 28,101 ms | 1,002 ms | −96.4 % |
| Lighthouse (mobile) | Unused JavaScript | 285 KB | 41 KB | −85.8 % |
| Lighthouse (desktop) | Performance score | 69 /100 | 100 /100 | +31 pts |
| Lighthouse (desktop) | First Contentful Paint | 206 ms | 208 ms | +1.2 % |
| Lighthouse (desktop) | Largest Contentful Paint | 206 ms | 208 ms | +1.2 % |
| Lighthouse (desktop) | Speed Index | 1,211 ms | 379 ms | −68.7 % |
| Lighthouse (desktop) | Total Blocking Time | 3,453 ms | 23 ms | −99.3 % |
| Lighthouse (desktop) | JS execution time | 5,068 ms | 130 ms | −97.4 % |
| Lighthouse (desktop) | Main-thread work | 7,197 ms | 243 ms | −96.6 % |
| Lighthouse (desktop) | Unused JavaScript | 285 KB | 41 KB | −85.8 % |
