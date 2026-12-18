# Chrome Web Store listing

Item ID: `gnmicdmjhhjjpfjmfliegaeondebgick`. Every field the dashboard asks for, tab by tab. Images are in this folder.

## Before you submit

- [x] Vercel production: `EXTENSION_ORIGINS=chrome-extension://gnmicdmjhhjjpfjmfliegaeondebgick,chrome-extension://gndnanbepebpjjifhogmdlabbpddfgml`. Check: a POST to `/api/orpc` with that Origin answers 4xx other than 403, any other extension 403.
- [x] Production has the schema (checked 2026-12-07: a push finds no changes) and /privacy has the full page, styles, tags and author copy.
- [ ] Package tab: upload `apps/extension/.output/repoextension-0.5.0-chrome.zip` (`pnpm -F @repo/extension zip`; the version comes from `package.json`).
- [ ] Store listing tab: paste the description below. The screenshots can wait for a later release: 1 and 2 predate the bar's Full page button, 3 the dialog's newer fields and filled-in name, and all four the neutral greys.
- [ ] Privacy practices tab: paste the answers below. New since 0.5.0: host permissions for X and Pinterest (the post save button's content script), so existing installs ask the user to accept them on update; the single purpose, host permission and Website content answers changed.
- [ ] Account tab: verify the contact email, fill in the trader declaration, and pay the one-time fee if you haven't.

## Store listing

| Field              | Value                                                                                                                      |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Description        | The block below                                                                                                            |
| Category           | Developer Tools                                                                                                            |
| Language           | English                                                                                                                    |
| Store icon         | `store-icon-128.png`                                                                                                       |
| Screenshots        | `screenshot-1-snap.png`, `screenshot-2-annotate.png`, `screenshot-3-describe.png`, `screenshot-4-filed.png`, in that order |
| Small promo tile   | `promo-small-440x280.png`                                                                                                  |
| Marquee promo tile | `promo-marquee-1400x560.png`                                                                                               |
| Global promo video | Leave empty                                                                                                                |
| Official URL       | None, unless uicapsule.com is verified in Search Console under the same Google account                                     |
| Homepage URL       | `https://www.uicapsule.com/install/extension`                                                                              |
| Support URL        | `https://github.com/kyh/uicapsule/issues`                                                                                  |
| Mature content     | Off                                                                                                                        |

Name and summary come from the manifest: "UICapsule" and "Save posts from X, Pinterest and Dribbble, or any part of a page, to UICapsule to build into components."

Description:

```text
See an interaction you want built? UICapsule lets you select it on any web page and save it, with a screenshot and a link back to where you saw it. Signed in, it lands in your own references for the UICapsule agent or yours to build. Signed out, it's filed as a public request on UICapsule's GitHub, and ones we pick up are built into the gallery with your credit.

HOW IT WORKS
• Optionally sign in on uicapsule.com with a code we email you. The extension saves to that account.
• Click the toolbar icon (or press Alt+Shift+R, Option+Shift+R on Mac) to open the inspect bar at the bottom of the page.
• Hover to highlight an element and click to snap to it, or drag a box and move or resize it. Or press V (Alt+Shift+V from anywhere) to take the whole visible area, or F for the full page, top to bottom.
• Switch to Annotate to draw arrows, sketch, or pin notes on top. The screenshot grows to include what you draw.
• Press Save (or Enter) when it's ready.
• Right-click any image or video and choose "Save this image" or "Save this video".
• Press Save: it's already named from what you picked. Rename it, say who made it, or add notes for your agent (and tags, signed in) if you like.

BUILD IT WITH YOUR AGENT
Press Build on your UICapsule profile, or connect Claude Code, Cursor or any MCP client to https://www.uicapsule.com/mcp and ask it to "build my latest UICapsule reference". It reads the screenshot, the page and your notes, and publishes the component to your account, private until you share it.

VIDEO KEEPS THE MOTION
A picked video is attached as its file when it's small enough, as a few seconds' recording when it isn't, and as a link when the page allows neither. To attach video files served from other sites, allow it once in Settings.

ONLY WHAT YOU CAPTURE
• Nothing on a page is read until you start a capture, and only in the tab you start it in.
• Nothing is sent until you press Save.
• A capture includes your screenshot, the page address, the name, notes, tags and maker (the name is prefilled from what you picked or the page title, the maker from the page's author tags; edit or clear either) and, for a snapped element, its CSS selector, its HTML with scripts removed and its styles: computed styles, the hover, focus and press rules that change them, keyframes, CSS variables and fonts. You can turn off HTML and styles, and video, in Settings.
• Signed-in references are private to your account; signed-out requests are public GitHub issues. No analytics.

The extension is open source: https://github.com/kyh/uicapsule

Privacy Policy: https://www.uicapsule.com/privacy
```

## Privacy practices

Single purpose:

```text
UICapsule lets the user save interface designs they see on the web to their UICapsule account (uicapsule.com), so their coding agent can build them: a part of the page they are on (an element, a dragged region, the visible area, the full page, or a picked image or video), or in one click a post from X, Pinterest or Dribbble. Every feature serves that one flow: picking what to save, naming or tagging it, and saving it.
```

activeTab:

```text
Grants temporary access to the current tab only when the user starts a capture from the toolbar button, a keyboard shortcut or the right-click menu. It is needed to inject the capture overlay into that tab and to take the screenshot with tabs.captureVisibleTab (once, or once per screenful as a full page capture scrolls). The extension has no standing access to any site.
```

scripting:

```text
Used with activeTab to inject the extension's own bundled capture overlay (overlay.js) into the tab where the user started a capture, with scripting.executeScript. The overlay draws the selection box and the save dialog. Nothing is injected into any other page, or without a user action.
```

contextMenus:

```text
Adds five right-click items: Capture region, Capture visible area, Capture full page, Save this image and Save this video. Each starts a capture in the current tab.
```

storage:

```text
Saves the user's settings in chrome.storage.local: the service address captures are saved to, and whether to attach video and include element HTML. Nothing is synced.
```

Host permissions (https://www.uicapsule.com/_, the content script's https://x.com/_, https://twitter.com/* and https://_.pinterest.com/_, and the optional <all_urls>):

```text
https://www.uicapsule.com/*: the background service worker checks which UICapsule account the user is signed in to, and saves a capture and its screenshot or video to that account through the UICapsule API. It sends the session cookie uicapsule.com set when the user signed in there; the extension never reads or stores the cookie itself.

https://x.com/*, https://twitter.com/*, https://*.pinterest.com/*: a content script shows a save button over the media of the post the user's pointer is on. It reads the post (its link, text, author, time and media links) and sends it to the user's UICapsule account only when the user clicks the button and picks a tag; nothing else on the page is read or sent.

<all_urls> (optional, off by default): requested only when the user presses Allow under "Videos from other sites" in Settings. Picked videos are often served from another domain than the page; with this access the extension downloads the picked video file (4 MB at most) to attach it. Without it, the extension records a few seconds of the video instead. The user can revoke it in Settings.
```

Remote code: **No, I am not using remote code.**

Data usage, tick only these:

| Data type                           | Tick                                                                                                                                                      |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Personally identifiable information | Yes (the signed-in account's email, shown in the save dialog)                                                                                             |
| Authentication information          | Yes (the uicapsule.com session cookie, sent to uicapsule.com only)                                                                                        |
| Web history                         | Yes (the address of the page a capture is taken from)                                                                                                     |
| Website content                     | Yes (screenshot, element selector, HTML and styles, the page's title and author tags, picked image or video, a saved post's text, author and media links) |
| Everything else                     | No                                                                                                                                                        |

Tick all three certifications.

Privacy policy URL: `https://www.uicapsule.com/privacy`

## Distribution

| Field      | Value          |
| ---------- | -------------- |
| Payments   | Free of charge |
| Visibility | Public         |
| Regions    | All regions    |

## Test instructions (if the dashboard has this tab)

```text
No account or sign-in. Open any web page, click the toolbar icon (or press Alt+Shift+R, Option+Shift+R on Mac) to open the inspect bar at the bottom of the page. Click an element, press Enter, fill in a name and description, and press Send. The request is posted as a public issue at https://github.com/kyh/uicapsule/issues?q=label%3Arequest. Please file test requests with "Chrome review" in the name so we can close them.
```
