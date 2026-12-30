import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { Providers } from "@/components/providers";
import { resolveTenantFromHost } from "@/lib/tenant/host";
import { themeToCssBlock } from "@/lib/tenant/branding";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const PLATFORM_METADATA: Metadata = {
  title: "EduCompass — Study Abroad & Career Guidance",
  description:
    "Your complete guide to studying in India and abroad. Explore courses, universities, entrance exams, scholarships, paid psychometric assessments, and personalized career recommendations.",
  keywords: [
    "study abroad",
    "career guidance",
    "universities",
    "courses",
    "scholarships",
    "psychometric test",
    "entrance exams",
    "student visa",
  ],
  authors: [{ name: "EduCompass" }],
};

/**
 * Phase 4 (white-label): metadata follows the host-resolved tenant — an
 * institution domain shows the institution's name / favicon. The tenant is
 * resolved server-side on every request (never cached across requests).
 */
export async function generateMetadata(): Promise<Metadata> {
  const resolution = await resolveTenantFromHost();
  if (resolution.status === "tenant") {
    const brand = resolution.brand;
    return {
      title: `${brand.displayName} — ${brand.tagline}`,
      description: brand.welcomeMessage,
      authors: [{ name: brand.displayName }],
      icons: brand.logos.favicon ? { icon: brand.logos.favicon } : undefined,
    };
  }
  return PLATFORM_METADATA;
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Phase 4 (white-label): apply the institution theme resolved from the
  // request hostname. Only validated theme tokens (hex colours, allowlisted
  // font stacks, numeric scales) reach this style block — see branding.ts.
  const resolution = await resolveTenantFromHost();
  const tenantCss =
    resolution.status === "tenant" ? themeToCssBlock(resolution.brand.theme) : null;

  return (
    <html lang="en" suppressHydrationWarning>
      {tenantCss ? <style id="tenant-theme" dangerouslySetInnerHTML={{ __html: tenantCss }} /> : null}
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <Providers>
          {children}
          <Toaster />
          <SonnerToaster richColors position="top-center" />
        </Providers>
      </body>
    </html>
  );
}
