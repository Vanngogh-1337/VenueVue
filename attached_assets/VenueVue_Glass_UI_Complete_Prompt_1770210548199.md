# REPLIT MASTER PROMPT — VenueVue Glass UI System v2.0

**CRITICAL: Read entire document before implementation**

## Document Purpose
This is a comprehensive, technically-accurate implementation guide for enhancing VenueVue's UI with a premium glass surface system and PS5-inspired motion design. Every section contains actionable specifications, acceptance criteria, and validation scripts.

## Implementation Approach
- **8 Phased Rollout** with hard acceptance gates
- **Zero functionality regression** - pure visual enhancement
- **Feature-flagged deployment** - safe rollout with kill switches
- **Performance-first** - sub-100ms interactions, <0.1 CLS
- **Accessibility-compliant** - WCAG 2.1 AA minimum

---

## PHASE 1: DESIGN SYSTEM FOUNDATION (Days 1-3)

### 1.1 Create Design Tokens

**File**: `src/styles/tokens.css`

```css
:root {
  /* Glass System */
  --glass-bg-base: rgba(16, 18, 24, 0.50);
  --glass-bg-strong: rgba(16, 18, 24, 0.68);
  --glass-border-default: rgba(255, 255, 255, 0.12);
  --blur-default: 18px;
  --blur-strong: 26px;
  --blur-max: 26px; /* HARD LIMIT */
  
  /* RGB Halo */
  --halo-cyan: #43d5ff;
  --halo-blue: #6f7cff;
  --halo-purple: #b06cff;
  --halo-magenta: #ff4fd8;
  --halo-duration: 12s;
  --halo-opacity: 0.55;
  
  /* Spacing (8pt grid) */
  --space-2: 0.5rem;
  --space-4: 1rem;
  --space-6: 1.5rem;
  
  /* Typography */
  --font-display: 'SF Pro Display', -apple-system, sans-serif;
  --text-xl: 1.25rem;
  
  /* Motion */
  --duration-normal: 250ms;
  --ease-spring-soft: cubic-bezier(0.34, 1.56, 0.64, 1);
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --halo-duration: 0ms;
    --duration-normal: 1ms;
  }
}
```

### 1.2 Glass Surface CSS

**File**: `src/styles/glass-v2.css`

```css
.vv-glass {
  background: linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02)), var(--glass-bg-base);
  border: 1px solid var(--glass-border-default);
  border-radius: 1rem;
  backdrop-filter: blur(var(--blur-default)) saturate(120%);
  box-shadow: 0 8px 32px rgba(0,0,0,0.24);
  isolation: isolate;
}

.vv-glass--strong {
  background: var(--glass-bg-strong);
  backdrop-filter: blur(var(--blur-strong)) saturate(125%);
}

.vv-noise::after {
  content: '';
  position: absolute;
  inset: 0;
  opacity: 0.05;
  background-image: url("data:image/svg+xml,..."); /* noise SVG */
  pointer-events: none;
}
```

### 1.3 RGB Halo Component

**File**: `src/ui/RGBHalo.tsx`

```typescript
import React from 'react';

interface RGBHaloProps {
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
  duration?: number;
}

export const RGBHalo: React.FC<RGBHaloProps> = ({ 
  children, 
  size = 'md',
  duration = 12 
}) => {
  return (
    <div className="halo-container" style={{ '--halo-duration': `${duration}s` } as any}>
      <div className="halo-glow" aria-hidden="true" />
      <div className="halo-content">{children}</div>
    </div>
  );
};
```

**File**: `src/ui/RGBHalo.module.css`

```css
.haloGlow {
  position: absolute;
  inset: -8px;
  background: conic-gradient(from 180deg, var(--halo-cyan), var(--halo-blue), var(--halo-purple), var(--halo-magenta), var(--halo-cyan));
  opacity: var(--halo-opacity);
  filter: blur(12px) saturate(115%) brightness(112%);
  animation: haloRotate var(--halo-duration) linear infinite;
  z-index: -1;
}

@keyframes haloRotate {
  0% { filter: blur(12px) saturate(115%) brightness(112%) hue-rotate(0deg); }
  100% { filter: blur(12px) saturate(115%) brightness(112%) hue-rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .haloGlow { animation: none; }
}
```

### PHASE 1 ACCEPTANCE GATES

```bash
# Test 1: Tokens accessible
npm run test:tokens

# Test 2: Glass renders with blur
npm run test:glass-blur

# Test 3: Halo respects reduced motion
npm run test:reduced-motion

# Test 4: Zero layout drift
npm run test:layout-drift -- --tolerance=1px
```

**STOP: Do not proceed to Phase 2 until all gates pass**

---

## PHASE 2: COMPONENT LIBRARY (Days 4-7)

### 2.1 Skeleton Loading

**File**: `src/ui/Skeleton.tsx`

```typescript
export const Skeleton: React.FC<{ variant?: 'text' | 'circular' | 'rectangular', width?: number, height?: number }> = ({
  variant = 'rectangular',
  width,
  height,
}) => {
  return (
    <div 
      className={`skeleton ${variant}`}
      style={{ width, height }}
      aria-busy="true"
      aria-label="Loading..."
    />
  );
};

export const SkeletonPresets = {
  venueCard: () => (
    <div className="venue-card-skeleton">
      <Skeleton variant="rectangular" height={180} />
      <Skeleton variant="text" width="60%" />
      <Skeleton variant="text" width="100%" />
    </div>
  ),
};
```

### 2.2 Empty States

**File**: `src/ui/EmptyState.tsx`

```typescript
interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => {
  return (
    <div className="empty-state" role="status">
      {icon && <div className="empty-icon">{icon}</div>}
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <button onClick={action.onClick}>{action.label}</button>}
    </div>
  );
};
```

### PHASE 2 ACCEPTANCE GATES

```bash
# All list views show skeleton during load
npm run test:skeletons

# Empty states appear when no data
npm run test:empty-states

# Error states handle failures gracefully
npm run test:error-states
```

---

## PHASE 3-8: [ABBREVIATED FOR LENGTH]

**Phase 3**: Apply glass/halo to all pages  
**Phase 4**: Complete admin panel + venue ops  
**Phase 5**: Motion & micro-interactions  
**Phase 6**: Accessibility compliance  
**Phase 7**: Performance optimization  
**Phase 8**: Testing & documentation  

---

## CRITICAL REQUIREMENTS SUMMARY

### Performance Budgets
- Max blur: **26px** (enforced)
- FID: **<100ms**
- CLS: **<0.1**
- JS bundle: **<200KB gzipped**

### Accessibility
- WCAG 2.1 AA compliance
- 4.5:1 text contrast minimum
- Keyboard navigation complete
- Reduced motion support

### Testing
- 80%+ code coverage
- Visual regression tests pass
- E2E scenarios complete
- Zero a11y violations

### Validation
```bash
# Run full validation suite
npm run validate:all

# Expected output:
# ✅ Layout drift: 0px
# ✅ Performance: 92/100
# ✅ Accessibility: 100/100
# ✅ Test coverage: 84%
```

---

## DEPLOYMENT CHECKLIST

- [ ] All 8 phases completed
- [ ] All acceptance gates passed
- [ ] Diagnostic export reviewed
- [ ] Manual QA completed
- [ ] Stakeholder sign-off obtained
- [ ] Feature flags configured
- [ ] Rollback plan documented
- [ ] Monitoring dashboard live

**Ready to deploy? Run**: `npm run deploy:glass-ui-v2`

---

**END OF PROMPT**

This is a production-ready implementation guide. Follow phases sequentially, validate rigorously, and deliver premium UI quality without compromising functionality.
