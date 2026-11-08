import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Sorum — One School. One Community.",
  description: "A modern, school-powered social platform for events, clubs, teams and campus life.",
};

/**
 * Runs before first paint so the saved theme, font scale and accessibility
 * modes are already on <html> when React hydrates. Kept tiny and defensive.
 */
const SETTINGS_SCRIPT = `(function(){try{var raw=localStorage.getItem("cc-settings");var s=raw?JSON.parse(raw):{};var r=document.documentElement;var scale=Number(s.fontScale)||1;r.style.fontSize=(scale*100)+"%";if(s.mode==="dark")r.classList.add("dark-mode");if(s.highContrast)r.classList.add("high-contrast");if(s.blindMode)r.classList.add("blind-mode");if(s.reducedMotion)r.classList.add("reduced-motion");if(s.screenReader)r.classList.add("screen-reader");var cb=String(s.colorBlind||"none");if(cb==="protanopia"||cb==="deuteranopia"||cb==="tritanopia")r.classList.add("cb-"+cb);}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SETTINGS_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
