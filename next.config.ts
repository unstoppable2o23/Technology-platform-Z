import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    // All pre-existing type errors are fixed; the build now fails on type errors.
    ignoreBuildErrors: false,
  },
  reactStrictMode: false,
  async rewrites() {
    return [
      // All client-side routes serve the same "/" page — the app reads the
      // URL path on mount and renders the correct view. This makes every
      // URL directly accessible, refresh-safe, and shareable.
      { source: "/study-abroad", destination: "/" },
      { source: "/courses", destination: "/" },
      { source: "/universities", destination: "/" },
      { source: "/exams", destination: "/" },
      { source: "/scholarships", destination: "/" },
      { source: "/assessments", destination: "/" },
      { source: "/careers", destination: "/" },
      { source: "/career-match", destination: "/" },
      { source: "/dashboard", destination: "/" },
      { source: "/mock-tests", destination: "/" },
      { source: "/join", destination: "/" },
      { source: "/user-management", destination: "/" },
      { source: "/ai-course-finder", destination: "/" },
      { source: "/career-predictor", destination: "/" },
      { source: "/my-profile", destination: "/" },
      { source: "/interview-preparation", destination: "/" },
      { source: "/achievements", destination: "/" },
      { source: "/opportunities", destination: "/" },
      { source: "/learning-roadmap", destination: "/" },
      { source: "/portfolio", destination: "/" },
      { source: "/counsellor", destination: "/" },
      { source: "/admin", destination: "/" },
    ];
  },
};

export default nextConfig;
