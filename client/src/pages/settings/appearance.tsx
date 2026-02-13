import { useState } from "react";
import { Palette, Sun, Moon, Monitor, Sparkles, Square, Eye, Droplets, Zap, Wind, Save, RotateCcw } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useVVTheme } from "@/theme/VVThemeProvider";
import { COLOR_PRESETS, TINT_HUE_MAP } from "@/theme/themes";
import ColorTunePanel from "@/components/settings/ColorTunePanel";
import SettingsLayout from "@/components/layouts/settings-layout";

type ThemeOption = "dark" | "light" | "system";

const HALO_INTENSITIES = [
  { value: 'low', label: 'Low' },
  { value: 'med', label: 'Med' },
  { value: 'high', label: 'High' },
];

const BUBBLE_SPEEDS = [
  { value: 'slow', label: 'Slow' },
  { value: 'standard', label: 'Standard' },
];

const BLOOM_STYLES = [
  { value: 'none', label: 'None' },
  { value: 'subtle', label: 'Subtle' },
  { value: 'glow', label: 'Glow' },
  { value: 'aurora', label: 'Aurora' },
];

export default function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const { user } = useAuth();
  const { config, setPartial, save, reset } = useVVTheme();
  const [isSaving, setIsSaving] = useState(false);

  const handleThemeChange = (newTheme: ThemeOption) => {
    setTheme(newTheme);
    setPartial({ mode: newTheme });
    toast({
      title: "Theme Updated",
      description: `Theme set to ${newTheme === "system" ? "system preference" : newTheme} mode.`,
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      save();
      const dbPayload = {
        glassTint: Object.entries(TINT_HUE_MAP).find(([, h]) => h === config.glassTintHue)?.[0] || 'teal',
        haloIntensity: config.haloIntensity,
        bubbleSpeed: config.rgbSpeed,
        bloomStyle: config.bloomStyle,
        accentHue: config.accentHue,
      };
      await apiRequest('PUT', '/api/user/profile', { uiTheme: JSON.stringify(dbPayload) });
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user/current'] });
      toast({ title: "Theme Saved", description: "Your preferences have been saved." });
    } catch {
      toast({ title: "Error", description: "Failed to save theme.", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    reset();
    setTheme("dark");
    toast({ title: "Defaults Restored", description: "All appearance settings reset." });
  };

  const themeOptions: { value: ThemeOption; label: string; icon: typeof Sun }[] = [
    { value: "dark", label: "Dark", icon: Moon },
    { value: "light", label: "Light", icon: Sun },
    { value: "system", label: "System", icon: Monitor },
  ];

  return (
    <SettingsLayout>
      <div className="space-y-6 pb-24">
        {/* Theme Mode */}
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
                  <Icon className={`h-6 w-6 ${isActive ? "text-[var(--neon-cyan)]" : "text-[var(--text-2)]"}`} />
                  <span className={`text-sm font-medium ${isActive ? "text-[var(--neon-cyan)]" : "text-[var(--text-2)]"}`}>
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
              {theme === "system" ? "Theme matches your device settings." : `Currently using ${theme} mode.`}
            </p>
          </div>
        </div>

        {/* Accent Color — uses ColorTunePanel */}
        <ColorTunePanel
          title="Accent Color"
          icon={<Palette className="h-5 w-5 text-[var(--neon-cyan)]" />}
          presets={COLOR_PRESETS}
          currentHue={config.accentHue}
          onHueChange={(hue) => setPartial({ accentHue: hue })}
        />

        {/* Glass Tint — uses same ColorTunePanel */}
        <ColorTunePanel
          title="Glass Tint"
          icon={<Droplets className="h-5 w-5 text-[var(--neon-cyan)]" />}
          presets={COLOR_PRESETS}
          currentHue={config.glassTintHue}
          onHueChange={(hue) => {
            const tintName = Object.entries(TINT_HUE_MAP).find(([, h]) => h === hue)?.[0] as any || 'teal';
            setPartial({ glassTintHue: hue, tint: tintName });
          }}
        />

        {/* Halo Intensity */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Sparkles className="h-5 w-5 text-[var(--neon-cyan)]" />
            Halo Intensity
          </h2>
          <div className="grid grid-cols-3 gap-3">
            {HALO_INTENSITIES.map((intensity) => {
              const isActive = config.haloIntensity === intensity.value;
              return (
                <button
                  key={intensity.value}
                  onClick={() => setPartial({ haloIntensity: intensity.value })}
                  className={`px-4 py-3 rounded-xl border-2 text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "border-[var(--neon-cyan)] bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] shadow-[0_0_16px_rgba(0,255,255,0.2)]"
                      : "border-[var(--border-soft)] bg-[var(--surface-2)] text-[var(--text-2)] hover:border-[var(--neon-cyan)]/50"
                  }`}
                >
                  {intensity.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bubble RGB Speed */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Zap className="h-5 w-5 text-[var(--neon-cyan)]" />
            Bubble RGB Speed
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {BUBBLE_SPEEDS.map((speed) => {
              const isActive = config.rgbSpeed === speed.value;
              return (
                <button
                  key={speed.value}
                  onClick={() => setPartial({ rgbSpeed: speed.value })}
                  className={`px-4 py-3 rounded-xl border-2 text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "border-[var(--neon-cyan)] bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] shadow-[0_0_16px_rgba(0,255,255,0.2)]"
                      : "border-[var(--border-soft)] bg-[var(--surface-2)] text-[var(--text-2)] hover:border-[var(--neon-cyan)]/50"
                  }`}
                >
                  {speed.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[var(--text-3)] mt-3">Controls RGB color rotation speed on bubbles and halos.</p>
        </div>

        {/* Bloom Style */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Wind className="h-5 w-5 text-[var(--neon-cyan)]" />
            Bloom Style
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {BLOOM_STYLES.map((bloom) => {
              const isActive = config.bloomStyle === bloom.value;
              return (
                <button
                  key={bloom.value}
                  onClick={() => setPartial({ bloomStyle: bloom.value })}
                  className={`px-4 py-3 rounded-xl border-2 text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "border-[var(--neon-cyan)] bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] shadow-[0_0_16px_rgba(0,255,255,0.2)]"
                      : "border-[var(--border-soft)] bg-[var(--surface-2)] text-[var(--text-2)] hover:border-[var(--neon-cyan)]/50"
                  }`}
                >
                  {bloom.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[var(--text-3)] mt-3">Background bloom/glow effect behind glass surfaces.</p>
        </div>

        {/* Accent Intensity */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Sparkles className="h-5 w-5 text-[var(--neon-cyan)]" />
            Accent Intensity
          </h2>
          <div className="space-y-4">
            <div className="flex justify-between text-sm text-[var(--text-2)]">
              <span>Subtle</span>
              <span className="font-mono text-[var(--neon-cyan)]">{config.accentIntensity}%</span>
              <span>Vivid</span>
            </div>
            <Slider
              value={[config.accentIntensity]}
              onValueChange={(v) => setPartial({ accentIntensity: v[0] })}
              min={20}
              max={100}
              step={5}
              className="w-full"
            />
            <div
              className="h-8 rounded-lg transition-all duration-300"
              style={{
                background: `linear-gradient(90deg, 
                  rgba(0, 255, 255, ${config.accentIntensity / 200}) 0%, 
                  rgba(0, 255, 255, ${config.accentIntensity / 100}) 50%, 
                  rgba(0, 255, 255, ${config.accentIntensity / 200}) 100%)`,
                boxShadow: `0 0 ${config.accentIntensity / 5}px rgba(0, 255, 255, ${config.accentIntensity / 100})`,
              }}
            />
            <p className="text-xs text-[var(--text-3)]">Controls neon glow intensity throughout the app.</p>
          </div>
        </div>

        {/* Glass Intensity */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Square className="h-5 w-5 text-[var(--neon-cyan)]" />
            Glass Intensity
          </h2>
          <div className="space-y-4">
            <div className="flex justify-between text-sm text-[var(--text-2)]">
              <span>Light</span>
              <span className="font-mono text-[var(--neon-cyan)]">{config.glassIntensity}%</span>
              <span>Heavy</span>
            </div>
            <Slider
              value={[config.glassIntensity]}
              onValueChange={(v) => setPartial({ glassIntensity: v[0] })}
              min={10}
              max={100}
              step={5}
              className="w-full"
            />
            <div
              className="p-4 rounded-xl border border-[var(--border-soft)] transition-all duration-300"
              style={{
                background: `rgba(255, 255, 255, ${config.glassIntensity / 500})`,
                backdropFilter: `blur(${config.glassIntensity / 5}px)`,
                WebkitBackdropFilter: `blur(${config.glassIntensity / 5}px)`,
              }}
            >
              <p className="text-sm text-white font-medium">Glass Preview</p>
              <p className="text-xs text-[var(--text-3)] mt-1">Current glass appearance.</p>
            </div>
            <p className="text-xs text-[var(--text-3)]">Adjusts blur intensity on glass surfaces.</p>
          </div>
        </div>

        {/* Motion Preferences */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Eye className="h-5 w-5 text-[var(--neon-cyan)]" />
            Motion Preferences
          </h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-xl bg-[var(--surface-2)]">
              <div className="space-y-1">
                <Label htmlFor="reduce-motion" className="text-sm font-medium text-white">Reduce Motion</Label>
                <p className="text-xs text-[var(--text-3)]">Disables RGB animations and visual motion effects.</p>
              </div>
              <Switch
                id="reduce-motion"
                checked={config.reduceMotion}
                onCheckedChange={(checked) => setPartial({ reduceMotion: checked })}
              />
            </div>
            <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border-soft)]">
              <p className="text-xs text-[var(--text-3)]">
                <strong className="text-[var(--text-2)]">Accessibility Note:</strong> Reduces motion for users sensitive to animations.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Save/Reset Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 md:left-auto md:right-0 md:max-w-2xl md:mx-auto">
        <div className="vv-glass backdrop-blur-xl border-t border-[var(--border-soft)] px-6 py-4 flex justify-between items-center gap-3" data-glass="true">
          <Button
            onClick={handleReset}
            variant="outline"
            className="vv-btn-glass-outline rounded-full px-5 py-2"
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving}
            className="bg-[var(--neon-cyan)] hover:bg-[var(--neon-cyan)]/80 text-black font-semibold px-6 py-2 rounded-full shadow-[0_0_20px_rgba(0,255,255,0.3)] transition-all"
          >
            <Save className="h-4 w-4 mr-2" />
            {isSaving ? 'Saving...' : 'Save Theme'}
          </Button>
        </div>
      </div>
    </SettingsLayout>
  );
}
