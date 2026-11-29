import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { Focus, Maximize2, Minimize2 } from 'lucide-react';
import './workspace-display.css';

type Mode = 'window' | 'focus' | 'fullscreen';

/** One controller per same-origin workspace, including the courses iframe.
 * Only presentation changes: no routing, storage, reparenting or React remounts.
 */
function createDisplayController(host: Window) {
  const doc = host.document;
  let mode: Mode = 'window';
  let generation = 0;
  let intent: 'window' | 'focus' | 'native' = 'window';
  let returnFocus: HTMLElement | null = null;
  const listeners = new Map<() => void, Element | null>();
  const locals = new Map<() => void, Element | null>();
  const pruneLocals = () => {
    // Removing an iframe does not unmount the React root inside that document.
    for (const [close, frame] of locals) if (frame && !frame.isConnected) locals.delete(close);
  };
  const publish = (next: Mode) => {
    mode = next;
    doc.documentElement.dataset.workspaceDisplay = next;
    for (const [listener, frame] of listeners) {
      if (frame && !frame.isConnected) listeners.delete(listener);
      else listener();
    }
  };
  const exit = (restoreFocus = true) => {
    generation++;
    intent = 'window';
    publish('window');
    if (doc.fullscreenElement === doc.documentElement) void doc.exitFullscreen().catch(() => {});
    if (restoreFocus) returnFocus?.focus({ preventScroll: true });
  };
  const enter = async (native: boolean, trigger: HTMLElement) => {
    const current = ++generation;
    intent = native ? 'native' : 'focus';
    pruneLocals();
    locals.forEach((_frame, close) => close());
    returnFocus = trigger;
    // Immediate, usable fallback for missing API, denied permissions and iPhone.
    publish('focus');
    if (!native || !doc.fullscreenEnabled || !doc.documentElement.requestFullscreen) return;
    try {
      await doc.documentElement.requestFullscreen();
      if (current === generation && intent === 'native') publish('fullscreen');
      // A stale completion must never exit a newer native request.
      else if (intent !== 'native' && doc.fullscreenElement === doc.documentElement) await doc.exitFullscreen();
    } catch {
      // Keep focus mode, unless the user already left while the promise was pending.
    }
  };
  doc.addEventListener('fullscreenchange', () => {
    if (doc.fullscreenElement === doc.documentElement) {
      if (intent === 'native') publish('fullscreen');
      else void doc.exitFullscreen().catch(() => {});
    }
    else if (mode === 'fullscreen') { generation++; intent = 'window'; publish('window'); returnFocus?.focus({ preventScroll: true }); }
  });
  return {
    subscribe: (listener: () => void, frame: Element | null) => { listeners.set(listener, frame); return () => { listeners.delete(listener); }; },
    snapshot: () => mode,
    exit,
    toggle: (native: boolean, trigger: HTMLElement) => mode === 'window' ? void enter(native, trigger) : exit(),
    local: (close: () => void, frame: Element | null) => {
      exit(false);
      pruneLocals();
      locals.set(close, frame);
      return () => { locals.delete(close); };
    },
    escape: (event: KeyboardEvent) => {
      pruneLocals();
      if (event.key === 'Escape' && !event.defaultPrevented && locals.size === 0 && mode !== 'window') {
        event.preventDefault(); exit();
      }
    },
  };
}

type Controller = ReturnType<typeof createDisplayController>;
type DisplayWindow = Window & { netopsWorkspaceDisplay?: Controller };
function controller(): Controller {
  let host = window as DisplayWindow;
  try { if (window.top?.document) host = window.top as DisplayWindow; } catch { /* standalone cross-origin embed */ }
  return host.netopsWorkspaceDisplay ??= createDisplayController(host);
}

/** Install once in each document so Esc works even with focus inside an iframe. */
export function WorkspaceDisplayKeys() {
  useEffect(() => {
    const display = controller();
    window.addEventListener('keydown', display.escape);
    return () => window.removeEventListener('keydown', display.escape);
  }, []);
  return null;
}

/** Local modes yield the global viewport; global entry closes a local mode first. */
export function useLocalWorkspaceDisplay(active: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useLayoutEffect(() => {
    if (active) return controller().local(() => closeRef.current(), window.frameElement);
  }, [active]);
}

export function WorkspaceDisplayControls() {
  const display = controller();
  const subscribe = useCallback((listener: () => void) => display.subscribe(listener, window.frameElement), [display]);
  const mode = useSyncExternalStore(subscribe, display.snapshot);
  return <div className="workspace-display-controls" role="group" aria-label="Режим экрана">
    <button type="button" data-workspace-fullscreen aria-label={mode === 'window' ? 'Полный экран NetOps' : 'Выйти из режима экрана NetOps'}
      aria-pressed={mode !== 'window'} title={mode === 'window' ? 'Полный экран (если недоступен — концентрация)' : 'Выйти (Esc)'}
      onClick={event => display.toggle(true, event.currentTarget)}>
      {mode === 'window' ? <Maximize2 size={16} /> : <Minimize2 size={16} />}
    </button>
    <button type="button" data-workspace-focus aria-label="Режим концентрации NetOps" aria-pressed={mode === 'focus'}
      title="Концентрация: скрыть подвал и расширить рабочую область. Выход — Esc."
      onClick={event => display.toggle(false, event.currentTarget)}><Focus size={16} /></button>
  </div>;
}
