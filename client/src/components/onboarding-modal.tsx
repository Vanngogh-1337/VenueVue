import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MapPin, Users, MessageCircle, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";

interface OnboardingModalProps {
  show: boolean;
  onClose: () => void;
}

const STORAGE_KEY = "venueview_onboarding_completed";

const steps = [
  {
    icon: <Sparkles className="h-16 w-16 text-primary" />,
    title: "Welcome to VenueVue!",
    description: "Discover who's around you at bars, cafes, and venues. Connect with people in real-time and make every night memorable.",
    highlight: "Your social presence, amplified.",
  },
  {
    icon: <MapPin className="h-16 w-16 text-green-500" />,
    title: "How to Check In",
    description: "When you arrive at a venue, tap the 'Check In' button to let others know you're there. Add a status message and tag to describe your vibe.",
    highlight: "Your check-in expires after 2 hours.",
  },
  {
    icon: <Users className="h-16 w-16 text-blue-500" />,
    title: "View Others at Venues",
    description: "Browse venues to see who's checked in. Click on any avatar to view their profile, interests, and what they're looking for.",
    highlight: "Enable Dating Mode to see singles!",
  },
  {
    icon: <MessageCircle className="h-16 w-16 text-purple-500" />,
    title: "Chat Safely",
    description: "Start conversations with people you're interested in. You can block or report anyone who makes you uncomfortable.",
    highlight: "Tips: Meet in public, trust your instincts, and have fun!",
  },
];

export function markOnboardingComplete() {
  localStorage.setItem(STORAGE_KEY, "true");
}

export function isOnboardingCompleted(): boolean {
  return localStorage.getItem(STORAGE_KEY) === "true";
}

export default function OnboardingModal({ show, onClose }: OnboardingModalProps) {
  const [currentStep, setCurrentStep] = useState(0);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleComplete = () => {
    markOnboardingComplete();
    onClose();
  };

  const step = steps[currentStep];
  const isLastStep = currentStep === steps.length - 1;

  return (
    <Dialog open={show} onOpenChange={(open) => { if (!open) handleComplete(); }}>
      <DialogContent className="sm:max-w-md rounded-2xl border-0 shadow-2xl animate-scale-in" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader className="text-center pb-2">
          <DialogTitle className="sr-only">Onboarding</DialogTitle>
          <DialogDescription className="sr-only">Learn how to use VenueVue</DialogDescription>
        </DialogHeader>
        
        <div className="flex flex-col items-center text-center space-y-6 py-4">
          <div className="w-24 h-24 rounded-full bg-gray-50 dark:bg-gray-800 flex items-center justify-center">
            {step.icon}
          </div>
          
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              {step.title}
            </h2>
            <p className="text-gray-600 dark:text-gray-400 leading-relaxed">
              {step.description}
            </p>
            <p className="text-sm font-medium text-primary">
              {step.highlight}
            </p>
          </div>
          
          <div className="flex items-center gap-2">
            {steps.map((s, index) => (
              <div
                key={s.title}
                className={`h-2 rounded-full transition-[width] ${
                  index === currentStep
                    ? "w-8 bg-primary"
                    : "w-2 bg-gray-200 dark:bg-gray-700"
                }`}
              />
            ))}
          </div>
        </div>
        
        <div className="flex gap-3">
          {currentStep > 0 && (
            <Button
              variant="outline"
              onClick={handleBack}
              className="flex-1 rounded-xl py-5"
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
          )}
          
          {isLastStep ? (
            <Button
              onClick={handleComplete}
              className="flex-1 bg-gradient-to-r from-primary to-teal-500 hover:from-primary/90 hover:to-teal-500/90 text-white font-medium py-5 rounded-xl shadow-lg transition-transform hover:scale-[1.02]"
            >
              <Sparkles className="h-4 w-4 mr-2" />
              Get Started
            </Button>
          ) : (
            <Button
              onClick={handleNext}
              className="flex-1 bg-gradient-to-r from-primary to-teal-500 hover:from-primary/90 hover:to-teal-500/90 text-white font-medium py-5 rounded-xl shadow-lg transition-transform hover:scale-[1.02]"
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
