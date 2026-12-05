import type React from "react"
import type { Metadata } from "next"
import { shareImage, siteConfig } from "@/lib/site"
import { contact } from "@/lib/contact"
import Nav from "@/components/site/nav"
import Footer from "@/components/site/footer"
import Spotlight from "@/components/site/spotlight"

import "./globals.css"
import { Archivo, IBM_Plex_Mono } from "next/font/google"

// Archivo's width axis gives the expanded, motorsport-style display type.
const sans = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" })
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono", display: "swap" })

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: siteConfig.title,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  authors: [{ name: siteConfig.name, url: siteConfig.url }],
  creator: siteConfig.name,
  publisher: siteConfig.name,
  keywords: [...siteConfig.keywords],
  category: "Engineering",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: siteConfig.name,
    title: siteConfig.title,
    description: siteConfig.description,
    images: [shareImage],
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.title,
    description: siteConfig.description,
    images: [siteConfig.socialImage],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    // The colored LBR wordmark in the tab; browsers without SVG icons use the PNG.
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.png", type: "image/png", sizes: "512x512" },
    ],
    // Home-screen icon: the splatter logo on black, as on the team's socials.
    apple: "/apple-icon.png",
  },
  manifest: "/manifest.json",
}

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${siteConfig.url}/#organization`,
  name: siteConfig.name,
  alternateName: [siteConfig.shortName, "UT Austin Baja SAE"],
  url: siteConfig.url,
  logo: `${siteConfig.url}${siteConfig.logo}`,
  image: `${siteConfig.url}${siteConfig.socialImage}`,
  description: siteConfig.description,
  email: contact.email,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Austin",
    addressRegion: "TX",
    addressCountry: "US",
  },
  parentOrganization: {
    "@type": "CollegeOrUniversity",
    name: siteConfig.university,
    url: "https://www.utexas.edu/",
  },
  sameAs: contact.socials.map((s) => s.href),
  knowsAbout: [
    "Baja SAE",
    "Off-road vehicle design",
    "Automotive engineering",
    "Mechanical engineering",
    "Student motorsports",
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      {/* Browser extensions such as Grammarly add body attributes before hydration.
          Limit suppression to this element; descendants still report mismatches. */}
      <body suppressHydrationWarning>
        <a href="#main-content" className="skip-link">Skip to content</a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <Nav applyUrl={contact.applyUrl} />
        <main id="main-content" tabIndex={-1}>{children}</main>
        <Footer />
        <Spotlight />
      </body>
    </html>
  )
}
