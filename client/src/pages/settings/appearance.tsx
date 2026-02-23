import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Palette, Sun, Moon, Monitor, Sparkles, Square, Eye, Droplets, Zap, Wind, Save, RotateCcw, Globe, Check, ChevronDown } from "lucide-react";
import { SUPPORTED_LANGUAGES, saveLanguage, clearLanguageOverride, isAutoMode as getIsAutoMode, getSystemLanguage, changeLanguage, type SupportedLang } from "@/i18n";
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
  { value: 'low', labelKey: 'settings.low' },
  { value: 'med', labelKey: 'settings.med' },
  { value: 'high', labelKey: 'settings.high' },
];

const BUBBLE_SPEEDS = [
  { value: 'slow', labelKey: 'settings.slow' },
  { value: 'standard', labelKey: 'settings.standard' },
];

const BLOOM_STYLES = [
  { value: 'none', labelKey: 'settings.none' },
  { value: 'subtle', labelKey: 'settings.subtle' },
  { value: 'glow', labelKey: 'settings.glow' },
  { value: 'aurora', labelKey: 'settings.aurora' },
];

export default function AppearanceSettings() {
  const { t, i18n } = useTranslation();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const { user } = useAuth();
  const { config, setPartial, save, reset } = useVVTheme();
  const [isSaving, setIsSaving] = useState(false);

  const handleThemeChange = (newTheme: ThemeOption) => {
    setTheme(newTheme);
    setPartial({ mode: newTheme });
    toast({
      title: t('settings.themeUpdated'),
      description: t('settings.themeUpdatedDesc', { mode: newTheme === "system" ? t('settings.systemPreference') : newTheme }),
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      setTheme(config.mode);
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
      toast({ title: t('settings.themeSaved'), description: t('settings.themeSavedDesc') });
    } catch {
      toast({ title: t('settings.saveError'), description: t('settings.saveErrorDesc'), variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    reset();
    setTheme("dark");
    toast({ title: t('settings.defaultsRestored'), description: t('settings.defaultsRestoredDesc') });
  };

  const themeOptions: { value: ThemeOption; label: string; icon: typeof Sun }[] = [
    { value: "dark", label: t('settings.dark'), icon: Moon },
    { value: "light", label: t('settings.light'), icon: Sun },
    { value: "system", label: t('settings.system'), icon: Monitor },
  ];

  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const langDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target as Node)) {
        setLangDropdownOpen(false);
      }
    };
    if (langDropdownOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [langDropdownOpen]);

  const handleLanguageChange = async (langCode: string) => {
    if (langCode === 'auto') {
      clearLanguageOverride();
      const sysLang = getSystemLanguage();
      await changeLanguage(sysLang);
      toast({
        title: t('settings.languageSaved'),
        description: t('settings.languageSavedDesc', { language: t('settings.systemAuto') }),
      });
    } else {
      saveLanguage(langCode);
      await changeLanguage(langCode);
      const langMeta = SUPPORTED_LANGUAGES.find(l => l.code === langCode);
      toast({
        title: t('settings.languageSaved'),
        description: t('settings.languageSavedDesc', { language: langMeta?.nativeName || langCode }),
      });
    }
    setLangDropdownOpen(false);
  };

  const currentLang = i18n.language?.substring(0, 2) || 'en';
  const autoMode = getIsAutoMode();
  const currentLangMeta = SUPPORTED_LANGUAGES.find(l => l.code === currentLang);
  const browserLangLabel = (() => {
    const sysLang = getSystemLanguage();
    return SUPPORTED_LANGUAGES.find(l => l.code === sysLang)?.nativeName || navigator.language;
  })();

  return (
    <SettingsLayout>
      <div className="space-y-6">
        {/* Language Selector — Single Dropdown */}
        <div className="vv-glass p-6 rounded-2xl relative z-20" data-glass="true">
          <h2 className="text-lg font-semibold text-[var(--text-1)] flex items-center gap-2 mb-2">
            <Globe className="h-5 w-5 text-[var(--neon-cyan)]" />
            {t('settings.language')}
          </h2>
          <p className="text-xs text-[var(--text-3)] mb-4">{t('settings.languageDescription')}</p>
          <div className="relative" ref={langDropdownRef}>
            <button
              onClick={() => setLangDropdownOpen(!langDropdownOpen)}
              data-testid="language-select"
              aria-label="Language"
              aria-expanded={langDropdownOpen}
              aria-haspopup="listbox"
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 border-[var(--border-soft)] bg-[var(--surface-2)] text-sm font-medium text-[var(--text-1)] hover:border-[var(--neon-cyan)]/50 transition-all duration-200"
            >
              <span>
                {autoMode
                  ? `${t('settings.systemAuto')} — ${browserLangLabel}`
                  : `${currentLangMeta?.nativeName || currentLang} (${currentLangMeta?.label || ''})`
                }
              </span>
              <ChevronDown className={`h-4 w-4 text-[var(--text-muted)] transition-transform ${langDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {langDropdownOpen && (
              <div
                className="absolute z-50 mt-2 w-full max-h-72 overflow-y-auto rounded-xl border border-[var(--border-soft)] shadow-2xl"
                style={{ backgroundColor: 'var(--app-bg-solid)' }}
                role="listbox"
                aria-label="Language options"
              >
                <button
                  onClick={() => handleLanguageChange('auto')}
                  className={`w-full flex items-center justify-between px-4 py-3 text-sm text-left transition-colors ${
                    autoMode
                      ? 'bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)]'
                      : 'text-[var(--text-2)] hover:bg-[var(--surface-3)]'
                  }`}
                  role="option"
                  aria-selected={autoMode}
                >
                  <div>
                    <span className="font-medium">{t('settings.systemAuto')}</span>
                    <span className="block text-xs opacity-60 mt-0.5">{t('settings.systemAutoDescription', { language: browserLangLabel })}</span>
                  </div>
                  {autoMode && <Check className="h-4 w-4 text-[var(--neon-cyan)] shrink-0" />}
                </button>
                <div className="h-px bg-[var(--border-soft)] mx-2" />
                {SUPPORTED_LANGUAGES.map((lang) => {
                  const isActive = !autoMode && currentLang === lang.code;
                  return (
                    <button
                      key={lang.code}
                      onClick={() => handleLanguageChange(lang.code)}
                      className={`w-full flex items-center justify-between px-4 py-2.5 text-sm text-left transition-colors ${
                        isActive
                          ? 'bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)]'
                          : 'text-[var(--text-2)] hover:bg-[var(--surface-3)]'
                      }`}
                      role="option"
                      aria-selected={isActive}
                    >
                      <span dir={lang.dir}>{lang.nativeName} <span className="text-xs opacity-60">({lang.label})</span></span>
                      {isActive && <Check className="h-4 w-4 text-[var(--neon-cyan)] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Theme Mode */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-[var(--text-1)] flex items-center gap-2 mb-5">
            <Palette className="h-5 w-5 text-[var(--neon-cyan)]" />
            {t('settings.theme')}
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
                      ? "border-[var(--neon-cyan)] bg-[var(--neon-cyan)]/10 shadow-accent"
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
              {theme === "system" ? t('settings.themeMatchesDevice') : t('settings.currentlyUsing', { mode: theme })}
            </p>
          </div>
        </div>

        {/* Accent Color — uses ColorTunePanel */}
        <ColorTunePanel
          title={t('settings.accentColor')}
          icon={<Palette className="h-5 w-5 text-[var(--neon-cyan)]" />}
          presets={COLOR_PRESETS}
          currentHue={config.accentHue}
          onHueChange={(hue) => setPartial({ accentHue: hue })}
        />

        {/* Glass Tint — uses same ColorTunePanel */}
        <ColorTunePanel
          title={t('settings.glassTint')}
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
          <h2 className="text-lg font-semibold text-[var(--text-1)] flex items-center gap-2 mb-5">
            <Sparkles className="h-5 w-5 text-[var(--neon-cyan)]" />
            {t('settings.haloIntensity')}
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
                      ? "border-[var(--neon-cyan)] bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] shadow-accent-sm"
                      : "border-[var(--border-soft)] bg-[var(--surface-2)] text-[var(--text-2)] hover:border-[var(--neon-cyan)]/50"
                  }`}
                >
                  {t(intensity.labelKey)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bubble RGB Speed */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-[var(--text-1)] flex items-center gap-2 mb-5">
            <Zap className="h-5 w-5 text-[var(--neon-cyan)]" />
            {t('settings.bubbleRgbSpeed')}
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
                      ? "border-[var(--neon-cyan)] bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] shadow-accent-sm"
                      : "border-[var(--border-soft)] bg-[var(--surface-2)] text-[var(--text-2)] hover:border-[var(--neon-cyan)]/50"
                  }`}
                >
                  {t(speed.labelKey)}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[var(--text-3)] mt-3">{t('settings.rgbSpeedDesc')}</p>
        </div>

        {/* Bloom Style */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-[var(--text-1)] flex items-center gap-2 mb-5">
            <Wind className="h-5 w-5 text-[var(--neon-cyan)]" />
            {t('settings.bloomStyle')}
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
                      ? "border-[var(--neon-cyan)] bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] shadow-accent-sm"
                      : "border-[var(--border-soft)] bg-[var(--surface-2)] text-[var(--text-2)] hover:border-[var(--neon-cyan)]/50"
                  }`}
                >
                  {t(bloom.labelKey)}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[var(--text-3)] mt-3">{t('settings.bloomStyleDesc')}</p>
        </div>

        {/* Accent Intensity */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-[var(--text-1)] flex items-center gap-2 mb-5">
            <Sparkles className="h-5 w-5 text-[var(--neon-cyan)]" />
            {t('settings.accentIntensity')}
          </h2>
          <div className="space-y-4">
            <div className="flex justify-between text-sm text-[var(--text-2)]">
              <span>{t('settings.subtle')}</span>
              <span className="font-mono text-[var(--neon-cyan)]">{config.accentIntensity}%</span>
              <span>{t('settings.high')}</span>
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
                  hsla(${config.accentHue}, 92%, 55%, ${config.accentIntensity / 200}) 0%, 
                  hsla(${config.accentHue}, 92%, 55%, ${config.accentIntensity / 100}) 50%, 
                  hsla(${config.accentHue}, 92%, 55%, ${config.accentIntensity / 200}) 100%)`,
                boxShadow: `0 0 ${config.accentIntensity / 5}px hsla(${config.accentHue}, 92%, 55%, ${config.accentIntensity / 100})`,
              }}
            />
            <p className="text-xs text-[var(--text-3)]">{t('settings.accentIntensityDesc')}</p>
          </div>
        </div>

        {/* Glass Intensity */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-[var(--text-1)] flex items-center gap-2 mb-5">
            <Square className="h-5 w-5 text-[var(--neon-cyan)]" />
            {t('settings.glassIntensity')}
          </h2>
          <div className="space-y-4">
            <div className="flex justify-between text-sm text-[var(--text-2)]">
              <span>{t('settings.light')}</span>
              <span className="font-mono text-[var(--neon-cyan)]">{config.glassIntensity}%</span>
              <span>{t('settings.high')}</span>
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
              <p className="text-sm text-[var(--text-1)] font-medium">{t('settings.glassPreview')}</p>
              <p className="text-xs text-[var(--text-3)] mt-1">{t('settings.currentGlassAppearance')}</p>
            </div>
            <p className="text-xs text-[var(--text-3)]">{t('settings.glassIntensityDesc')}</p>
          </div>
        </div>

        {/* Motion Preferences */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-[var(--text-1)] flex items-center gap-2 mb-5">
            <Eye className="h-5 w-5 text-[var(--neon-cyan)]" />
            {t('settings.motionPreferences')}
          </h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-xl bg-[var(--surface-2)]">
              <div className="space-y-1">
                <Label htmlFor="reduce-motion" className="text-sm font-medium text-[var(--text-1)]">{t('settings.reduceMotion')}</Label>
                <p className="text-xs text-[var(--text-3)]">{t('settings.reduceMotionDesc')}</p>
              </div>
              <Switch
                id="reduce-motion"
                checked={config.reduceMotion}
                onCheckedChange={(checked) => setPartial({ reduceMotion: checked })}
              />
            </div>
            <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border-soft)]">
              <p className="text-xs text-[var(--text-3)]">
                <strong className="text-[var(--text-2)]">{t('settings.accessibilityNote')}</strong> {t('settings.accessibilityMotionDesc')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Save/Reset Bar — inline at bottom of content */}
      <div className="vv-glass backdrop-blur-xl border border-[var(--border-soft)] rounded-2xl px-6 py-4 flex justify-between items-center gap-3 mb-6" data-glass="true">
        <Button
          onClick={handleReset}
          variant="outline"
          className="vv-btn-glass-outline rounded-full px-5 py-2"
        >
          <RotateCcw className="h-4 w-4 mr-2" />
          {t('settings.reset')}
        </Button>
        <Button
          onClick={handleSave}
          disabled={isSaving}
          className="bg-[var(--neon-cyan)] hover:bg-[var(--neon-cyan)]/80 text-black font-semibold px-6 py-2 rounded-full shadow-accent transition-all"
        >
          <Save className="h-4 w-4 mr-2" />
          {isSaving ? t('settings.saving') : t('settings.saveTheme')}
        </Button>
      </div>
    </SettingsLayout>
  );
}
