import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: number;
  priority?: boolean;
  className?: string;
  decorative?: boolean;
  onDark?: boolean;
}

export function BrandLogo({ size = 40, priority = false, className, decorative = false, onDark = false }: BrandLogoProps) {
  return (
    <Image
      src={onDark ? "/pcmf-logo-fitted-light.png" : "/pcmf-logo-fitted.png"}
      alt={decorative ? "" : "PCEA Presbyterian Church Men Fellowship (PCMF) official logo"}
      aria-hidden={decorative || undefined}
      width={size}
      height={size}
      priority={priority}
      unoptimized
      className={cn("object-contain", className)}
    />
  );
}
