import { useRef, useSyncExternalStore } from "react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { BesideFrame } from "./header.tsx";
import { go } from "./nav.ts";
import { usePluginRoute } from "./plugins.tsx";
import { PaneGutter, useWidth } from "./resize.tsx";

// A plugin's screen docked at the right of every screen, as a browser's dev tools are, such as the console, so it stays
// in sight while the owner chats and moves around. Its nav button, from `app.nav({ dock: true })`, opens and closes it.
// Which one is open is kept in this browser.
const key = "fxbot.dock";
const listeners = new Set<() => void>();
const read = () => localStorage.getItem(key);

export function useDock(): [string | null, (path: string | null) => void] {
  const path = useSyncExternalStore((listener) => (listeners.add(listener), () => void listeners.delete(listener)), read);
  const set = (next: string | null) => {
    if (next) localStorage.setItem(key, next);
    else localStorage.removeItem(key);
    for (const listener of listeners) listener();
  };
  return [path, set];
}

// A third of the window on a computer, between 22rem and 44rem, or as its gutter makes it; the whole screen on a phone.
export function Dock() {
  const [path, setPath] = useDock();
  const mobile = useIsMobile();
  const aside = useRef<HTMLElement>(null);
  const [width, setWidth] = useWidth("dock");
  const route = usePluginRoute(path ?? "");
  if (!path || !route) return null;
  const close = () => setPath(null);
  const body = (
    <BesideFrame.Provider value={{ full: () => (close(), go(path)), close }}>
      <div data-beside className="flex min-h-0 flex-1 flex-col">
        {route.screen}
      </div>
    </BesideFrame.Provider>
  );
  if (mobile)
    return (
      <Sheet open onOpenChange={(open) => !open && close()}>
        {/* w-full!: the sheet's own data-[side=right]:w-3/4 outranks a plain w-full. */}
        <SheetContent side="right" showCloseButton={false} className="w-full! gap-0 p-0 sm:max-w-none">
          <SheetTitle className="sr-only">Docked</SheetTitle>
          <SheetDescription className="sr-only">{path}</SheetDescription>
          {body}
        </SheetContent>
      </Sheet>
    );
  return (
    <aside
      ref={aside}
      aria-label="Docked"
      className="relative flex h-dvh max-w-[calc(100%-20rem)] shrink-0 flex-col border-l bg-background pr-[env(safe-area-inset-right)] print:hidden"
      style={{ width: width ?? "clamp(22rem, 34%, 44rem)" }}
    >
      <PaneGutter pane={aside} label="Resize the docked panel" min={320} home={(row) => Math.min(Math.max(352, row / 3), 704)} width={width} setWidth={setWidth} />
      {body}
    </aside>
  );
}
