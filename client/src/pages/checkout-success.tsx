import { CheckCircle } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function CheckoutSuccess() {
  const sessionId = new URLSearchParams(window.location.search).get("session_id");

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <div className="vv-glass-card p-8 rounded-2xl text-center space-y-6">
          {/* Success Icon */}
          <div className="flex justify-center">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-cyan-500/20 blur-xl" style={{ "--neon-cyan": "var(--neon-cyan)" } as any}></div>
              <CheckCircle 
                className="w-16 h-16 relative z-10" 
                style={{ color: "var(--neon-cyan)", strokeWidth: 1.5 }}
              />
            </div>
          </div>

          {/* Message */}
          <div className="space-y-3">
            <h1 className="text-2xl font-bold text-foreground">
              Payment Successful!
            </h1>
            <p className="text-sm text-muted-foreground">
              Your purchase has been completed. Thank you for your order!
            </p>
          </div>

          {/* Session ID (optional debug info) */}
          {sessionId && (
            <div className="bg-background/40 rounded-lg p-3 border border-border/50">
              <p className="text-xs text-muted-foreground">
                Session ID: <span className="font-mono text-xs text-foreground/70">{sessionId.slice(0, 20)}...</span>
              </p>
            </div>
          )}

          {/* Back to Store Button */}
          <div className="pt-4">
            <Link href="/store">
              <Button 
                className="w-full"
                style={{ 
                  background: "linear-gradient(135deg, var(--neon-cyan) 0%, rgba(0, 255, 200, 0.3) 100%)",
                  borderColor: "var(--neon-cyan)"
                }}
              >
                Back to Store
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
