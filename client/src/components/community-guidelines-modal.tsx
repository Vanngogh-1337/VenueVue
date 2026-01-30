import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Shield, Heart, UserCheck, AlertTriangle, CheckCircle } from "lucide-react";

interface CommunityGuidelinesModalProps {
  show: boolean;
  onAccept: () => void;
}

const STORAGE_KEY = "venueview_guidelines_accepted";

export function acceptGuidelines() {
  localStorage.setItem(STORAGE_KEY, "true");
}

export function areGuidelinesAccepted(): boolean {
  return localStorage.getItem(STORAGE_KEY) === "true";
}

const guidelines = [
  {
    icon: <Heart className="h-5 w-5 text-pink-500" />,
    title: "Be Respectful",
    description: "Treat everyone with kindness and respect. No hate speech, discrimination, or bullying.",
  },
  {
    icon: <Shield className="h-5 w-5 text-blue-500" />,
    title: "No Harassment",
    description: "Don't send unwanted messages or make others uncomfortable. No means no.",
  },
  {
    icon: <UserCheck className="h-5 w-5 text-green-500" />,
    title: "Be Authentic",
    description: "Use real photos and accurate information. Impersonation is not allowed.",
  },
  {
    icon: <AlertTriangle className="h-5 w-5 text-amber-500" />,
    title: "Report Concerns",
    description: "If someone makes you uncomfortable, use the report or block features.",
  },
];

export default function CommunityGuidelinesModal({ show, onAccept }: CommunityGuidelinesModalProps) {
  const handleAccept = () => {
    acceptGuidelines();
    onAccept();
  };

  return (
    <Dialog open={show} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-lg rounded-2xl border-0 shadow-2xl animate-scale-in" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader className="text-center pb-2">
          <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Shield className="h-8 w-8 text-primary" />
          </div>
          <DialogTitle className="text-2xl font-bold text-gray-900 dark:text-white">
            Community Guidelines
          </DialogTitle>
          <DialogDescription className="text-gray-600 dark:text-gray-400">
            Please read and accept our community guidelines to continue
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          {guidelines.map((guideline, index) => (
            <div key={index} className="flex items-start gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800">
              <div className="flex-shrink-0 mt-0.5">
                {guideline.icon}
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white">
                  {guideline.title}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {guideline.description}
                </p>
              </div>
            </div>
          ))}
        </div>
        
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 mb-4">
          <p className="text-sm text-amber-800 dark:text-amber-200">
            <strong>Important:</strong> Violations of these guidelines may result in account suspension or permanent ban.
          </p>
        </div>
        
        <Button
          onClick={handleAccept}
          className="w-full bg-gradient-to-r from-primary to-teal-500 hover:from-primary/90 hover:to-teal-500/90 text-white font-medium py-6 rounded-xl shadow-lg transition-transform hover:scale-[1.02]"
        >
          <CheckCircle className="h-5 w-5 mr-2" />
          I Accept the Guidelines
        </Button>
      </DialogContent>
    </Dialog>
  );
}
