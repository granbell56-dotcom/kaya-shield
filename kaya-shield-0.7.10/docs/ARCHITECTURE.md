# Architecture — v0.7.10

Firefox MV3, background `scripts` (no service worker), browser.* APIs. Static and dynamic DNR rules filter requests; webRequest is observational. Content scripts start at document_start, all_frames. Firefox 128+ supports `world: "MAIN"`; the isolated bootstrap transfers a one-shot MessageChannel capability to the MAIN-world guard. Config updates are port-only; page CustomEvents are not used. The channel token is random per document and one handshake is accepted.

Independent isolated observers are loaded as separate manifest entries and catch their own setup failures. They report minimal structured events to the background, which checks sender identity, message schema, bounded JSON size, and bridge event fields before logging. MAIN world guards network, popup, storage-write and string-code surfaces; they do not erase stored data. Dynamic DOM checks are batched. The floating panel uses a closed Shadow DOM and no `window.KAYA` API is exported.

The extension cannot make page-visible Window messaging cryptographically secret: the handshake is sent through a window message to bridge Firefox execution worlds. Treat the token/port as an early, one-shot capability, not a defense against a hostile script that runs before extension bootstrap or compromises the isolated world. Navigation interception, arbitrary code execution, cross-origin frame inspection, and DevTools detection are inherently limited.


Allowlist policy (0.7.10): site allowlisting preserves first-party functionality/cosmetics only. It never exempts blocklisted request destinations. DNR has no dynamic allow rule; bundled and configured block decisions take precedence. MAIN-world guards start with built-in blocking defaults and apply the same policy in top-level and blank/about:blank frames.
