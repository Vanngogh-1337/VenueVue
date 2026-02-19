import { XCircle } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function CheckoutCancel() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <div className="vv-glass-card p-8 rounded-2xl text-center space-y-6">
          {/* Cancel Icon */}
          <div className="flex justify-center">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-red-500/20 blur-xl"></div>
              <XCircle 
                className="w-16 h-16 relative z-10" 
                style={{ color: "#ff4444", strokeWidth: 1.5 }}
              />
            </div>
          </div>

          {/* Message */}
          <div className="space-y-3">
            <h1 className="text-2xl font-bold text-foreground">
              Payment Cancelled
            </h1>
            <p className="text-sm text-muted-foreground">
              Your order was not completed. No charges were made to your account.
            </p>
          </div>

          {/* Back to Store Button */}
          <div className="pt-4">
            <Link href="/store">
              <Button 
                className="w-full"
                variant="outline"
                style={{ 
                  borderColor: "var(--neon-cyan)",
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
