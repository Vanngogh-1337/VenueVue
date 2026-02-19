import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, MessageCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { useTranslation } from 'react-i18next';

interface MatchUser {
  id: number;
  displayName: string;
  profilePictureUrl: string | null;
}

interface MatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  matchedUser: MatchUser | null;
  currentUser: MatchUser | null;
  onSendMessage: () => void;
  onKeepSwiping: () => void;
}

function Confetti() {
  const colors = ["#2DE2E6", "#FF2DAA", "#7A5CFF", "#22c55e", "#fbbf24"];
  const [particles, setParticles] = useState<Array<{
    id: number;
    x: number;
    delay: number;
    color: string;
    size: number;
  }>>([]);

  useEffect(() => {
    const newParticles = Array.from({ length: 50 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      delay: Math.random() * 0.5,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: Math.random() * 8 + 4
    }));
    setParticles(newParticles);
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map((particle) => (
        <motion.div
          key={particle.id}
          className="absolute rounded-sm"
          style={{
            left: `${particle.x}%`,
            top: -20,
            width: particle.size,
            height: particle.size,
            backgroundColor: particle.color
          }}
          initial={{ y: -20, opacity: 1, rotate: 0 }}
          animate={{
            y: [0, 600],
            opacity: [1, 1, 0],
            rotate: [0, 360 * (Math.random() > 0.5 ? 1 : -1)],
            x: [0, (Math.random() - 0.5) * 100]
          }}
          transition={{
            duration: 2.5 + Math.random(),
            delay: particle.delay,
            ease: "easeOut"
          }}
        />
      ))}
    </div>
  );
}

export function MatchModal({
  isOpen,
  onClose,
  matchedUser,
  currentUser,
  onSendMessage,
  onKeepSwiping
}: MatchModalProps) {
  const { t } = useTranslation();
  const getProfileImage = (user: MatchUser | null) => {
    if (!user) return "";
    return user.profilePictureUrl || 
      `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.displayName}`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent 
        data-testid="match-modal"
        className="sm:max-w-md p-0 overflow-hidden border-0"
        style={{
          background: "linear-gradient(180deg, rgba(16, 20, 32, 0.95) 0%, rgba(22, 30, 46, 0.98) 100%)",
          boxShadow: "var(--glow-magenta)"
        }}
        aria-describedby={undefined}
      >
        <VisuallyHidden>
          <DialogTitle>{t('beacon.match')}</DialogTitle>
        </VisuallyHidden>
        <Confetti />
        
        <div className="relative z-10 p-8 text-center">
          <motion.div
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", damping: 15, delay: 0.2 }}
            className="flex justify-center mb-4"
          >
            <div 
              className="p-3 rounded-full"
              style={{
                background: "linear-gradient(135deg, var(--neon-magenta), var(--neon-purple))",
                boxShadow: "var(--glow-magenta)"
              }}
            >
              <Sparkles className="h-8 w-8 text-white" />
            </div>
          </motion.div>
          
          <motion.h2
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-3xl font-bold mb-2"
            style={{
              background: "linear-gradient(90deg, var(--neon-cyan), var(--neon-magenta))",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent"
            }}
          >
            {t('beacon.match')}
          </motion.h2>
          
          <motion.p
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="text-muted-foreground mb-8"
          >
            You and {matchedUser?.displayName} liked each other
          </motion.p>
          
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="flex justify-center items-center gap-4 mb-8"
          >
            <div className="relative">
              <div 
                className="w-24 h-24 rounded-full overflow-hidden border-4"
                style={{ borderColor: "var(--neon-cyan)" }}
              >
                <img 
                  src={getProfileImage(currentUser)}
                  alt={currentUser?.displayName || "You"}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            
            <motion.div
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
            >
              <Heart 
                className="h-10 w-10 fill-current" 
                style={{ color: "var(--neon-magenta)" }}
              />
            </motion.div>
            
            <div className="relative">
              <div 
                className="w-24 h-24 rounded-full overflow-hidden border-4"
                style={{ borderColor: "var(--neon-magenta)" }}
              >
                <img 
                  src={getProfileImage(matchedUser)}
                  alt={matchedUser?.displayName || "Match"}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </motion.div>
          
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="flex flex-col gap-3"
          >
            <Button
              onClick={onSendMessage}
              className="w-full h-12 text-lg font-semibold"
              style={{
                background: "linear-gradient(90deg, var(--neon-magenta), var(--neon-purple))",
                boxShadow: "var(--glow-magenta)"
              }}
            >
              <MessageCircle className="h-5 w-5 mr-2" />
              {t('beacon.sendMessage')}
            </Button>
            
            <Button
              variant="outline"
              onClick={onKeepSwiping}
              className="w-full h-12 text-lg font-semibold"
              style={{
                borderColor: "var(--border-strong)",
                color: "var(--text-2)"
              }}
            >
              {t('beacon.keepExploring')}
            </Button>
          </motion.div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
