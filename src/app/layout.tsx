import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { Providers } from "@/components/providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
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
