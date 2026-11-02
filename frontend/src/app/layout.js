import localFont from "next/font/local";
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

const minecraftTen = localFont({
  src: "./fonts/MinecraftTen-VGORe.ttf",
  weight: "400",
  style: "normal",
  variable: "--font-minecraft",
  display: "swap",
  fallback: ["Arial", "Helvetica", "sans-serif"],
});

export const metadata = {
  metadataBase: new URL('https://www.connectmc.in'),
  title: {
    default: "Connect MC – Best Kerala Minecraft Server List | Mallu SMP, MCPE & Java Directory",
    template: "%s | Connect MC – Kerala Minecraft Servers"
  },
  description: "Connect MC is Kerala's #1 Minecraft server list. Find, vote, and join the best Mallu SMPs, lifesteal, survival, bedwars, anarchy, and crossplay servers. Browse Java & Bedrock (MCPE) servers from India with live player counts and easy IP copy.",
  keywords: [
    "ConnectMC", "Connect MC", "connectmc.in",
    "Kerala Minecraft servers", "Kerala Minecraft server list",
    "Malayalam Minecraft servers", "Mallu Minecraft servers",
    "Mallu SMP", "Mallu SMP IP", "Mallu SMP server",
    "Indian Minecraft servers", "Minecraft server list India",
    "India Minecraft server", "best Indian Minecraft server",
    "MCPE Kerala", "MCPE server India", "Minecraft PE server Kerala",
    "Bedrock server Kerala", "Bedrock server India",
    "Java server Kerala", "Java Minecraft server India",
    "crossplay Minecraft server India",
    "Kerala SMP", "Kerala SMP server", "Kerala survival server",
    "Kerala lifesteal server", "Kerala bedwars server",
    "Kerala anarchy server", "Kerala skyblock server",
    "Kerala pvp server", "Kerala creative server",
    "Malayalam SMP", "Malayalam lifesteal server",
    "Minecraft server directory", "Minecraft server finder",
    "best Minecraft servers 2026", "top Minecraft servers India",
    "free Minecraft server list", "vote Minecraft server",
    "Minecraft multiplayer India"
  ],
  alternates: {
    canonical: 'https://www.connectmc.in',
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
    title: "Connect MC – Kerala's #1 Minecraft Server List",
    description: "Find, vote, and join the best Mallu SMPs, lifesteal, survival, and crossplay Minecraft servers from Kerala & India. Java & Bedrock supported.",
    url: 'https://www.connectmc.in',
    siteName: "Connect MC",
    locale: 'en_IN',
    type: 'website',
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: 'Connect MC – Kerala Minecraft Server List with live player counts and voting',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: "Connect MC – Kerala's #1 Minecraft Server List",
    description: 'Find, vote, and join the best Mallu SMPs, lifesteal, survival, and crossplay servers from Kerala & India.',
    creator: '@NafanPe',
    images: ['/og-image.png'],
  },
};

// JSON-LD structured data for Google rich results
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "name": "Connect MC",
  "alternateName": ["ConnectMC", "Connect MC Kerala", "Mallu Minecraft Server List"],
  "url": "https://www.connectmc.in",
  "description": "Kerala's #1 Minecraft server list. Find, vote, and join the best Mallu SMPs, lifesteal, survival, and crossplay servers.",
  "inLanguage": ["en", "ml"],
  "potentialAction": {
    "@type": "SearchAction",
    "target": {
      "@type": "EntryPoint",
      "urlTemplate": "https://www.connectmc.in/?q={search_term_string}"
    },
    "query-input": "required name=search_term_string"
  },
  "publisher": {
    "@type": "Organization",
    "name": "Connect MC",
    "url": "https://www.connectmc.in",
    "logo": {
      "@type": "ImageObject",
      "url": "https://www.connectmc.in/og-image.png"
    }
  }
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${minecraftTen.variable} ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <ToastProvider>
          {children}
        </ToastProvider>
        <Analytics />
      </body>
    </html>
  );
}
