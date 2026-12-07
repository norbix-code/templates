// Root layout for the Next.js app-router portal. The design tokens + Tailwind
// live in src/styles.css; it is imported here so every page has the theme.
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '../src/styles.css';
import { portalSetup } from './lib/portalSetup';
import { demoSettings } from './lib/demo';

// Per request (the catch-all page is force-dynamic), so PROJECT_ID is read
// from the RUNTIME server env, not baked in at build: one image works for any
// project. Written as <meta name="norbix-project">, which the browser reads
// (src/config/project.ts). Not set up → no tag (the page shows the setup
// screen, app/SetupRequired.tsx).
/** `other` only when there is a tag to write (no empty object). */
const metaTags = (tags: Record<string, string>) =>
  Object.keys(tags).length ? { other: tags } : {};

export function generateMetadata(): Metadata {
  const { projectId } = portalSetup();
  const demo = demoSettings().on;
  return {
    title: "Mia's invoice inbox",
    // The live demo: no search engine lists it (with public/robots.txt).
    ...(demo ? { robots: { index: false, follow: false } } : {}),
    ...metaTags({
      ...(projectId ? { 'norbix-project': projectId } : {}),
      // The live demo (DEMO_MODE): the sign-in page shows its demo panel.
      ...(demo ? { 'shoebox-demo': 'on' } : {}),
    }),
  };
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
