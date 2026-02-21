import { Badge } from '@/components/ui/badge';
import type { ProfileFieldSpec } from '@/lib/profile/profileFieldSpec';

interface ChipsEditorProps {
  spec: ProfileFieldSpec;
  value: string | string[] | null;
  onChange: (value: string | string[] | null) => void;
  disabled?: boolean;
}

export default function ChipsEditor({ spec, value, onChange, disabled }: ChipsEditorProps) {
  const isMulti = spec.selectionType === 'multi';
  const currentArray = Array.isArray(value) ? value : [];
  const currentSingle = typeof value === 'string' ? value : null;
  const atMax = isMulti && spec.maxSelections ? currentArray.length >= spec.maxSelections : false;

  const handleToggle = (optionValue: string) => {
    if (disabled) return;

    if (!isMulti) {
      onChange(currentSingle === optionValue ? null : optionValue);
      return;
    }

    if (currentArray.includes(optionValue)) {
      onChange(currentArray.filter(v => v !== optionValue));
    } else if (!atMax) {
      onChange([...currentArray, optionValue]);
    }
  };

  const isSelected = (optionValue: string) => {
    return isMulti ? currentArray.includes(optionValue) : currentSingle === optionValue;
  };

  return (
    <div data-testid={`chips-editor-${spec.key}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-gray-200">{spec.label}</span>
        {isMulti && spec.maxSelections && (
          <span className={`text-xs ${atMax ? 'text-amber-400' : 'text-gray-400'}`}>
            {currentArray.length}/{spec.maxSelections}
          </span>
        )}
        {!isMulti && (
          <span className="text-xs text-gray-500">Pick one</span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {spec.options.map(option => {
          const selected = isSelected(option.value);
          const isDisabledChip = !selected && atMax && isMulti;
          return (
            <button
              key={option.value}
              type="button"
              data-testid={`chip-${spec.key}-${option.value}`}
              disabled={disabled || isDisabledChip}
              onClick={() => handleToggle(option.value)}
              className={`
                inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium
                border transition-colors duration-150 select-none
                ${selected
                  ? 'bg-primary/20 border-primary/50 text-primary shadow-[0_0_8px_rgba(var(--primary-rgb,99,102,241),0.3)]'
                  : 'bg-gray-800/50 border-gray-700/50 text-gray-300 hover:border-gray-500/50'
                }
                ${isDisabledChip ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
                ${!isMulti && selected ? 'ring-2 ring-primary/30' : ''}
              `}
            >
              {option.emoji && <span className="text-xs">{option.emoji}</span>}
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
