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
  metadataBase: new URL('https://connectmc.in'),
  title: {
    default: "Best Kerala Minecraft Servers | Mallu SMP & MCPE Directory - Connect MC",
    template: "%s | Connect MC"
  },
  description: "Find, vote, and join the top multiplayer Minecraft servers in Kerala. Discover the best Mallu SMPs, Java & Bedrock crossplay, lifesteal, and survival networks.",
  keywords: [
    "Kerala Minecraft servers", "Mallu SMP IP", "Minecraft Malayalam", 
    "MCPE Kerala", "Minecraft server list India", "Malayalam Minecraft servers", 
    "Bedrock server Kerala", "Kerala SMP network", "ConnectMC"
  ],
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    title: "Best Mallu Minecraft Servers | Connect MC",
    description: "Find, vote, and join the top multiplayer Minecraft servers across Kerala. Discover Mallu SMPs, survival, and minigame networks.",
    url: '/',
    siteName: "Connect MC",
    locale: 'en_IN',
    type: 'website',
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: 'Connect MC - Kerala Minecraft Server Directory Banner',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Best Kerala Minecraft Servers | ConnectMC',
    description: 'Find, vote, and join the top multiplayer Minecraft servers across Kerala.',
    creator: '@NafanPe',
    images: ['/og-image.png'],
  },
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
