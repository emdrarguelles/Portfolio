// @ts-nocheck: written as plain JavaScript before the test suite existed (moved 2026-12-23)
// The on-screen keyboard on tablets and phones, and the installable app's manifest.
import { vi } from "vitest";
import { step } from "@/tests/helpers/story";
vi.doMock("react", () => ({
  useEffect: (f) => {
    globalThis.cleanup = f();
  },
}));
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const k = await import("@/lib/touch-keyboard"),
  hook = await import("@/app/(register)/register/_components/useTouchKeyboard"),
  man = await (await import("@/app/manifest")).default();
const { payAreaOpenAfter } = await import("@/lib/pay-area");

await step("text boxes open the keyboard, buttons and ticks don't", () => {
  for (const type of ["text", "search", "tel", "password"]) assert.equal(k.isTextBox({ tagName: "INPUT", type }), true);
  assert.equal(k.isTextBox({ tagName: "TEXTAREA" }), true);
  for (const type of ["checkbox", "radio", "submit", "file"])
    assert.equal(k.isTextBox({ tagName: "INPUT", type }), false);
  assert.equal(k.isTextBox({ tagName: "BUTTON" }), false);
  assert.equal(k.isTextBox(null), false);
});
await step("cover: keyboard over the page is taken off", () => assert.equal(k.keyboardCover(800, 450, 1), 350));
await step("cover: 0 when the browser already shrank the page", () => assert.equal(k.keyboardCover(450, 450, 1), 0));
await step("cover: 0 for the address bar, and while zoomed in", () => {
  assert.equal(k.keyboardCover(800, 744, 1), 0);
  assert.equal(k.keyboardCover(800, 400, 2), 0);
});
await step("not a touch screen on the server", () => assert.equal(k.isTouchScreen(), false));
const on = {},
  css = {};
let touch = true,
  resize;
const doc = {
  activeElement: null,
  documentElement: { style: { setProperty: (a, b) => (css[a] = b), removeProperty: (a) => delete css[a] } },
  addEventListener: (n, f) => (on[n] = f),
  removeEventListener: (n) => delete on[n],
};
globalThis.document = doc;
globalThis.window = {
  innerHeight: 800,
  matchMedia: () => ({ matches: touch }),
  visualViewport: {
    height: 800,
    scale: 1,
    addEventListener: (_, f) => (resize = f),
    removeEventListener: () => (resize = null),
  },
};
const box = (o = {}) => {
  const b = {
    tagName: "INPUT",
    type: "search",
    form: null,
    closest: () => null,
    scrollIntoView() {
      this.seen = true;
    },
    blur() {
      this.blurred = true;
      doc.activeElement = null;
    },
    ...o,
  };
  doc.activeElement = b;
  return b;
};
const tile = { tagName: "BUTTON", closest: () => null };
hook.useTouchKeyboard();
await step("tapping an item closes the keyboard", () => {
  const b = box();
  on.click({ target: tile });
  assert.ok(b.blurred);
});
await step("tapping the box itself, or a label, doesn't", () => {
  const b = box();
  on.click({ target: b });
  on.click({ target: { tagName: "SPAN", closest: () => ({}) } });
  assert.ok(!b.blurred);
});
await step("laptop with a mouse: clicks and Enter change nothing", () => {
  touch = false;
  const b = box();
  on.click({ target: tile });
  on.keydown({ key: "Enter" });
  touch = true;
  assert.ok(!b.blurred);
});
const move = (target, dy) => {
  on.touchstart({ touches: [{ clientX: 5, clientY: 100 }] });
  on.touchmove({ target, touches: [{ clientX: 5, clientY: 100 + dy }] });
};
await step("scrolling closes it; a shaky tap doesn't", () => {
  const b = box();
  move(tile, 4);
  assert.ok(!b.blurred);
  move(tile, 40);
  assert.ok(b.blurred);
});
await step("dragging inside the box keeps it", () => {
  const b = box();
  move(b, 40);
  assert.ok(!b.blurred);
});
await step("Enter closes it in search, cash and notes", () => {
  const b = box();
  on.keydown({ key: "Enter" });
  assert.ok(b.blurred);
});
await step("Enter in a form is left to the form; other keys do nothing", () => {
  const b = box({ form: {} });
  on.keydown({ key: "Enter" });
  assert.ok(!b.blurred);
  const c = box();
  on.keydown({ key: "a" });
  assert.ok(!c.blurred);
});
await step("keyboard over the page: height set, box kept in sight; then cleared", () => {
  const b = box();
  window.visualViewport.height = 450;
  resize();
  assert.equal(css["--keyboard-cover"], "350px");
  assert.ok(b.seen);
  window.visualViewport.height = 800;
  resize();
  assert.equal(css["--keyboard-cover"], "0px");
});
const dlg = (el) => ({
  showModal() {
    this.open = true;
    doc.activeElement = el;
  },
});
await step("dialog on a tablet: opens, cursor taken out of its box", () => {
  const b = box();
  const d = dlg(b);
  k.openDialog(d);
  assert.ok(d.open && b.blurred);
  k.openDialog(null);
});
await step("dialog on a laptop: cursor stays in its box", () => {
  touch = false;
  const b = box();
  const d = dlg(b);
  k.openDialog(d);
  touch = true;
  assert.ok(d.open && !b.blurred);
});
await step("dialog whose first control is a button is left alone", () => {
  let hit = false;
  const d = dlg({
    tagName: "BUTTON",
    blur() {
      hit = true;
    },
  });
  k.openDialog(d);
  assert.ok(d.open && !hit);
});
const { readdirSync, readFileSync } = await import("node:fs");
await step("every page: no cursor placed by itself on touch", () => {
  const root = process.env.POS_ROOT,
    bad = [];
  for (const dir of ["app", "components"])
    for (const f of readdirSync(root + "/" + dir, { recursive: true })) {
      if (!f.endsWith(".tsx")) continue;
      readFileSync(root + "/" + dir + "/" + f, "utf8")
        .split("\n")
        .forEach((l, i) => {
          if (/^\s*(\/\/|\*)/.test(l)) return;
          if (/\.showModal\(/.test(l) || (/\bautoFocus\b/.test(l) && !/isTouchScreen\(\)/.test(l)))
            bad.push(f + ":" + (i + 1));
        });
    }
  assert.deepEqual(bad, []);
});
await step("leaving the Register removes everything", () => {
  cleanup();
  assert.deepEqual(Object.keys(on), []);
  assert.equal(resize, null);
  assert.ok(!("--keyboard-cover" in css));
});
await step("pay area opened by typing still folds after the sale", () =>
  assert.equal(payAreaOpenAfter(true, { lines: 2, view: "order" }, { lines: 0, view: "slip" }), false),
);
await step("manifest: what Chrome and Samsung Internet need", () => {
  assert.equal(man.display, "standalone");
  assert.ok(man.name && man.short_name.length <= 12 && man.start_url.startsWith(man.scope));
  for (const s of ["192x192", "512x512"]) assert.ok(man.icons.some((i) => i.sizes === s && !i.purpose));
  for (const i of man.icons) assert.ok(existsSync(process.env.POS_ROOT + "/public" + i.src), i.src);
});
await step("manifest and icons load while signed out", () => {
  const m = new RegExp("^" + "/((?!login|_next/|.*\\.).*)" + "$");
  assert.ok(!m.test("/manifest.webmanifest"));
  assert.ok(!m.test("/app-icon-192.png"));
  assert.ok(m.test("/register"));
});
