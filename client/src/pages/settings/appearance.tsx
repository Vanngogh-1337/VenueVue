import { useState, useEffect } from "react";
import { Palette, Sun, Moon, Monitor, Sparkles, Square, Eye } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/hooks/use-toast";
import SettingsLayout from "@/components/layouts/settings-layout";

type ThemeOption = "dark" | "light" | "system";

const STORAGE_KEYS = {
  accentIntensity: "venuevue-accent-intensity",
  glassIntensity: "venuevue-glass-intensity",
  reduceMotion: "venuevue-reduce-motion",
};

export default function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [accentIntensity, setAccentIntensity] = useState(() => {
    const stored = localStorage.getItem(STORAGE_KEYS.accentIntensity);
    return stored ? parseInt(stored, 10) : 70;
  });

  const [glassIntensity, setGlassIntensity] = useState(() => {
    const stored = localStorage.getItem(STORAGE_KEYS.glassIntensity);
    return stored ? parseInt(stored, 10) : 50;
  });

  const [reduceMotion, setReduceMotion] = useState(() => {
    const stored = localStorage.getItem(STORAGE_KEYS.reduceMotion);
    return stored === "true";
  });

  useEffect(() => {
    document.documentElement.style.setProperty("--neon-intensity", `${accentIntensity}%`);
  }, [accentIntensity]);

  useEffect(() => {
    document.documentElement.style.setProperty("--glass-blur", `${glassIntensity / 5}px`);
  }, [glassIntensity]);

  useEffect(() => {
    if (reduceMotion) {
      document.documentElement.classList.add("reduce-motion");
    } else {
      document.documentElement.classList.remove("reduce-motion");
    }
  }, [reduceMotion]);

  const handleThemeChange = (newTheme: ThemeOption) => {
    setTheme(newTheme);
    toast({
      title: "Theme Updated",
      description: `Theme set to ${newTheme === "system" ? "system preference" : newTheme} mode.`,
    });
  };

  const handleAccentChange = (value: number[]) => {
    const newValue = value[0];
    setAccentIntensity(newValue);
    localStorage.setItem(STORAGE_KEYS.accentIntensity, String(newValue));
  };

  const handleAccentCommit = () => {
    toast({
      title: "Accent Intensity Saved",
      description: `Neon intensity set to ${accentIntensity}%.`,
    });
  };

  const handleGlassChange = (value: number[]) => {
    const newValue = value[0];
    setGlassIntensity(newValue);
    localStorage.setItem(STORAGE_KEYS.glassIntensity, String(newValue));
  };

  const handleGlassCommit = () => {
    toast({
      title: "Glass Intensity Saved",
      description: `Glass blur intensity updated.`,
    });
  };

  const handleReduceMotionChange = (checked: boolean) => {
    setReduceMotion(checked);
    localStorage.setItem(STORAGE_KEYS.reduceMotion, String(checked));
    toast({
      title: checked ? "Motion Reduced" : "Motion Enabled",
      description: checked
        ? "Animations and RGB effects have been disabled."
        : "Animations and RGB effects have been enabled.",
    });
  };

  const themeOptions: { value: ThemeOption; label: string; icon: typeof Sun }[] = [
    { value: "dark", label: "Dark", icon: Moon },
    { value: "light", label: "Light", icon: Sun },
    { value: "system", label: "System", icon: Monitor },
  ];

  return (
    <SettingsLayout>
      <div className="space-y-6">
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Palette className="h-5 w-5 text-[var(--neon-cyan)]" />
            Theme
          </h2>

          <div className="grid grid-cols-3 gap-3">
            {themeOptions.map((option) => {
              const Icon = option.icon;
              const isActive = theme === option.value;
              return (
                <button
                  key={option.value}
                  onClick={() => handleThemeChange(option.value)}
                  className={`relative flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 ${
                    isActive
                      ? "border-[var(--neon-cyan)] bg-[var(--neon-cyan)]/10 shadow-[0_0_20px_rgba(0,255,255,0.3)]"
                      : "border-[var(--border-soft)] bg-[var(--surface-2)] hover:border-[var(--neon-cyan)]/50 hover:bg-[var(--surface-3)]"
                  }`}
                >
                  <Icon
                    className={`h-6 w-6 ${
                      isActive ? "text-[var(--neon-cyan)]" : "text-[var(--text-2)]"
                    }`}
                  />
                  <span
                    className={`text-sm font-medium ${
                      isActive ? "text-[var(--neon-cyan)]" : "text-[var(--text-2)]"
                    }`}
                  >
                    {option.label}
                  </span>
                  {isActive && (
                    <div className="absolute inset-0 rounded-xl border-2 border-[var(--neon-cyan)] animate-pulse opacity-50 pointer-events-none" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 p-3 rounded-lg bg-[var(--surface-2)]">
            <p className="text-xs text-[var(--text-3)]">
              {theme === "system"
                ? "Theme will automatically match your device's appearance settings."
                : `Currently using ${theme} mode.`}
            </p>
          </div>
        </div>

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Sparkles className="h-5 w-5 text-[var(--neon-cyan)]" />
            Accent Intensity
          </h2>

          <div className="space-y-4">
            <div className="flex justify-between text-sm text-[var(--text-2)]">
              <span>Subtle</span>
              <span className="font-mono text-[var(--neon-cyan)]">{accentIntensity}%</span>
              <span>Vivid</span>
            </div>

            <Slider
              value={[accentIntensity]}
              onValueChange={handleAccentChange}
              onValueCommit={handleAccentCommit}
              min={20}
              max={100}
              step={5}
              className="w-full"
            />

            <div
              className="h-8 rounded-lg transition-all duration-300"
              style={{
                background: `linear-gradient(90deg, 
                  rgba(0, 255, 255, ${accentIntensity / 200}) 0%, 
                  rgba(0, 255, 255, ${accentIntensity / 100}) 50%, 
                  rgba(0, 255, 255, ${accentIntensity / 200}) 100%)`,
                boxShadow: `0 0 ${accentIntensity / 5}px rgba(0, 255, 255, ${accentIntensity / 100})`,
              }}
            />

            <p className="text-xs text-[var(--text-3)]">
              Controls the intensity of neon glow effects throughout the app.
            </p>
          </div>
        </div>

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Square className="h-5 w-5 text-[var(--neon-cyan)]" />
            Glass Intensity
          </h2>

          <div className="space-y-4">
            <div className="flex justify-between text-sm text-[var(--text-2)]">
              <span>Light</span>
              <span className="font-mono text-[var(--neon-cyan)]">{glassIntensity}%</span>
              <span>Heavy</span>
            </div>

            <Slider
              value={[glassIntensity]}
              onValueChange={handleGlassChange}
              onValueCommit={handleGlassCommit}
              min={10}
              max={100}
              step={5}
              className="w-full"
            />

            <div
              className="p-4 rounded-xl border border-[var(--border-soft)] transition-all duration-300"
              style={{
                background: `rgba(255, 255, 255, ${glassIntensity / 500})`,
                backdropFilter: `blur(${glassIntensity / 5}px)`,
                WebkitBackdropFilter: `blur(${glassIntensity / 5}px)`,
              }}
            >
              <p className="text-sm text-white font-medium">Glass Preview</p>
              <p className="text-xs text-[var(--text-3)] mt-1">
                This is how glass cards will appear with current settings.
              </p>
            </div>

            <p className="text-xs text-[var(--text-3)]">
              Adjusts the blur intensity of glassmorphism effects on cards and overlays.
            </p>
          </div>
        </div>

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Eye className="h-5 w-5 text-[var(--neon-cyan)]" />
            Motion Preferences
          </h2>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-xl bg-[var(--surface-2)]">
              <div className="space-y-1">
                <Label htmlFor="reduce-motion" className="text-sm font-medium text-white">
                  Reduce Motion
                </Label>
                <p className="text-xs text-[var(--text-3)]">
                  Disables RGB animations and reduces visual motion effects.
                </p>
              </div>
              <Switch
                id="reduce-motion"
                checked={reduceMotion}
                onCheckedChange={handleReduceMotionChange}
              />
            </div>

            <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border-soft)]">
              <p className="text-xs text-[var(--text-3)]">
                <strong className="text-[var(--text-2)]">Accessibility Note:</strong> Enabling this
                option helps users who experience discomfort from motion or flashing effects. It
                disables RGB halos, pulse animations, and other dynamic visual effects while
                maintaining full app functionality.
              </p>
            </div>
          </div>
        </div>
      </div>
    </SettingsLayout>
  );
}
