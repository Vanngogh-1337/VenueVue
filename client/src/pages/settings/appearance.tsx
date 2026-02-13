import { useState, useEffect } from "react";
import { Palette, Sun, Moon, Monitor, Sparkles, Square, Eye, Droplets, Zap, Wind, Save, RotateCcw } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import SettingsLayout from "@/components/layouts/settings-layout";

type ThemeOption = "dark" | "light" | "system";

const STORAGE_KEYS = {
  accentIntensity: "venuevue-accent-intensity",
  glassIntensity: "venuevue-glass-intensity",
  reduceMotion: "venuevue-reduce-motion",
};

const GLASS_TINTS = [
  { value: 'teal', label: 'Teal', color: '#14b8a6' },
  { value: 'purple', label: 'Purple', color: '#a855f7' },
  { value: 'rose', label: 'Rose', color: '#f43f5e' },
  { value: 'amber', label: 'Amber', color: '#f59e0b' },
];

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

const DEFAULT_UI_THEME = {
  glassTint: 'teal',
  haloIntensity: 'med',
  bubbleSpeed: 'standard',
  bloomStyle: 'subtle',
  accentGradient: 'default',
  accentHue: 187,
};

const DEFAULT_ACCENT_INTENSITY = 70;
const DEFAULT_GLASS_INTENSITY = 50;

export default function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const { user } = useAuth();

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

  const [uiTheme, setUiTheme] = useState<{
    glassTint: string;
    haloIntensity: string;
    bubbleSpeed: string;
    bloomStyle: string;
    accentGradient: string;
    accentHue: number;
  }>({
    glassTint: 'teal',
    haloIntensity: 'med',
    bubbleSpeed: 'standard',
    bloomStyle: 'subtle',
    accentGradient: 'default',
    accentHue: 187,
  });

  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user && (user as any).uiTheme) {
      try {
        const parsed = JSON.parse((user as any).uiTheme);
        setUiTheme(prev => ({ ...prev, ...parsed }));
      } catch {}
    }
  }, [user]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme-tint', uiTheme.glassTint);
    document.documentElement.setAttribute('data-halo', uiTheme.haloIntensity);
    document.documentElement.setAttribute('data-bubble-speed', uiTheme.bubbleSpeed);
    document.documentElement.setAttribute('data-bloom', uiTheme.bloomStyle);
  }, [uiTheme]);

  useEffect(() => {
    document.documentElement.style.setProperty("--neon-intensity", `${accentIntensity}%`);
    document.documentElement.style.setProperty("--vv-trim-opacity", `${accentIntensity / 100}`);
  }, [accentIntensity]);

  useEffect(() => {
    document.documentElement.style.setProperty("--vv-glass-blur", `${glassIntensity / 5}px`);
    document.documentElement.style.setProperty("--glass-blur", `${glassIntensity / 5}px`);
  }, [glassIntensity]);

  useEffect(() => {
    if (reduceMotion) {
      document.documentElement.classList.add("reduce-motion");
    } else {
      document.documentElement.classList.remove("reduce-motion");
    }
  }, [reduceMotion]);

  useEffect(() => {
    document.documentElement.style.setProperty('--vv-accent-h', String(uiTheme.accentHue));
    document.documentElement.style.setProperty('--vv-accent', `hsl(${uiTheme.accentHue}, 92%, 55%)`);
  }, [uiTheme.accentHue]);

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

  const handleResetDefaults = async () => {
    const defaults = { ...DEFAULT_UI_THEME };
    setUiTheme(defaults);
    setAccentIntensity(DEFAULT_ACCENT_INTENSITY);
    setGlassIntensity(DEFAULT_GLASS_INTENSITY);
    setReduceMotion(false);
    localStorage.setItem(STORAGE_KEYS.accentIntensity, String(DEFAULT_ACCENT_INTENSITY));
    localStorage.setItem(STORAGE_KEYS.glassIntensity, String(DEFAULT_GLASS_INTENSITY));
    localStorage.setItem(STORAGE_KEYS.reduceMotion, 'false');
    document.documentElement.style.setProperty("--neon-intensity", `${DEFAULT_ACCENT_INTENSITY}%`);
    document.documentElement.style.setProperty("--vv-trim-opacity", `${DEFAULT_ACCENT_INTENSITY / 100}`);
    document.documentElement.style.setProperty("--vv-glass-blur", `${DEFAULT_GLASS_INTENSITY / 5}px`);
    document.documentElement.style.setProperty("--glass-blur", `${DEFAULT_GLASS_INTENSITY / 5}px`);
    document.documentElement.style.setProperty('--vv-accent-h', String(DEFAULT_UI_THEME.accentHue));
    document.documentElement.style.setProperty('--vv-accent', `hsl(${DEFAULT_UI_THEME.accentHue}, 92%, 55%)`);
    document.documentElement.classList.remove("reduce-motion");
    try {
      await apiRequest('PUT', '/api/user/profile', { uiTheme: JSON.stringify(defaults) });
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user/current'] });
    } catch {}
    toast({
      title: "Defaults Restored",
      description: "All appearance settings have been reset to defaults.",
    });
  };

  const handleSaveUiTheme = async () => {
    setIsSaving(true);
    try {
      await apiRequest('PUT', '/api/user/profile', { uiTheme: JSON.stringify(uiTheme) });
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user/current'] });
      toast({
        title: "Theme Saved",
        description: "Your customization preferences have been saved.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save theme preferences.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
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
            <Droplets className="h-5 w-5 text-[var(--neon-cyan)]" />
            Glass Tint
          </h2>

          <div className="grid grid-cols-4 gap-3">
            {GLASS_TINTS.map((tint) => {
              const isActive = uiTheme.glassTint === tint.value;
              return (
                <button
                  key={tint.value}
                  onClick={() => setUiTheme(prev => ({ ...prev, glassTint: tint.value }))}
                  className={`relative flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all duration-200 ${
                    isActive
                      ? "border-current shadow-lg"
                      : "border-[var(--border-soft)] bg-[var(--surface-2)] hover:border-current/50"
                  }`}
                  style={{
                    color: tint.color,
                    background: isActive ? `${tint.color}15` : undefined,
                    boxShadow: isActive ? `0 0 20px ${tint.color}30` : undefined,
                  }}
                >
                  <div
                    className="w-8 h-8 rounded-full border-2"
                    style={{
                      background: `linear-gradient(135deg, ${tint.color}40, ${tint.color})`,
                      borderColor: tint.color,
                    }}
                  />
                  <span className="text-xs font-medium" style={{ color: isActive ? tint.color : 'var(--text-2)' }}>
                    {tint.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Sparkles className="h-5 w-5 text-[var(--neon-cyan)]" />
            Halo Intensity
          </h2>

          <div className="grid grid-cols-3 gap-3">
            {HALO_INTENSITIES.map((intensity) => {
              const isActive = uiTheme.haloIntensity === intensity.value;
              return (
                <button
                  key={intensity.value}
                  onClick={() => setUiTheme(prev => ({ ...prev, haloIntensity: intensity.value }))}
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

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Zap className="h-5 w-5 text-[var(--neon-cyan)]" />
            Bubble RGB Speed
          </h2>

          <div className="grid grid-cols-2 gap-3">
            {BUBBLE_SPEEDS.map((speed) => {
              const isActive = uiTheme.bubbleSpeed === speed.value;
              return (
                <button
                  key={speed.value}
                  onClick={() => setUiTheme(prev => ({ ...prev, bubbleSpeed: speed.value }))}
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

          <p className="text-xs text-[var(--text-3)] mt-3">
            Controls the speed of the RGB color rotation effect on bubbles and halos.
          </p>
        </div>

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Wind className="h-5 w-5 text-[var(--neon-cyan)]" />
            Bloom Style
          </h2>

          <div className="grid grid-cols-2 gap-3">
            {BLOOM_STYLES.map((bloom) => {
              const isActive = uiTheme.bloomStyle === bloom.value;
              return (
                <button
                  key={bloom.value}
                  onClick={() => setUiTheme(prev => ({ ...prev, bloomStyle: bloom.value }))}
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

          <p className="text-xs text-[var(--text-3)] mt-3">
            Sets the background bloom/glow effect style behind glass surfaces.
          </p>
        </div>

        <div className="flex justify-between">
          <Button
            onClick={handleResetDefaults}
            variant="outline"
            className="vv-btn-glass-outline rounded-full px-5 py-2"
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset Defaults
          </Button>
          <Button
            onClick={handleSaveUiTheme}
            disabled={isSaving}
            className="bg-[var(--neon-cyan)] hover:bg-[var(--neon-cyan)]/80 text-black font-semibold px-6 py-2 rounded-full shadow-[0_0_20px_rgba(0,255,255,0.3)] transition-all"
          >
            <Save className="h-4 w-4 mr-2" />
            {isSaving ? 'Saving...' : 'Save Theme'}
          </Button>
        </div>

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Palette className="h-5 w-5 text-[var(--neon-cyan)]" />
            Accent Color
          </h2>

          <div className="space-y-4">
            <div className="flex gap-3">
              {[
                { label: 'Cyan', hue: 187, color: 'hsl(187, 92%, 55%)' },
                { label: 'Purple', hue: 270, color: 'hsl(270, 92%, 55%)' },
                { label: 'Rose', hue: 340, color: 'hsl(340, 92%, 55%)' },
              ].map((preset) => (
                <button
                  key={preset.label}
                  onClick={() => setUiTheme(prev => ({ ...prev, accentHue: preset.hue }))}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full border-2 transition-all ${
                    uiTheme.accentHue === preset.hue
                      ? 'border-current shadow-lg'
                      : 'border-[var(--border-soft)] hover:border-current/50'
                  }`}
                  style={{ color: preset.color }}
                >
                  <div className="w-4 h-4 rounded-full" style={{ background: preset.color }} />
                  <span className="text-xs font-medium">{preset.label}</span>
                </button>
              ))}
            </div>

            <div>
              <div className="flex justify-between text-sm text-[var(--text-2)] mb-2">
                <span>Custom Hue</span>
                <span className="font-mono" style={{ color: `hsl(${uiTheme.accentHue}, 92%, 55%)` }}>{uiTheme.accentHue}°</span>
              </div>
              <Slider
                value={[uiTheme.accentHue]}
                onValueChange={(v) => setUiTheme(prev => ({ ...prev, accentHue: v[0] }))}
                min={0}
                max={360}
                step={1}
                className="w-full"
              />
              <div
                className="mt-3 h-8 rounded-lg"
                style={{
                  background: `linear-gradient(90deg, hsl(0,92%,55%), hsl(60,92%,55%), hsl(120,92%,55%), hsl(180,92%,55%), hsl(240,92%,55%), hsl(300,92%,55%), hsl(360,92%,55%))`,
                }}
              />
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-[var(--surface-2)]">
              <div
                className="w-12 h-12 rounded-xl shadow-lg"
                style={{
                  background: `hsl(${uiTheme.accentHue}, 92%, 55%)`,
                  boxShadow: `0 0 20px hsl(${uiTheme.accentHue}, 92%, 55%, 0.4)`,
                }}
              />
              <div>
                <p className="text-sm font-medium text-white">Preview</p>
                <p className="text-xs text-[var(--text-3)]">This color will be used for accents and highlights</p>
              </div>
            </div>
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
