/** The post save button, "Save to" and its status card, on the inspector's tokens. */
export const POSTS_CSS = `
:host { all: initial; }
.uic-inspector button { all: unset; box-sizing: border-box; cursor: pointer; }
.uic-inspector *, .uic-inspector *::before, .uic-inspector *::after { box-sizing: border-box; }

.uic-inspector .post-btn { position: fixed; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 999px; background: rgb(255 255 255 / 0.92); color: #171717; box-shadow: 0 0 0 0.5px rgb(0 0 0 / 0.12), 0 2px 8px rgb(0 0 0 / 0.18); backdrop-filter: blur(8px); pointer-events: auto; animation: uic-post-btn-in 160ms var(--uic-ease) both; transition: scale 150ms var(--uic-ease), background 150ms; }
.uic-inspector .post-btn:hover { background: #fff; }
.uic-inspector .post-btn:active { scale: 0.92; }
.uic-inspector .post-btn:focus-visible { outline: 2px solid var(--uic-focus); outline-offset: 2px; }
.uic-inspector .post-btn svg { width: 20px; height: 20px; }
.uic-inspector .post-btn[data-saved] { background: #171717; color: #fff; }
@keyframes uic-post-btn-in { from { opacity: 0; scale: 0.8; } }
@media (prefers-reduced-motion: reduce) { .uic-inspector .post-btn, .uic-inspector .panel { animation: none; } }

.uic-inspector .panel { position: fixed; inset: 16px 16px auto auto; margin: 0; padding: 0; border: 0; display: flex; flex-direction: column; width: 280px; max-height: min(420px, calc(100vh - 32px)); overflow: hidden; border-radius: 14px; background: var(--uic-bg); color: var(--uic-fg); box-shadow: var(--uic-shadow), 0 0 0 0.5px var(--uic-border); pointer-events: auto; font-size: 13px; line-height: 18px; animation: uic-panel-in 220ms var(--uic-ease) both; transform-origin: top right; }
@keyframes uic-panel-in { from { opacity: 0; scale: 0.96; translate: 0 -4px; } }
.uic-inspector .panel-label { padding: 10px 12px 0; color: var(--uic-fg-2); font-size: 12px; }
.uic-inspector .panel-search { display: flex; align-items: center; gap: 8px; margin: 6px 8px 4px; padding: 0 8px; height: 32px; border-radius: 8px; background: var(--uic-bg-2); color: var(--uic-fg-2); }
.uic-inspector .panel-search svg { flex: none; width: 14px; height: 14px; }
.uic-inspector .panel-search input { all: unset; flex: 1; min-width: 0; color: var(--uic-fg); font: inherit; }
.uic-inspector .panel-search input::placeholder { color: var(--uic-fg-2); }
.uic-inspector .panel-list { flex: 1; min-height: 0; overflow-y: auto; padding: 4px; overscroll-behavior: contain; }
.uic-inspector .panel-row { display: flex; align-items: center; gap: 10px; width: 100%; height: 34px; padding: 0 8px; border-radius: 8px; }
.uic-inspector .panel-row[data-active] { background: var(--uic-bg-2); }
.uic-inspector .panel-row .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.uic-inspector .panel-row .count { color: var(--uic-fg-2); font-variant-numeric: tabular-nums; font-size: 12px; }
.uic-inspector .thumb { display: grid; place-items: center; flex: none; width: 22px; height: 22px; overflow: hidden; border-radius: 5px; background: var(--uic-bg-2); color: var(--uic-fg-2); }
.uic-inspector .thumb img { width: 100%; height: 100%; object-fit: cover; }
.uic-inspector .thumb svg { width: 13px; height: 13px; }
.uic-inspector .panel-empty { padding: 10px 12px; color: var(--uic-fg-2); }
.uic-inspector .panel-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; border-top: 1px solid var(--uic-border); color: var(--uic-fg-2); font-size: 12px; }
.uic-inspector .panel-foot span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.uic-inspector .panel-foot a { flex: none; color: var(--uic-fg); text-decoration: none; font-weight: 500; }
.uic-inspector .panel-foot a:hover { text-decoration: underline; }
.uic-inspector .panel-signin { display: flex; flex-direction: column; gap: 10px; padding: 8px 12px 12px; }
.uic-inspector .panel-signin p { margin: 0; color: var(--uic-fg-2); }
.uic-inspector .panel-signin a { display: inline-flex; align-items: center; justify-content: center; height: 32px; border-radius: 999px; background: var(--uic-accent); color: var(--uic-accent-fg); font-weight: 500; text-decoration: none; }

.uic-inspector .status { display: flex; flex-direction: row; align-items: center; gap: 10px; padding: 10px 10px 10px 12px; }
.uic-inspector .status-icon { display: grid; place-items: center; flex: none; width: 22px; height: 22px; border-radius: 999px; background: var(--uic-accent); color: var(--uic-accent-fg); }
.uic-inspector .status-icon svg { width: 13px; height: 13px; }
.uic-inspector .status[data-tone="error"] .status-icon { background: var(--uic-danger); color: #fff; font-weight: 600; }
.uic-inspector .status[data-tone="busy"] .status-icon { background: none; border: 2px solid var(--uic-bg-2); border-top-color: var(--uic-fg); animation: uic-spin 700ms linear infinite; }
@keyframes uic-spin { to { rotate: 1turn; } }
.uic-inspector .status-body { display: flex; flex-direction: column; flex: 1; min-width: 0; }
.uic-inspector .status-title { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.uic-inspector .status-text { color: var(--uic-fg-2); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.uic-inspector .status-action { flex: none; height: 28px; padding: 0 12px; border-radius: 999px; background: var(--uic-bg-2); color: var(--uic-fg); font-weight: 500; font-size: 12px; line-height: 28px; text-decoration: none; }
.uic-inspector .status-action:hover { background: color-mix(in oklab, var(--uic-bg-2), var(--uic-fg) 8%); }
`;
