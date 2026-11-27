import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "PCMF Choir — Calendar & Events",
    short_name: "PCMF Choir",
    description: "A Year of Worship. Fellowship. Service. The annual calendar for PCEA Kariobangi South PCMF Choir.",
    start_url: "/calendar",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#F4F0E8",
    theme_color: "#2B2233",
    lang: "en-KE",
    categories: ["productivity", "lifestyle"],
    icons: [
      { src: "/PCMF%20Logo.png?v=2", sizes: "320x320", type: "image/png", purpose: "any" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
