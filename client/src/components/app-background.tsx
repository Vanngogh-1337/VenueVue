import { useFeatureFlag } from '@/lib/featureFlags';

export function AppBackground() {
  const enableGlassV3 = useFeatureFlag('enableGlassV3');
  
  if (!enableGlassV3) return null;
  
  return (
    <>
      <div className="vv-app-bg" aria-hidden="true" />
      <div className="vv-noise" aria-hidden="true" />
    </>
  );
}

export default AppBackground;
