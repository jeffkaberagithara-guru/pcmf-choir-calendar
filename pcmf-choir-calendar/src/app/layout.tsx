import type { Metadata, Viewport } from "next";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/lora/latin-400.css";
import "@fontsource/lora/latin-500.css";
import "@fontsource/lora/latin-600.css";
import "./globals.css";
import { AppProvider } from "@/components/providers/app-provider";
import { ToastViewport } from "@/components/ui/toast-viewport";
import { QuickAddDialog } from "@/components/events/quick-add-dialog";
import { ServiceWorkerRegistrar } from "@/components/offline/service-worker-registrar";

export const metadata: Metadata = {
  title: {
    default: "PCMF Choir — Calendar & Events",
    template: "%s · PCMF Choir",
  },
  description: "A Year of Worship. Fellowship. Service. The annual calendar for PCEA Kariobangi South PCMF Choir.",
  applicationName: "PCMF Choir Calendar & Events",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "PCMF Choir" },
  icons: {
    icon: [
      { url: "/PCMF%20Logo.png", sizes: "320x320", type: "image/png" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
    ],
    apple: [{ url: "/PCMF%20Logo.png", sizes: "320x320", type: "image/png" }],
  },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#2B2233" },
    { media: "(prefers-color-scheme: dark)", color: "#151820" },
  ],
};

const themeScript = `
try {
  var s = JSON.parse(localStorage.getItem('pcmf-settings') || '{}');
  var m = s.themeMode || 'system';
  var dark = m === 'dark' || (m === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
} catch (e) { document.documentElement.dataset.theme = 'light'; }
`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AppProvider>
          {children}
          <ToastViewport />
          <QuickAddDialog />
          <ServiceWorkerRegistrar />
        </AppProvider>
      </body>
    </html>
  );
}
