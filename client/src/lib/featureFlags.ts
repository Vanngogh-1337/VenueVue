export const featureFlags = {
  enableGlassV2: true,
};

export function getDebugParams(): {
  freezeAnimations: boolean;
  uiAudit: boolean;
} {
  if (typeof window === 'undefined') {
    return { freezeAnimations: false, uiAudit: false };
  }
  
  const params = new URLSearchParams(window.location.search);
  return {
    freezeAnimations: params.get('freezeAnimations') === '1',
    uiAudit: params.get('uiAudit') === '1',
  };
}

export function applyDebugModes() {
  const { freezeAnimations } = getDebugParams();
  
  if (freezeAnimations) {
    document.documentElement.classList.add('freeze-animations');
  } else {
    document.documentElement.classList.remove('freeze-animations');
  }
}
