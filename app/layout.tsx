import type { Metadata } from "next";
import "./globals.css";

const baseUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://mikaai.in";

const siteTitle = "Mika AI — Your Personal AI Teacher for NCERT Classes 1–12";
const siteDescription =
  "Learn CBSE and NCERT subjects interactively in Hindi and English with Professor Mika: step-by-step explanations, whiteboard drawings, quizzes, and private progress tracking.";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  alternates: {
    canonical: "/",
  },
  title: {
    default: siteTitle,
    template: "%s | Mika AI",
  },
  description: siteDescription,
  applicationName: "Mika AI",
  openGraph: {
    title: siteTitle,
    description: siteDescription,
    type: "website",
    locale: "en_IN",
    siteName: "Mika AI",
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
  },
  robots: {
    index: true,
    follow: true,
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "EducationalOrganization",
  name: "Mika AI",
  url: baseUrl,
  description: siteDescription,
  educationalLevel: "K-12 / NCERT Classes 1–12",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        {children}
      </body>
    </html>
  );
}
