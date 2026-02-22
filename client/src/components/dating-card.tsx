import { useState, useRef } from "react";
import { motion, useMotionValue, useTransform, PanInfo } from "framer-motion";
import { X, Star, Heart, MapPin, Briefcase } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface DatingCandidate {
  id: number;
  username: string;
  displayName: string | null;
  profilePictureUrl: string | null;
  bio: string | null;
  city: string | null;
  occupation: string | null;
  interests: string[] | null;
  age: number | null;
  photoGallery: string[] | null;
}

interface DatingCardProps {
  candidate: DatingCandidate;
  onSwipe: (direction: "left" | "right" | "up") => void;
  isTop?: boolean;
}

export function DatingCard({ candidate, onSwipe, isTop = true }: DatingCardProps) {
  const [exitX, setExitX] = useState(0);
  const [exitY, setExitY] = useState(0);
  const [liked, setLiked] = useState(false);
  const [passed, setPassed] = useState(false);
  const [superliked, setSuperliked] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  
  const rotate = useTransform(x, [-200, 200], [-25, 25]);
  const opacity = useTransform(x, [-200, -100, 0, 100, 200], [0.5, 1, 1, 1, 0.5]);
  
  const likeOpacity = useTransform(x, [0, 100], [0, 1]);
  const nopeOpacity = useTransform(x, [-100, 0], [1, 0]);
  const superLikeOpacity = useTransform(y, [-100, 0], [1, 0]);

  const handleDragEnd = (event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const threshold = 100;
    const velocityThreshold = 500;
    
    if (info.offset.y < -threshold || info.velocity.y < -velocityThreshold) {
      setExitY(-1000);
      onSwipe("up");
    } else if (info.offset.x > threshold || info.velocity.x > velocityThreshold) {
      setExitX(1000);
      onSwipe("right");
    } else if (info.offset.x < -threshold || info.velocity.x < -velocityThreshold) {
      setExitX(-1000);
      onSwipe("left");
    }
  };

  const handleButtonClick = (direction: "left" | "right" | "up") => {
    if (direction === "left") {
      setExitX(-1000);
    } else if (direction === "right") {
      setExitX(1000);
    } else {
      setExitY(-1000);
    }
    onSwipe(direction);
  };

  const displayName = candidate.displayName || candidate.username;
  const profileImage = candidate.profilePictureUrl || 
    candidate.photoGallery?.[0] || 
    `https://api.dicebear.com/7.x/avataaars/svg?seed=${candidate.username}`;

  return (
    <motion.div
      ref={cardRef}
      data-testid="dating-card"
      className="absolute w-full max-w-sm mx-auto"
      style={{ x, y, rotate, opacity }}
      drag={isTop}
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      dragElastic={1}
      onDragEnd={handleDragEnd}
      initial={{ scale: isTop ? 1 : 0.95, y: isTop ? 0 : 10 }}
      animate={{ 
        scale: isTop ? 1 : 0.95, 
        x: exitX,
        y: exitY !== 0 ? exitY : (isTop ? 0 : 10)
      }}
      exit={{ x: exitX, y: exitY, opacity: 0 }}
      transition={{ type: "spring", damping: 30, stiffness: 300 }}
    >
      <div className="vv-card relative h-[500px] overflow-hidden cursor-grab active:cursor-grabbing">
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${profileImage})` }}
        />
        
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        
        <motion.div 
          className="absolute top-4 right-4 px-4 py-2 rounded-full bg-green-500/90 text-white font-bold text-lg border-2 border-white shadow-lg"
          style={{ opacity: likeOpacity, rotate: 12 }}
        >
          LIKE
        </motion.div>
        
        <motion.div 
          className="absolute top-4 left-4 px-4 py-2 rounded-full bg-red-500/90 text-white font-bold text-lg border-2 border-white shadow-lg"
          style={{ opacity: nopeOpacity, rotate: -12 }}
        >
          NOPE
        </motion.div>
        
        <motion.div 
          className="absolute top-1/3 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-blue-500/90 text-white font-bold text-lg border-2 border-white shadow-lg"
          style={{ opacity: superLikeOpacity }}
        >
          SUPER LIKE
        </motion.div>
        
        <div className="absolute bottom-0 left-0 right-0 p-6">
          <div 
            className="p-4 rounded-2xl"
            style={{
              background: "var(--surface-2)",
              backdropFilter: "blur(var(--blur-heavy))",
              WebkitBackdropFilter: "blur(var(--blur-heavy))",
              border: "1px solid var(--border-soft)"
            }}
          >
            <div className="flex items-center gap-2 mb-2">
              <h3 className="text-2xl font-bold text-white">
                {displayName}
              </h3>
              {candidate.age && (
                <span className="text-xl text-white/80">{candidate.age}</span>
              )}
            </div>
            
            <div className="flex flex-wrap gap-2 mb-3">
              {candidate.city && (
                <div className="flex items-center gap-1 text-sm text-white/70">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{candidate.city}</span>
                </div>
              )}
              {candidate.occupation && (
                <div className="flex items-center gap-1 text-sm text-white/70">
                  <Briefcase className="h-3.5 w-3.5" />
                  <span>{candidate.occupation}</span>
                </div>
              )}
            </div>
            
            {candidate.bio && (
              <p className="text-sm text-white/80 line-clamp-2 mb-3">
                {candidate.bio}
              </p>
            )}
            
            {candidate.interests && candidate.interests.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {candidate.interests.slice(0, 4).map((interest, i) => (
                  <span 
                    key={interest}
                    className="px-2.5 py-1 text-xs rounded-full"
                    style={{
                      background: "rgba(45, 226, 230, 0.2)",
                      color: "var(--neon-cyan)",
                      border: "1px solid rgba(45, 226, 230, 0.3)"
                    }}
                  >
                    {interest}
                  </span>
                ))}
                {candidate.interests.length > 4 && (
                  <span className="px-2.5 py-1 text-xs rounded-full text-white/60">
                    +{candidate.interests.length - 4}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      
      {isTop && (
        <div className="flex justify-center gap-4 mt-6">
          <Button
            data-testid="dating-pass-btn"
            variant="outline"
            size="lg"
            className={`h-16 w-16 rounded-full border-2 transition-all duration-200 ${
              passed ? 'scale-125 bg-red-500 border-red-500 text-white' : 'hover:scale-110'
            }`}
            style={!passed ? {
              borderColor: "var(--neon-magenta)",
              color: "var(--neon-magenta)",
              background: "rgba(255, 45, 170, 0.1)"
            } : undefined}
            onClick={() => {
              setPassed(true);
              setTimeout(() => handleButtonClick("left"), 200);
            }}
          >
            <X className="h-8 w-8" fill={passed ? "currentColor" : "none"} />
          </Button>
          
          <Button
            data-testid="dating-superlike-btn"
            variant="outline"
            size="lg"
            className={`h-14 w-14 rounded-full border-2 transition-all duration-200 ${
              superliked ? 'scale-125 bg-cyan-500 border-cyan-500 text-white' : 'hover:scale-110'
            }`}
            style={!superliked ? {
              borderColor: "var(--neon-cyan)",
              color: "var(--neon-cyan)",
              background: "rgba(45, 226, 230, 0.1)"
            } : undefined}
            onClick={() => {
              setSuperliked(true);
              setTimeout(() => handleButtonClick("up"), 200);
            }}
          >
            <Star className="h-6 w-6" fill={superliked ? "currentColor" : "none"} />
          </Button>
          
          <Button
            data-testid="dating-like-btn"
            variant="outline"
            size="lg"
            className={`h-16 w-16 rounded-full border-2 transition-all duration-200 ${
              liked ? 'scale-125 bg-green-500 border-green-500 text-white' : 'hover:scale-110'
            }`}
            style={!liked ? {
              borderColor: "#22c55e",
              color: "#22c55e",
              background: "rgba(34, 197, 94, 0.1)"
            } : undefined}
            onClick={() => {
              setLiked(true);
              setTimeout(() => handleButtonClick("right"), 200);
            }}
          >
            <Heart className="h-8 w-8" fill={liked ? "currentColor" : "none"} />
          </Button>
        </div>
      )}
    </motion.div>
  );
}
