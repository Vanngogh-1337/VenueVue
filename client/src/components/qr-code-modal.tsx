import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Download, Copy, QrCode, Check } from "lucide-react";

interface QRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  qrCode: string;
  checkInCode: string;
  venueName: string;
}

export default function QRCodeModal({ isOpen, onClose, qrCode, checkInCode, venueName }: QRCodeModalProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(checkInCode);
      setCopied(true);
      toast({
        title: "Code Copied!",
        description: `Check-in code ${checkInCode} copied to clipboard`,
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy code",
        variant: "destructive",
      });
    }
  };

  const handleDownloadQR = () => {
    try {
      const link = document.createElement("a");
      link.download = `${venueName.replace(/\s+/g, "-")}-qr-code.png`;
      link.href = qrCode;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast({
        title: "Downloaded!",
        description: "QR code saved to your device",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to download QR code",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-primary" />
            Check-in QR Code
          </DialogTitle>
        </DialogHeader>
        
        <div className="flex flex-col items-center space-y-6 py-4">
          <div className="bg-white p-4 rounded-xl shadow-md">
            <img 
              src={qrCode} 
              alt={`QR Code for ${venueName}`}
              className="w-64 h-64 object-contain"
            />
          </div>
          
          <div className="text-center">
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">
              Or enter this code manually:
            </p>
            <div className="flex items-center gap-2 justify-center">
              <div className="bg-gradient-to-r from-primary/10 to-teal-500/10 px-6 py-3 rounded-xl">
                <span className="text-2xl font-mono font-bold tracking-widest text-primary">
                  {checkInCode}
                </span>
              </div>
              <Button
                variant="outline"
                size="icon"
                onClick={handleCopyCode}
                className="shrink-0"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-green-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
          
          <div className="flex gap-3 w-full">
            <Button
              onClick={handleDownloadQR}
              className="flex-1 bg-gradient-to-r from-primary to-teal-500 hover:from-primary/90 hover:to-teal-500/90"
            >
              <Download className="h-4 w-4 mr-2" />
              Download QR
            </Button>
            <Button
              variant="outline"
              onClick={handleCopyCode}
              className="flex-1"
            >
              {copied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
              {copied ? "Copied!" : "Copy Code"}
            </Button>
          </div>
          
          <p className="text-xs text-gray-400 text-center">
            Guests can scan this QR code or enter the code above to check in to {venueName}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
