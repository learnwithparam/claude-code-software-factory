// The Cmd+K (or Ctrl+K) palette: type to narrow saved views and issues, then jump to one.
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { fetchIssues, fetchViews } from "../api";
import { goTo, useLoad } from "../hooks";
import { issueHref } from "../routes";

type Entry = { id: string; kind: string; text: string; href: string };

async function loadEntries(): Promise<Entry[]> {
  const [views, issues] = await Promise.all([fetchViews(), fetchIssues()]);
  return [
    ...views.map((view) => ({
      id: view.id,
      kind: "View",
      text: view.name,
      href: `#/board?view=${encodeURIComponent(view.id)}`,
    })),
    ...issues.map((issue) => ({
      id: issue.id,
      kind: issue.key,
      text: issue.title,
      href: issueHref(issue.id),
    })),
  ];
}

// A view is found by its name. An issue is found by its key or its title.
function found(entry: Entry, wanted: string): boolean {
  const fields = entry.kind === "View" ? [entry.text] : [entry.kind, entry.text];
  return fields.some((field) => field.toLowerCase().includes(wanted));
}

export function CommandPalette() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      if (dialog.current?.open) dialog.current.close();
      else {
        dialog.current?.showModal();
        setOpen(true);
      }
    };
    const onPageChange = () => dialog.current?.close();
    window.addEventListener("keydown", onKey);
    window.addEventListener("hashchange", onPageChange);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("hashchange", onPageChange);
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="palette"
      aria-label="Command palette"
      onClose={() => setOpen(false)}
    >
      {open && <PaletteSearch onPick={() => dialog.current?.close()} />}
    </dialog>
  );
}

// Mounted only while the palette is open, so each opening loads fresh lists.
function PaletteSearch({ onPick }: { onPick: () => void }) {
  const { state } = useLoad(loadEntries, "palette");
  const [text, setText] = useState("");
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const wanted = text.trim().toLowerCase();
  const entries = state.status === "ready" ? state.data : [];
  const shown = entries.filter((entry) => found(entry, wanted));
  const active = shown[index];
  const activeId = active ? `palette-${active.id}` : undefined;

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  function pick(entry: Entry) {
    onPick();
    goTo(entry.href);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      if (shown.length > 0) setIndex((index + step + shown.length) % shown.length);
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing && active) {
      event.preventDefault();
      pick(active);
    }
  }

  return (
    <>
      <input
        ref={input}
        type="text"
        className="palette-input"
        role="combobox"
        aria-label="Search views and issues"
        aria-expanded="true"
        aria-controls="palette-list"
        aria-activedescendant={activeId}
        placeholder="Search views and issues…"
        autoComplete="off"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setIndex(0);
        }}
        onKeyDown={onKeyDown}
      />
      {state.status === "loading" && <p className="status">Loading…</p>}
      {state.status === "failed" && (
        <p className="status error" role="alert">
          Could not load the list: {state.message}
        </p>
      )}
      {state.status === "ready" && shown.length === 0 && <p className="status">Nothing matches</p>}
      <div id="palette-list" className="palette-list" role="listbox" tabIndex={-1}>
        {shown.map((entry) => (
          <button
            key={entry.id}
            id={`palette-${entry.id}`}
            type="button"
            className="palette-option"
            role="option"
            aria-selected={entry === active}
            tabIndex={-1}
            onClick={() => pick(entry)}
          >
            <span className="issue-key">{entry.kind}</span>
            <span className="palette-text">{entry.text}</span>
          </button>
        ))}
      </div>
    </>
  );
}
