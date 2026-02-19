interface TextClampProps {
  children: React.ReactNode;
  lines?: 1 | 2 | 3;
  className?: string;
  title?: string;
}

export function TextClamp({ children, lines = 1, className = '', title }: TextClampProps) {
  const clampClass = lines === 1
    ? 'truncate'
    : `overflow-hidden display-[-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:${lines}]`;

  const resolvedTitle = title || (typeof children === 'string' ? children : undefined);

  return (
    <span className={`${clampClass} ${className}`} title={resolvedTitle}>
      {children}
    </span>
  );
}
