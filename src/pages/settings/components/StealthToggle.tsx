import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Switch, Label, Header } from "@/components";

const STORAGE_KEY = "pluely-stealth-mode";

export const isStealthModeEnabled = (): boolean => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === null ? true : stored === "true";
  } catch {
    return true;
  }
};

/**
 * Keeps the overlay out of screen shares, screen recordings and screenshots.
 */
export const StealthToggle = ({ className }: { className?: string }) => {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    setEnabled(isStealthModeEnabled());
  }, []);

  const handleSwitchChange = async (checked: boolean) => {
    setEnabled(checked);

    try {
      localStorage.setItem(STORAGE_KEY, String(checked));
    } catch {
      // Storage is optional, ignore failures.
    }

    try {
      await invoke("set_stealth_mode", { enabled: checked });
    } catch (error) {
      console.error("Failed to toggle stealth mode:", error);
    }
  };

  return (
    <div id="stealth-mode" className={`space-y-2 ${className}`}>
      <Header
        title="Stealth Mode"
        description="Hide Pluely from screen shares, recordings and screenshots"
        isMainTitle
      />
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div>
            <Label className="text-sm font-medium">
              {enabled ? "Disable Stealth Mode" : "Enable Stealth Mode"}
            </Label>
            <p className="text-xs text-muted-foreground mt-1">
              {enabled
                ? "Pluely is invisible to everyone else in the call"
                : "Pluely becomes visible in screen shares"}
            </p>
          </div>
        </div>
        <Switch
          checked={enabled}
          onCheckedChange={handleSwitchChange}
          title={`Toggle to ${enabled ? "Disabled" : "Enabled"} stealth mode`}
          aria-label={`Toggle to ${enabled ? "Disabled" : "Enabled"} stealth mode`}
        />
      </div>
    </div>
  );
};
