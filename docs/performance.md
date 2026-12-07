# Document lookup performance

## Workload

The benchmark creates an isolated home and data directory.
It writes 1,000 small skill documents in one Codex workspace.
It reads `skill-500` through both the manager and the real HTTP interface.
It also measures full workspace discovery.
Every measured call checks the returned result.

Each measurement has one warm-up call.
Document measurements use 15 samples. Full discovery uses 5 samples.
The results include local filesystem and HTTP costs.
They exclude browser rendering, Git downloads, and npm builds.
No source files or user agent directories are changed.

## Observed results

The comparison used Node.js v22.22.1 in the same WSL2 workspace.
The host CPU was an Intel Core Ultra 5 125H.
The baseline is commit `d313e55`.
The two versions ran in sequence with separate, equivalent test directories.

| Operation | Baseline median | Changed median | Baseline p95 | Changed p95 |
| --- | ---: | ---: | ---: | ---: |
| Manager document read | 432.27 ms | 1.02 ms | 460.95 ms | 1.50 ms |
| HTTP document read | 439.95 ms | 3.10 ms | 482.55 ms | 5.69 ms |
| Full discovery | 499.50 ms | 477.30 ms | 532.75 ms | 494.87 ms |

The selected manager read was about 423 times faster by median.
The HTTP document read was about 142 times faster by median.
Full discovery did not show a comparable gain.
These are local observations, not a claim that the complete application is 100 times faster.
Results will vary with filesystem, system load, document size, and tree shape.
The small sample does not establish a stable full-discovery improvement.

Previously, a selected document read scanned every skill first.
It now follows only the requested path.
The same discovery function still enforces depth, skipped-directory, and cycle rules.
Property tests check that only the selected document is read.
They also check that a malformed sibling cannot block that read.
No cache is needed, so later file edits remain visible.

## Run the benchmark

From the repository root:

```sh
node scripts/benchmark.js
```

Set `TMPDIR` to choose the temporary parent directory.
Without it, the benchmark uses the user cache directory.
The benchmark removes its own test directory when it finishes.

To compare another source version, export its `src/` directory outside the repository.
Its parent directory must have a `package.json` with `"type": "module"`.
Pass that version's server module to the same benchmark:

```sh
node scripts/benchmark.js /path/to/baseline/src/server.js
```

Run the versions in sequence. Do not run benchmarks with other tests at the same time.

## Code size

Single-skill and group deployment now use one private implementation.
It owns conflict checks, repeated operations, link changes, and recovery.
The shared implementation removes duplicate decisions.
The document path checks and snapshot consistency fix also need code.
`src/manager.js` changes from 508 to 507 lines in this revision.

This does not meet a 50 percent code reduction target.
No feature, original regression test, bundled skill, or license was removed to reduce a line count.
The new property tests and audit documents increase the total repository size.
