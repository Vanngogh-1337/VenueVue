import { Slider } from "@/components/ui/slider";

interface ColorPreset {
  name: string;
  hue: number;
  color: string;
}

interface ColorTunePanelProps {
  title: string;
  icon: React.ReactNode;
  presets: ColorPreset[];
  currentHue: number;
  onHueChange: (hue: number) => void;
}

export default function ColorTunePanel({ title, icon, presets, currentHue, onHueChange }: ColorTunePanelProps) {
  const activePreset = presets.find(p => p.hue === currentHue);
  const currentColor = `hsl(${currentHue}, 92%, 55%)`;

  return (
    <div className="vv-glass p-6 rounded-2xl" data-glass="true">
      <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
        {icon}
        {title}
      </h2>

      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {presets.map((preset) => {
            const isActive = currentHue === preset.hue;
            return (
              <button
                key={preset.name}
                onClick={() => onHueChange(preset.hue)}
                data-testid={`color-preset-${preset.name.toLowerCase()}`}
                className={`flex items-center gap-2 px-3 py-2 rounded-full border-2 transition-all duration-200 ${
                  isActive
                    ? 'border-current shadow-lg scale-105'
                    : 'border-[var(--border-soft)] hover:border-current/50 hover:scale-[1.02]'
                }`}
                style={{
                  color: preset.color,
                  background: isActive ? `${preset.color}15` : undefined,
                  boxShadow: isActive ? `0 0 16px ${preset.color}30` : undefined,
                }}
              >
                <div
                  className="w-6 h-6 rounded-full border-2 flex-shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${preset.color}60, ${preset.color})`,
                    borderColor: preset.color,
                  }}
                />
                <span className="text-xs font-medium" style={{ color: isActive ? preset.color : 'var(--text-2)' }}>
                  {preset.name}
                </span>
              </button>
            );
          })}
        </div>

        <div>
          <div className="flex justify-between text-sm text-[var(--text-2)] mb-2">
            <span>Custom Hue</span>
            <span className="font-mono tabular-nums" style={{ color: currentColor }}>
              {currentHue}°
              {activePreset ? ` (${activePreset.name})` : ' (Custom)'}
            </span>
          </div>
          <Slider
            value={[currentHue]}
            onValueChange={(v) => onHueChange(v[0])}
            min={0}
            max={360}
            step={1}
            className="w-full"
          />
          <div
            className="mt-3 h-6 rounded-lg cursor-pointer"
            style={{
              background: 'linear-gradient(90deg, hsl(0,92%,55%), hsl(60,92%,55%), hsl(120,92%,55%), hsl(180,92%,55%), hsl(240,92%,55%), hsl(300,92%,55%), hsl(360,92%,55%))',
            }}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = e.clientX - rect.left;
              const hue = Math.round((x / rect.width) * 360);
              onHueChange(Math.max(0, Math.min(360, hue)));
            }}
          />
        </div>

        <div className="flex items-center gap-3 p-3 rounded-xl bg-[var(--surface-2)]">
          <div
            className="w-12 h-12 rounded-xl shadow-lg flex-shrink-0"
            style={{
              background: currentColor,
              boxShadow: `0 0 20px hsl(${currentHue}, 92%, 55%, 0.4)`,
            }}
          />
          <div>
            <p className="text-sm font-medium text-white">Preview</p>
            <p className="text-xs text-[var(--text-3)]">
              Live preview — changes apply instantly
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
