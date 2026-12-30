import { useState } from "react";
import { ImageOff } from "lucide-react";

/** A photo, or a plain tile when there is none or it will not load. */
export function Photo({ src, alt, className = "", eager = false }: { src?: string; alt: string; className?: string; eager?: boolean }) {
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src) {
    return <span role={alt ? "img" : undefined} aria-label={alt ? `${alt}, no photo` : undefined} className={`flex items-center justify-center bg-secondary text-muted-foreground ${className}`}><ImageOff className="h-1/4 max-h-8 w-1/4 max-w-8" aria-hidden="true" /></span>;
  }
  return <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setFailed(src)} className={className} />;
}

export function ShopLogo({ name, src, className = "" }: { name: string; src?: string; className?: string }) {
  if (src) return <Photo src={src} alt="" className={className} />;
  return <span aria-hidden="true" className={`flex shrink-0 items-center justify-center bg-accent/20 font-heading font-bold text-accent ${className}`}>{name.charAt(0).toUpperCase()}</span>;
}
