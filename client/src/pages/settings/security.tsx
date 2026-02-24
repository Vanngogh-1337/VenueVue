import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import SettingsLayout from "@/components/layouts/settings-layout";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Shield,
  Smartphone,
  Monitor,
  MapPin,
  Clock,
  LogOut,
  Loader2,
  CheckCircle,
  AlertTriangle,
  Info,
  Copy,
  ShieldCheck,
  ShieldOff,
} from "lucide-react";
import type { User as UserType } from "@shared/schema";

interface Session {
  id: string;
  device: string;
  deviceType: "desktop" | "mobile" | "tablet";
  location: string;
  lastSeen: string;
  isCurrent: boolean;
}

const MOCK_SESSIONS: Session[] = [
  {
    id: "current",
    device: "Chrome on Windows",
    deviceType: "desktop",
    location: "New York, NY",
    lastSeen: "Active now",
    isCurrent: true,
  },
  {
    id: "session-2",
    device: "Safari on iPhone",
    deviceType: "mobile",
    location: "New York, NY",
    lastSeen: "2 hours ago",
    isCurrent: false,
  },
  {
    id: "session-3",
    device: "Firefox on MacOS",
    deviceType: "desktop",
    location: "Brooklyn, NY",
    lastSeen: "3 days ago",
    isCurrent: false,
  },
];

function calculatePasswordStrength(password: string): { score: number; label: string; color: string } {
  let score = 0;
  
  if (password.length >= 8) score += 20;
  if (password.length >= 12) score += 10;
  if (password.length >= 16) score += 10;
  if (/[a-z]/.test(password)) score += 15;
  if (/[A-Z]/.test(password)) score += 15;
  if (/[0-9]/.test(password)) score += 15;
  if (/[^a-zA-Z0-9]/.test(password)) score += 15;

  if (score < 30) return { score, label: "Weak", color: "bg-red-500" };
  if (score < 50) return { score, label: "Fair", color: "bg-orange-500" };
  if (score < 70) return { score, label: "Good", color: "bg-yellow-500" };
  if (score < 90) return { score, label: "Strong", color: "bg-green-500" };
  return { score: 100, label: "Very Strong", color: "bg-emerald-500" };
}

function getDeviceIcon(deviceType: "desktop" | "mobile" | "tablet") {
  switch (deviceType) {
    case "mobile":
      return Smartphone;
    case "desktop":
    default:
      return Monitor;
  }
}

export default function SecuritySettings() {
  const { toast } = useToast();
  
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const [twoFASetupData, setTwoFASetupData] = useState<{ secret: string; qrCode: string } | null>(null);
  const [twoFAVerifyCode, setTwoFAVerifyCode] = useState("");
  const [twoFADisableCode, setTwoFADisableCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [showDisable2FA, setShowDisable2FA] = useState(false);

  const { data: authData, isLoading } = useQuery<{ success: boolean; user: UserType }>({
    queryKey: ['/api/auth/user'],
  });

  const userProfile = authData?.user;

  const passwordStrength = useMemo(() => {
    return calculatePasswordStrength(newPassword);
  }, [newPassword]);

  const passwordsMatch = newPassword === confirmPassword && confirmPassword.length > 0;
  const canChangePassword = currentPassword.length > 0 && 
    newPassword.length >= 8 && 
    passwordsMatch && 
    passwordStrength.score >= 30;

  const changePasswordMutation = useMutation({
    mutationFn: async (data: { currentPassword: string; newPassword: string }) => {
      const res = await apiRequest('POST', '/api/auth/change-password', data);
      return res.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({
          title: "Password Changed",
          description: "Your password has been updated successfully.",
        });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        toast({
          title: "Password Change Failed",
          description: data.message || "Failed to change password.",
          variant: "destructive",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to change password. Please check your current password.",
        variant: "destructive",
      });
    },
  });

  const requestPasswordResetMutation = useMutation({
    mutationFn: async (email: string) => {
      const res = await apiRequest('POST', '/api/auth/request-password-reset', { email });
      return res.json();
    },
    onSuccess: () => {
      setResetEmailSent(true);
      toast({
        title: "Reset Email Sent",
        description: "Check your email for password reset instructions.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send reset email.",
        variant: "destructive",
      });
    },
  });

  const logoutOtherSessionsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/auth/logout-other-sessions', {});
      return res.json();
    },
    onSuccess: () => {
      setShowLogoutDialog(false);
      toast({
        title: "Sessions Logged Out",
        description: "All other sessions have been logged out.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to log out other sessions.",
        variant: "destructive",
      });
    },
  });

  const { data: twoFAStatus, refetch: refetch2FA } = useQuery<{ enabled: boolean }>({
    queryKey: ['/api/2fa/status'],
  });

  const setup2FAMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/2fa/setup', {});
      return res.json();
    },
    onSuccess: (data) => {
      setTwoFASetupData({ secret: data.secret, qrCode: data.qrCode });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to setup 2FA", variant: "destructive" });
    },
  });

  const verify2FAMutation = useMutation({
    mutationFn: async (code: string) => {
      const res = await apiRequest('POST', '/api/2fa/verify', { code });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        setBackupCodes(data.backupCodes);
        setTwoFASetupData(null);
        setTwoFAVerifyCode("");
        refetch2FA();
        toast({ title: "2FA Enabled", description: "Two-factor authentication is now active." });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Verification Failed", description: error.message || "Invalid code", variant: "destructive" });
    },
  });

  const disable2FAMutation = useMutation({
    mutationFn: async (code: string) => {
      const res = await apiRequest('POST', '/api/2fa/disable', { code });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        setShowDisable2FA(false);
        setTwoFADisableCode("");
        refetch2FA();
        toast({ title: "2FA Disabled", description: "Two-factor authentication has been removed." });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to disable 2FA", variant: "destructive" });
    },
  });

  const handleChangePassword = () => {
    if (!canChangePassword) return;
    changePasswordMutation.mutate({
      currentPassword,
      newPassword,
    });
  };

  const handleRequestPasswordReset = () => {
    if (userProfile?.email) {
      requestPasswordResetMutation.mutate(userProfile.email);
    }
  };

  if (isLoading) {
    return (
      <SettingsLayout>
        <div className="space-y-6">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </SettingsLayout>
    );
  }

  return (
    <SettingsLayout>
      <div className="space-y-6">
        {/* Change Password Section */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Lock className="h-5 w-5 text-[var(--neon-cyan)]" />
            Change Password
          </h2>
          
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="currentPassword" className="text-[var(--text-2)]">Current Password</Label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-3)]" />
                <Input
                  id="currentPassword"
                  type={showCurrentPassword ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="pl-9 pr-10 bg-[var(--surface-2)] border-[var(--border-soft)] text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-3)] hover:text-white transition-colors"
                >
                  {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="newPassword" className="text-[var(--text-2)]">New Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-3)]" />
                <Input
                  id="newPassword"
                  type={showNewPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password (min 8 characters)"
                  className="pl-9 pr-10 bg-[var(--surface-2)] border-[var(--border-soft)] text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-3)] hover:text-white transition-colors"
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              
              {newPassword.length > 0 && (
                <div className="space-y-2 mt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-3)]">Password Strength</span>
                    <span className={`font-medium ${
                      passwordStrength.score < 30 ? 'text-red-400' :
                      passwordStrength.score < 50 ? 'text-orange-400' :
                      passwordStrength.score < 70 ? 'text-yellow-400' :
                      'text-green-400'
                    }`}>
                      {passwordStrength.label}
                    </span>
                  </div>
                  <Progress 
                    value={passwordStrength.score} 
                    className="h-2 bg-[var(--surface-3)]"
                  />
                  <ul className="text-xs text-[var(--text-3)] space-y-1 mt-2">
                    <li className={newPassword.length >= 8 ? 'text-green-400' : ''}>
                      • At least 8 characters
                    </li>
                    <li className={/[A-Z]/.test(newPassword) ? 'text-green-400' : ''}>
                      • One uppercase letter
                    </li>
                    <li className={/[0-9]/.test(newPassword) ? 'text-green-400' : ''}>
                      • One number
                    </li>
                    <li className={/[^a-zA-Z0-9]/.test(newPassword) ? 'text-green-400' : ''}>
                      • One special character
                    </li>
                  </ul>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-[var(--text-2)]">Confirm New Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-3)]" />
                <Input
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="pl-9 pr-10 bg-[var(--surface-2)] border-[var(--border-soft)] text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-3)] hover:text-white transition-colors"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {confirmPassword.length > 0 && (
                <div className="flex items-center gap-2 mt-2">
                  {passwordsMatch ? (
                    <>
                      <CheckCircle className="h-4 w-4 text-green-400" />
                      <span className="text-xs text-green-400">Passwords match</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-4 w-4 text-red-400" />
                      <span className="text-xs text-red-400">Passwords don't match</span>
                    </>
                  )}
                </div>
              )}
            </div>

            <Button
              onClick={handleChangePassword}
              disabled={!canChangePassword || changePasswordMutation.isPending}
              className="w-full sm:w-auto bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/90 disabled:opacity-50"
            >
              {changePasswordMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Changing...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4 mr-2" />
                  Change Password
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Password Reset Section */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Mail className="h-5 w-5 text-[var(--neon-cyan)]" />
            Password Reset
          </h2>
          
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-2)]">
              Forgot your password or want to reset it via email? We'll send a password reset link to your registered email address.
            </p>
            
            <div className="flex items-center gap-3 p-4 bg-[var(--surface-2)] rounded-xl">
              <Mail className="h-5 w-5 text-[var(--text-3)]" />
              <div className="flex-1">
                <p className="text-sm font-medium text-white">Email Address</p>
                <p className="text-xs text-[var(--text-3)]">{userProfile?.email || "No email set"}</p>
              </div>
            </div>

            {resetEmailSent ? (
              <div className="flex items-center gap-3 p-4 bg-green-500/10 border border-green-500/30 rounded-xl">
                <CheckCircle className="h-5 w-5 text-green-400" />
                <div>
                  <p className="text-sm font-medium text-green-400">Reset Email Sent</p>
                  <p className="text-xs text-[var(--text-3)]">Check your inbox for password reset instructions</p>
                </div>
              </div>
            ) : (
              <Button
                onClick={handleRequestPasswordReset}
                disabled={!userProfile?.email || requestPasswordResetMutation.isPending}
                variant="outline"
                className="border-[var(--neon-cyan)]/30 text-[var(--neon-cyan)] hover:bg-[var(--neon-cyan)]/10"
              >
                {requestPasswordResetMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Mail className="h-4 w-4 mr-2" />
                    Send Password Reset Email
                  </>
                )}
              </Button>
            )}
          </div>
        </div>

        {/* Two-Factor Authentication Section */}
        <div className="vv-glass-v3 vv-glass-card p-6 rounded-2xl" data-glass="true" data-testid="2fa-section">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Shield className="h-5 w-5 text-[var(--neon-cyan)]" />
            Two-Factor Authentication
          </h2>
          
          <div className="space-y-4">
            {twoFAStatus?.enabled ? (
              <>
                <div className="flex items-center justify-between p-4 bg-green-500/10 border border-green-500/30 rounded-xl">
                  <div className="flex items-center gap-3 flex-1">
                    <ShieldCheck className="h-5 w-5 text-green-400" />
                    <div>
                      <p className="text-sm font-medium text-green-400">2FA is Active</p>
                      <p className="text-xs text-[var(--text-3)]">Your account is protected with two-factor authentication</p>
                    </div>
                  </div>
                </div>

                {!showDisable2FA ? (
                  <Button
                    onClick={() => setShowDisable2FA(true)}
                    variant="outline"
                    className="border-red-500/30 text-red-400 hover:bg-red-500/10"
                  >
                    <ShieldOff className="h-4 w-4 mr-2" />
                    Disable 2FA
                  </Button>
                ) : (
                  <div className="space-y-3 p-4 bg-[var(--surface-2)] rounded-xl">
                    <p className="text-sm text-[var(--text-2)]">Enter your current authenticator code to disable 2FA:</p>
                    <Input
                      value={twoFADisableCode}
                      onChange={(e) => setTwoFADisableCode(e.target.value.replace(/\s/g, ''))}
                      placeholder="Enter 6-digit code"
                      maxLength={8}
                      className="text-center tracking-widest bg-[var(--surface-3)] border-[var(--border-soft)] text-white"
                    />
                    <div className="flex gap-2">
                      <Button
                        onClick={() => disable2FAMutation.mutate(twoFADisableCode)}
                        disabled={twoFADisableCode.length < 6 || disable2FAMutation.isPending}
                        className="bg-red-600 text-white hover:bg-red-700"
                      >
                        {disable2FAMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm Disable"}
                      </Button>
                      <Button variant="outline" onClick={() => { setShowDisable2FA(false); setTwoFADisableCode(""); }} className="border-[var(--border-soft)] text-[var(--text-2)]">
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </>
            ) : backupCodes ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30">
                  <AlertTriangle className="h-4 w-4 text-yellow-400 flex-shrink-0" />
                  <p className="text-xs text-yellow-300">Save these backup codes in a safe place. Each code can only be used once.</p>
                </div>
                <div className="grid grid-cols-2 gap-2 p-4 bg-[var(--surface-2)] rounded-xl">
                  {backupCodes.map((code, i) => (
                    <code key={i} className="text-sm text-white font-mono bg-[var(--surface-3)] px-3 py-1.5 rounded text-center">{code}</code>
                  ))}
                </div>
                <Button
                  onClick={() => {
                    navigator.clipboard.writeText(backupCodes.join('\n'));
                    toast({ title: "Copied", description: "Backup codes copied to clipboard" });
                  }}
                  variant="outline"
                  className="border-[var(--neon-cyan)]/30 text-[var(--neon-cyan)] hover:bg-[var(--neon-cyan)]/10"
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copy All Codes
                </Button>
                <Button
                  onClick={() => setBackupCodes(null)}
                  className="bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/90"
                >
                  I've Saved My Codes
                </Button>
              </div>
            ) : twoFASetupData ? (
              <div className="space-y-4">
                <p className="text-sm text-[var(--text-2)]">Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.):</p>
                <div className="flex justify-center p-4 bg-white rounded-xl">
                  <img src={twoFASetupData.qrCode} alt="2FA QR Code" className="w-48 h-48" />
                </div>
                <div className="space-y-2">
                  <p className="text-xs text-[var(--text-3)]">Or enter this secret manually:</p>
                  <div className="flex items-center gap-2 p-3 bg-[var(--surface-2)] rounded-lg">
                    <code className="text-sm text-white font-mono flex-1 break-all">{twoFASetupData.secret}</code>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(twoFASetupData.secret);
                        toast({ title: "Copied", description: "Secret key copied to clipboard" });
                      }}
                      className="text-[var(--text-3)] hover:text-white"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-[var(--text-2)]">Enter the 6-digit code from your app to verify:</Label>
                  <Input
                    value={twoFAVerifyCode}
                    onChange={(e) => setTwoFAVerifyCode(e.target.value.replace(/\s/g, ''))}
                    placeholder="Enter 6-digit code"
                    maxLength={6}
                    inputMode="numeric"
                    className="text-center tracking-widest text-lg bg-[var(--surface-2)] border-[var(--border-soft)] text-white"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => verify2FAMutation.mutate(twoFAVerifyCode)}
                    disabled={twoFAVerifyCode.length < 6 || verify2FAMutation.isPending}
                    className="bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/90"
                  >
                    {verify2FAMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ShieldCheck className="h-4 w-4 mr-2" />}
                    Verify & Enable
                  </Button>
                  <Button variant="outline" onClick={() => { setTwoFASetupData(null); setTwoFAVerifyCode(""); }} className="border-[var(--border-soft)] text-[var(--text-2)]">
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between p-4 bg-[var(--surface-2)] rounded-xl">
                  <div className="flex items-center gap-3 flex-1">
                    <Shield className="h-5 w-5 text-[var(--neon-cyan)]" />
                    <div>
                      <p className="text-sm font-medium text-white">Enable 2FA</p>
                      <p className="text-xs text-[var(--text-3)]">Add an extra layer of security to your account</p>
                    </div>
                  </div>
                </div>

                <Button
                  onClick={() => setup2FAMutation.mutate()}
                  disabled={setup2FAMutation.isPending}
                  className="bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/90"
                >
                  {setup2FAMutation.isPending ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Setting up...</>
                  ) : (
                    <><Shield className="h-4 w-4 mr-2" />Setup Two-Factor Authentication</>
                  )}
                </Button>

                <div className="flex items-start gap-3 p-4 bg-[var(--surface-2)]/50 rounded-xl">
                  <Info className="h-5 w-5 text-[var(--neon-cyan)] mt-0.5 flex-shrink-0" />
                  <div className="text-sm text-[var(--text-2)]">
                    <p className="font-medium text-white mb-1">Why use Two-Factor Authentication?</p>
                    <ul className="space-y-1 text-xs">
                      <li>• Adds an extra layer of protection beyond your password</li>
                      <li>• Prevents unauthorized access even if your password is compromised</li>
                      <li>• Uses a time-based code from your authenticator app</li>
                      <li>• Industry-standard security used by major platforms</li>
                    </ul>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Active Sessions Section */}
        <div className="vv-glass-v3 vv-glass-card p-6 rounded-2xl" data-glass="true" data-testid="sessions-section">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Monitor className="h-5 w-5 text-[var(--neon-cyan)]" />
              Active Sessions
            </h2>
            <Button
              onClick={() => setShowLogoutDialog(true)}
              variant="outline"
              size="sm"
              className="border-red-500/30 text-red-400 hover:bg-red-500/10"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Log Out Others
            </Button>
          </div>
          
          <div className="space-y-3">
            {MOCK_SESSIONS.map((session) => {
              const DeviceIcon = getDeviceIcon(session.deviceType);
              return (
                <div
                  key={session.id}
                  className={`flex items-center justify-between p-4 rounded-xl transition-colors ${
                    session.isCurrent 
                      ? 'bg-[var(--neon-cyan)]/10 border border-[var(--neon-cyan)]/30' 
                      : 'bg-[var(--surface-2)]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      session.isCurrent ? 'bg-[var(--neon-cyan)]/20' : 'bg-[var(--surface-3)]'
                    }`}>
                      <DeviceIcon className={`h-5 w-5 ${
                        session.isCurrent ? 'text-[var(--neon-cyan)]' : 'text-[var(--text-3)]'
                      }`} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-white">{session.device}</p>
                        {session.isCurrent && (
                          <span className="px-2 py-0.5 text-xs bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)] rounded-full">
                            Current
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-[var(--text-3)]">
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {session.location}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {session.lastSeen}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-[var(--text-3)] mt-4">
            These are the devices currently logged into your account. If you see unfamiliar activity, log out of those sessions and change your password.
          </p>
        </div>
      </div>

      {/* Log Out Other Sessions Dialog */}
      <AlertDialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog}>
        <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white flex items-center gap-2">
              <LogOut className="h-5 w-5 text-red-400" />
              Log Out Other Sessions?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[var(--text-2)]">
              This will log you out of all other devices and browsers. You'll stay logged in on this device. This is useful if you suspect unauthorized access to your account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-2)]">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => logoutOtherSessionsMutation.mutate()}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {logoutOtherSessionsMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Log Out Other Sessions"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsLayout>
  );
}
