# Python / Pyodide (optional)

No Pyodide or Python runtime binaries are embedded. The JS bridge accepts only structured events (`type`, `origin`, `url`, `time`, `module`, `risk`), validates field sizes and values, and records locally; it does not execute Python. To experiment locally, obtain a Pyodide distribution under `vendor/pyodide/` (for example `pyodide.js` and its runtime assets), reference the local files from an opt-in page, and include appropriate licenses. Never load runtime code remotely.
