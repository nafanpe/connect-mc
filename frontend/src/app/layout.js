import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { ToastProvider } from "@/context/ToastContext";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: {
    default: "ConnectMC - Kerala's Minecraft Server Directory",
    template: "%s | ConnectMC"
  },
  description: "Discover and vote for top multiplayer Minecraft kerala-based servers.",
  keywords: ["Minecraft", "Kerala", "Malayalam Minecraft", "Minecraft Servers", "SMP", "ConnectMC", "MCPE Kerala", "Connect mc", "Minecraft malayalam servers", "malayalam minecraft", "mallu smp", "bedrock server kerela", "anarchy servers", "kerela server", "kerala smp", "kerala minecraft", "malayalam mc servers"],
  openGraph: {
    title: "ConnectMC - Kerala Minecraft Directory",
    description: "Discover and vote for the top multiplayer Minecraft servers across Kerala.",
    url: 'https://connectmc.in',
    siteName: "ConnectMC",
    images: [
      {
        url: "https://connectmc.in/og-image.png",
        width: 1200,
        height: 630,
        alt: 'ConnectMC Directory Banner',
      }
    ],
    twitter: {
      card: 'summary_large_image',
      title: 'ConnectMC - Kerala Minecraft Directory',
      description: 'Discover and vote for the top multiplayer Minecraft servers across Kerala.',
    },
  }
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ToastProvider>
          {children}
        </ToastProvider>
        <Analytics />
      </body>
    </html>
  );
}
