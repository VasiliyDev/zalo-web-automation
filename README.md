# Zalo Web Automation

Automate **Zalo Web** (`chat.zalo.me`) from Node.js over the Chrome DevTools Protocol —
list conversations, open a chat, read a thread, and send messages by driving your own
logged-in Zalo Web session in a debug-enabled Chrome.

## How it works

1. Launch a dedicated Chrome with remote debugging and its own profile, and log into
   Zalo once via QR — the session persists in that profile:
   ```bash
   google-chrome --user-data-dir=./chrome-profile \
     --remote-debugging-port=9222 --no-first-run --no-default-browser-check \
     "https://chat.zalo.me" &
   ```
2. `bridge.js` connects over CDP (`puppeteer-core`) and operates the Zalo tab. It runs in
   the background — no need to bring the window to the foreground.

## Commands

```bash
node bridge.js list             # all conversations + last-message preview
node bridge.js open "<name>"    # open a chat (diacritics / case insensitive)
node bridge.js read             # read the open thread ([ME] / [THEM])
node bridge.js send "<text>"    # send to the currently open chat

node coldmsg.js <phone> <text>  # start a chat with a new contact by phone
                                # (Add friend → search → message)
```

The open chat persists between calls (state lives in the browser).

## Implementation notes (Zalo-specific gotchas)

- **Zalo ignores CDP coordinate clicks** → chat switching is done via DOM-dispatched
  pointer events on `.conv-item` (see `open()`).
- **Multi-line send breaks** — Zalo reorders chunks on Shift+Enter, so `send()` posts a
  single line (`\n` → ` — `), typed at ~12 ms/char to avoid the input-reorder race.
- Conversation names wrap to two lines → matching normalizes whitespace and strips
  diacritics; match on an ASCII substring.
- Selectors: list — `.msg-item` (inside `.conv-item`); messages —
  `[class*="message-frame"]` (` me ` in the class = own message); input — `#richInput`.
- `coldmsg.js` reaches Official Accounts (OA); personal accounts reject messages from
  non-friends.

## Requirements

Node.js, a Chrome/Chromium started with `--remote-debugging-port=9222`, and `puppeteer-core`.

## Disclaimer

Automating a web client is against most platforms' Terms of Service and can get an
account rate-limited or banned. Use only on your own account, at your own risk.
