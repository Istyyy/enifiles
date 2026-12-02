"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { type WorkspaceTab } from "@/types/common";
import { CommandPalette, type CommandItem } from "@/components/command-palette";

interface WorkspaceContextValue {
  activeTab: WorkspaceTab;
  setActiveTab: (tab: WorkspaceTab) => void;
  strictLocal: boolean;
  setStrictLocal: (value: boolean) => void;
  toggleStrictLocal: () => void;
  preferredTarget: string | null;
  setPreferredTarget: (target: string | null) => void;
  openCommandPalette: () => void;
}

const WorkspaceContext = React.createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const [activeTab, setActiveTab] = React.useState<WorkspaceTab>("convert");
  const [strictLocal, setStrictLocal] = React.useState<boolean>(false);
  const [preferredTarget, setPreferredTarget] = React.useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = React.useState<boolean>(false);
  const pathname = usePathname();
  const router = useRouter();

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const toggleStrictLocal = React.useCallback(() => {
    setStrictLocal((prev) => !prev);
  }, []);

  const openCommandPalette = React.useCallback(() => {
    setPaletteOpen(true);
  }, []);

  const handleSelectCommand = React.useCallback(
    (item: CommandItem) => {
      setActiveTab(item.tab);
      setPreferredTarget(item.presetTarget ?? null);
      if (pathname !== "/") {
        router.push(`/?tab=${item.tab}`);
      }
    },
    [pathname, router]
  );

  const value = React.useMemo<WorkspaceContextValue>(
    () => ({
      activeTab,
      setActiveTab,
      strictLocal,
      setStrictLocal,
      toggleStrictLocal,
      preferredTarget,
      setPreferredTarget,
      openCommandPalette,
    }),
    [
      activeTab,
      strictLocal,
      toggleStrictLocal,
      preferredTarget,
      openCommandPalette,
    ]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
      {paletteOpen && (
        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onSelectCommand={handleSelectCommand}
        />
      )}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = React.useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace harus dipanggil di dalam WorkspaceProvider");
  }
  return ctx;
}
