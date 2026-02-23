import { useState, useEffect } from 'react';

export const featureFlags = {
  enableGlassV2: true,
  enableGlassV3: true,
  enableGlassTabletUI: true,
  enableGlassTabletV3: true,
  enableBeaconingV1: true,
  enableVueFixPack: true,
  enablePresenceBackendV1: true,
  enableMatchEngineV1: true,
  enableAIRankingV1: true,
  enableMediaStackV1: true,
  enableProfileV2: true,
  enableAdminHardeningV1: true,
  enableMediaFixV2: true,
  enablePaymentsWeb: false,
  enablePaymentsMobile: false,
  enableYouthSafetyV1: true,
  enableBeaconCardV2: true,
  enableProfileCustomizationV1: true,
  enableGiftsV1: true,
  enableBoostCTA: true,
  enablePricingSkusV1: true,
  enableMediaV2: true,
  enableFiltersV2: true,
  enableAdminGodModeV2: true,
  enableAdminAnalyticsV1: true,
  enableAdminFinanceV1: true,
  storeV3: true,
  storeVenueIncentivesV1: true,
  storiesV3: true,
  enableVenueBoostV1: true,
  enableVenueRolesV1: true,
  enableVibeMeterV1: true,
  enableStoreVenuesTabV1: true,
  badgeCaseV1: true,
  venueBadgesV1: true,
  enableVenueBadgesV1: true,
  datingBeaconCardV2: true,
  professionalBadgesV1: true,
  badgeVerificationV0: false,
  beaconCardExpandedV2: true,
  adminControlTowerV1: true,
  ageRestrictedOUV1: true,
  enablePlaceShadowVenues: true,
  chatReactionsV1: true,
  graphicsQualityV1: true,
  uiFixPackV3: true,
  notificationTickerV1: true,
  boostHudV1: true,
  appearanceV2: true,
  storyTimerV2: true,
  followFixV1: true,
  boostDropdownV1: true,
  i18nV1: true,
  storiesV2: true,
  mapVenueSelectV1: true,
  presenceGroupingV2: true,
  mobileWebHardeningV1: true,
  storyComposerV2: true,
  storyViewerV2: true,
  peopleHereModalPerfV1: true,
  uiStabilityV1: true,
  profileChipsEditorV1: true,
  selectionIntegrityV1: true,
  chipsV2: true,
  selectionIntegrityV2: true,
  storyV4: true,
  storyGiftTrayV1: true,
  venueChatEphemeralV2: true,
  venueChatAdminConfigV2: true,
  taggedMediaJoinV1: true,
  storyEditorActionScrollV1: true,
  exploreLiveCountFixV1: true,
  storyViewerSafeAreaFitV1: true,
  giftsInventoryEconomyV1: true,
  peopleHereQuickActionsV1: true,
  defaultPrivateAccountsV1: true,
  bulletinBoardV1: true,
  proBadgesV1: true,
  harmonyBrokerV1: true,
  uiAuditV1: true,
  presenceDiagV1: true,
  discoveryStableMergeV1: true,
  datingSemanticsV1: true,
  datingPassTTL72hV1: true,
  shadowFixtureAccountsV1: true,
  messagingV2: true,
  realtimeNotificationsV1: true,
  webPushV1: false,
  storiesV5: true,
  mediaTranscodeV1: true,
  moderationAutoFlagV1: true,
  searchRecosV1: true,
  observabilityV1: true,
  pwaHardeningV1: true,
  navOverflowV1: true,
  venueActorV1: true,
  venueOpsMobileV1: true,
  adminMobileNavV1: true,
  matchboxNavV1: true,
  notificationRouteHintsV1: true,
  themeLightGoldV1: true,
  usernameUniquenessV1: true,
  emailUniquenessUXV1: true,
  strictEmailPreflightDevOnlyV1: false,
  beaconingHardeningV1: true,
  mobileWebHardeningV2: true,
  privacySettingsV2: true,
  venueOpsLinkingV2: true,
  followBubbleV1: true,
  proBadgeSlotsUSD199V1: true,
  storeMappingV1: true,
  giftsEverywhereV1: true,
  mapListViewV1: true,
  storeSelfHealV1: true,
};

if (import.meta.env.DEV) {
  console.log('badgeCaseV1 flag =', featureFlags.badgeCaseV1);
}

export type FeatureFlagKey = keyof typeof featureFlags;

export function useFeatureFlag(flag: FeatureFlagKey): boolean {
  const [enabled, setEnabled] = useState(featureFlags[flag]);
  
  useEffect(() => {
    const stored = localStorage.getItem(`ff_${flag}`);
    if (stored !== null) {
      setEnabled(stored === 'true');
    }
  }, [flag]);
  
  return enabled;
}

export function setFeatureFlag(flag: FeatureFlagKey, value: boolean): void {
  featureFlags[flag] = value;
  localStorage.setItem(`ff_${flag}`, String(value));
  window.dispatchEvent(new CustomEvent('featureFlagChange', { detail: { flag, value } }));
}

export function getDebugParams(): {
  freezeAnimations: boolean;
  uiAudit: boolean;
  disableGlassV3: boolean;
  seed: number | null;
  forceLight: boolean;
  forceDark: boolean;
  renderAudit: boolean;
  perfAudit: boolean;
  graphicsQuality: 'low' | 'balanced' | 'high' | null;
  dbAudit: boolean;
} {
  if (typeof window === 'undefined') {
    return { freezeAnimations: false, uiAudit: false, disableGlassV3: false, seed: null, forceLight: false, forceDark: false, renderAudit: false, perfAudit: false, graphicsQuality: null, dbAudit: false };
  }
  
  const params = new URLSearchParams(window.location.search);
  const gq = params.get('graphicsQuality');
  return {
    freezeAnimations: params.get('freezeAnimations') === '1',
    uiAudit: params.get('uiAudit') === '1',
    disableGlassV3: params.get('disableGlassV3') === '1',
    seed: params.get('seed') ? parseInt(params.get('seed')!, 10) : null,
    forceLight: params.get('forceLight') === '1',
    forceDark: params.get('forceDark') === '1',
    renderAudit: params.get('renderAudit') === '1',
    perfAudit: params.get('perfAudit') === '1',
    graphicsQuality: gq === 'low' || gq === 'balanced' || gq === 'high' ? gq : null,
    dbAudit: params.get('dbAudit') === '1',
  };
}

export function applyDebugModes() {
  const { freezeAnimations, disableGlassV3 } = getDebugParams();
  
  if (freezeAnimations) {
    document.documentElement.classList.add('freeze-animations');
  } else {
    document.documentElement.classList.remove('freeze-animations');
  }
  
  if (disableGlassV3) {
    document.documentElement.classList.add('glass-v3-disabled');
  } else {
    document.documentElement.classList.remove('glass-v3-disabled');
  }
}
