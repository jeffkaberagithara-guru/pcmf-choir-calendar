import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: number;
  priority?: boolean;
  className?: string;
}

export function BrandLogo({ size = 40, priority = false, className }: BrandLogoProps) {
  return (
    <Image
      src="/PCMF Logo.png"
      alt="PCMF Choir logo"
      width={size}
      height={size}
      priority={priority}
      unoptimized
      className={cn("object-contain", className)}
    />
  );
}
