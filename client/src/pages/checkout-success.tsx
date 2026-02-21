import { useState, useEffect } from "react";
import { CheckCircle, XCircle, Loader2, Package } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { getLocalCurrency } from "@/i18n/intl";

interface SessionItem {
  name: string;
  quantity: number;
  amount: number;
  currency: string;
}

interface CheckoutSession {
  id: string;
  status: string;
  amountTotal: number;
  currency: string;
  items: SessionItem[];
  productType: string;
}

export default function CheckoutSuccess() {
  const sessionId = new URLSearchParams(window.location.search).get("session_id");
  const [session, setSession] = useState<CheckoutSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) {
      setLoading(false);
      setError("No session ID provided.");
      return;
    }

    fetch(`/api/stripe/checkout/${sessionId}`, { credentials: "include" })
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.message || "Failed to verify session");
        }
        return res.json();
      })
      .then((data) => {
        setSession(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || "Failed to verify checkout session");
        setLoading(false);
      });
  }, [sessionId]);

  const isPaid = session?.status === "paid";
  const localCurrency = getLocalCurrency();
  const showUsdNote = localCurrency !== "USD";

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <div className="vv-glass-card p-8 rounded-2xl text-center space-y-6">
            <div className="flex justify-center">
              <Loader2 className="w-12 h-12 animate-spin text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">Verifying your payment...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <div className="vv-glass-card p-8 rounded-2xl text-center space-y-6">
            <div className="flex justify-center">
              <div className="relative">
                <div className="absolute inset-0 rounded-full bg-red-500/20 blur-xl"></div>
                <XCircle className="w-16 h-16 relative z-10" style={{ color: "#ff4444", strokeWidth: 1.5 }} />
              </div>
            </div>
            <div className="space-y-3">
              <h1 className="text-2xl font-bold text-foreground">Verification Failed</h1>
              <p className="text-sm text-muted-foreground">
                {error || "Could not verify your checkout session."}
              </p>
            </div>
            <div className="pt-4">
              <Link href="/store">
                <Button className="w-full" variant="outline" style={{ borderColor: "var(--neon-cyan)" }}>
                  Back to Store
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isPaid) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <div className="vv-glass-card p-8 rounded-2xl text-center space-y-6">
            <div className="flex justify-center">
              <div className="relative">
                <div className="absolute inset-0 rounded-full bg-yellow-500/20 blur-xl"></div>
                <XCircle className="w-16 h-16 relative z-10" style={{ color: "#ffaa00", strokeWidth: 1.5 }} />
              </div>
            </div>
            <div className="space-y-3">
              <h1 className="text-2xl font-bold text-foreground">Payment Incomplete</h1>
              <p className="text-sm text-muted-foreground">
                Your payment status is: <span className="font-semibold">{session.status}</span>. 
                Please check your payment method or try again.
              </p>
            </div>
            <div className="pt-4">
              <Link href="/store">
                <Button className="w-full" variant="outline" style={{ borderColor: "var(--neon-cyan)" }}>
                  Back to Store
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <div className="vv-glass-card p-8 rounded-2xl text-center space-y-6">
          <div className="flex justify-center">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-cyan-500/20 blur-xl" style={{ "--neon-cyan": "var(--neon-cyan)" } as any}></div>
              <CheckCircle
                className="w-16 h-16 relative z-10"
                style={{ color: "var(--neon-cyan)", strokeWidth: 1.5 }}
              />
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl font-bold text-foreground">Payment Successful!</h1>
            <p className="text-sm text-muted-foreground">
              Your purchase has been completed. Thank you for your order!
            </p>
          </div>

          {session.items.length > 0 && (
            <div className="bg-background/40 rounded-lg p-4 border border-border/50 space-y-3">
              <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Order Summary</h3>
              {session.items.map((item, i) => (
                <div key={`${item.name}-${i}`} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <Package className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-foreground">{item.name}</span>
                    {item.quantity > 1 && (
                      <span className="text-xs text-muted-foreground">×{item.quantity}</span>
                    )}
                  </div>
                  <span className="text-foreground font-medium">
                    ${item.amount.toFixed(2)}
                  </span>
                </div>
              ))}
              <div className="border-t border-border/50 pt-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">Total</span>
                <span className="text-sm font-bold text-foreground">
                  ${session.amountTotal.toFixed(2)} {session.currency}
                </span>
              </div>
              {showUsdNote && (
                <p className="text-[9px] text-muted-foreground text-center">Charged in USD</p>
              )}
            </div>
          )}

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
