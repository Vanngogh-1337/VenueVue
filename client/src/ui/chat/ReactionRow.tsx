interface ReactionChip {
  emoji: string;
  count: number;
  iReacted: boolean;
}

interface ReactionRowProps {
  reactions: ReactionChip[];
  onToggle: (emoji: string) => void;
  align: 'left' | 'right';
  messageId: number;
}

export function ReactionRow({ reactions, onToggle, align, messageId }: ReactionRowProps) {
  if (reactions.length === 0) return null;

  return (
    <div
      data-testid={`msg-react-row-${messageId}`}
      className={`flex flex-wrap gap-1 mt-0.5 ${align === 'right' ? 'justify-end' : 'justify-start'}`}
    >
      {reactions.map(({ emoji, count, iReacted }) => (
        <button
          key={emoji}
          data-testid={`react-btn-${emoji}-${messageId}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggle(emoji);
          }}
          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs transition-all"
          style={{
            background: iReacted
              ? 'rgba(45, 226, 230, 0.15)'
              : 'rgba(255, 255, 255, 0.06)',
            border: iReacted
              ? '1px solid rgba(45, 226, 230, 0.4)'
              : '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: iReacted ? '0 0 6px rgba(45, 226, 230, 0.15)' : 'none',
          }}
        >
          <span className="text-[11px]">{emoji}</span>
          <span
            className="text-[10px] font-medium"
            style={{ color: iReacted ? 'rgba(45, 226, 230, 0.9)' : 'rgba(255, 255, 255, 0.5)' }}
          >
            {count}
          </span>
        </button>
      ))}
    </div>
  );
}
