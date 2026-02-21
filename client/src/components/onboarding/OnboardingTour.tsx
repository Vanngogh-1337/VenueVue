import { useState, useCallback, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Sparkles, MapPin, Radio, Users, Rocket, ChevronLeft, ChevronRight, Check, X } from "lucide-react";
import { ONBOARDING_TOUR_STEPS } from "@/content/onboardingCopy";

interface OnboardingTourProps {
  show: boolean;
  onClose: () => void;
  onNavigate?: (path: string) => void;
}

const DONT_SHOW_KEY = "venueview_tour_dont_show";

const STEP_ICONS = [
  <Sparkles className="h-16 w-16 text-primary" />,
  <MapPin className="h-16 w-16 text-green-500" />,
  <Radio className="h-16 w-16 text-blue-500" />,
  <Users className="h-16 w-16 text-purple-500" />,
  <Rocket className="h-16 w-16 text-amber-500" />,
];

const ICON_BG = [
  "bg-primary/10 dark:bg-primary/20",
  "bg-green-50 dark:bg-green-900/30",
  "bg-blue-50 dark:bg-blue-900/30",
  "bg-purple-50 dark:bg-purple-900/30",
  "bg-amber-50 dark:bg-amber-900/30",
];

export default function OnboardingTour({ show, onClose, onNavigate }: OnboardingTourProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    if (show) setCurrentStep(0);
  }, [show]);

  const handleFinish = useCallback(() => {
    if (dontShowAgain) {
      localStorage.setItem(DONT_SHOW_KEY, "true");
    }
    onClose();
  }, [dontShowAgain, onClose]);

  const handleSkip = useCallback(() => {
    handleFinish();
  }, [handleFinish]);

  const handleNext = useCallback(() => {
    if (currentStep < ONBOARDING_TOUR_STEPS.length - 1) {
      setCurrentStep((s) => s + 1);
    }
  }, [currentStep]);

  const handleBack = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep((s) => s - 1);
    }
  }, [currentStep]);

  const step = ONBOARDING_TOUR_STEPS[currentStep];
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === ONBOARDING_TOUR_STEPS.length - 1;

  const animationClass = prefersReducedMotion ? "" : "transition-all duration-300 ease-out";

  return (
    <Dialog open={show} onOpenChange={(open) => { if (!open) handleFinish(); }}>
      <DialogContent
        className="sm:max-w-md rounded-2xl border-0 shadow-2xl bg-white dark:bg-gray-800 p-0 overflow-hidden"
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Onboarding Tour</DialogTitle>
          <DialogDescription>Learn how to use VenueVue</DialogDescription>
        </DialogHeader>

        <div className="relative px-6 pt-6 pb-2">
          <button
            onClick={handleSkip}
            className="absolute top-4 right-4 text-sm text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300 font-medium z-10"
          >
            Skip
          </button>
        </div>

        <div className={`flex flex-col items-center text-center space-y-5 px-6 pb-4 ${animationClass}`}>
          <div className={`w-24 h-24 rounded-full ${ICON_BG[currentStep]} flex items-center justify-center ${prefersReducedMotion ? "" : "animate-in fade-in zoom-in-95 duration-300"}`}>
            {STEP_ICONS[currentStep]}
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              {step.title}
            </h2>
            <p className="text-gray-600 dark:text-gray-400 leading-relaxed text-sm">
              {step.description}
            </p>

            {isFirstStep && "bullets" in step && (
              <ul className="text-left space-y-2 mt-3 mx-auto max-w-xs">
                {step.bullets.map((bullet, i) => (
                  <li key={bullet} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <Check className="h-4 w-4 mt-0.5 text-primary flex-shrink-0" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            )}

            <p className="text-sm font-medium text-primary mt-2">
              {step.highlight}
            </p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            {ONBOARDING_TOUR_STEPS.map((s, index) => (
              <div
                key={s.id}
                className={`h-2 rounded-full ${animationClass} ${
                  index === currentStep
                    ? "w-8 bg-primary"
                    : "w-2 bg-gray-200 dark:bg-gray-700"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="px-6 pb-4 space-y-3">
          {isLastStep ? (
            <div className="flex gap-3">
              <Button
                onClick={() => {
                  handleFinish();
                  onNavigate?.("/venues");
                }}
                className="flex-1 bg-gradient-to-r from-primary to-teal-500 hover:from-primary/90 hover:to-teal-500/90 text-white font-medium py-5 rounded-xl shadow-lg transition-transform hover:scale-[1.02]"
              >
                <Sparkles className="h-4 w-4 mr-2" />
                Explore Venues
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  handleFinish();
                  onNavigate?.("/check-in");
                }}
                className="flex-1 rounded-xl py-5 border-gray-300 dark:border-gray-600"
              >
                <MapPin className="h-4 w-4 mr-2" />
                Check In Now
              </Button>
            </div>
          ) : (
            <div className="flex gap-3">
              {!isFirstStep && (
                <Button
                  variant="outline"
                  onClick={handleBack}
                  className="flex-1 rounded-xl py-5 border-gray-300 dark:border-gray-600"
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Back
                </Button>
              )}
              <Button
                onClick={handleNext}
                className="flex-1 bg-gradient-to-r from-primary to-teal-500 hover:from-primary/90 hover:to-teal-500/90 text-white font-medium py-5 rounded-xl shadow-lg transition-transform hover:scale-[1.02]"
              >
                Next
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          )}

          <div className="flex justify-center pt-1 pb-1">
            <button
              onClick={() => setDontShowAgain(!dontShowAgain)}
              className="flex items-center gap-1.5 text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-400"
            >
              <span className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded border ${dontShowAgain ? "bg-primary border-primary" : "border-gray-400 dark:border-gray-600"}`}>
                {dontShowAgain && <Check className="h-2.5 w-2.5 text-white" />}
              </span>
              Don't show again
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function shouldShowTour(): boolean {
  return localStorage.getItem(DONT_SHOW_KEY) !== "true";
}
