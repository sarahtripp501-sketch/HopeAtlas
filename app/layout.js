import "./globals.css";
import { Fraunces, Work_Sans, IBM_Plex_Mono } from "next/font/google";
import TopBar from "../components/TopBar";
import BottomNav from "../components/BottomNav";
import ThemeInit from "../components/ThemeInit";

// No fixed weight: Fraunces loads as a variable font, so every weight
// (400, 500, 600...) and the italic render as real glyphs, not a faked bold/slant.
const fraunces = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
});

const workSans = Work_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-work-sans",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-plex-mono",
});

export const metadata = {
  title: "HopeAtlas",
  description: "Support, financial help, and clinical trials for people with cancer and their caregivers.",
};

// viewport-fit=cover lets the app draw under the iPhone notch and home bar,
// so env(safe-area-inset-*) works inside the iOS app.
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${workSans.variable} ${plexMono.variable}`}
    >
      <body style={{ margin: 0, minHeight: "100vh" }}>
        <ThemeInit />
        <TopBar />
        <div style={{ paddingBottom: "76px" }}>{children}</div>
        <BottomNav />
      </body>
    </html>
  );
}