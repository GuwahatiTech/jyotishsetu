
import React, { lazy, Suspense } from 'react';
import { LanguageProvider } from './context/LanguageContext';
import { RouterProvider, useRouter } from './context/RouterContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';

const HomePage = lazy(() => import('./pages/HomePage').then(m => ({ default: m.HomePage })));
const HoroscopePage = lazy(() => import('./pages/HoroscopePage').then(m => ({ default: m.HoroscopePage })));
const PanchangPage = lazy(() => import('./pages/PanchangPage').then(m => ({ default: m.PanchangPage })));
const ToolsDirectoryPage = lazy(() => import('./pages/ToolsDirectoryPage').then(m => ({ default: m.ToolsDirectoryPage })));
const BlogPage = lazy(() => import('./pages/BlogPage').then(m => ({ default: m.BlogPage })));


const FreeKundliPage = lazy(() => import('./pages/FeaturePages').then(m => ({ default: m.FreeKundliPage })));
const KundliMatchingPage = lazy(() => import('./pages/FeaturePages').then(m => ({ default: m.KundliMatchingPage })));
const NumerologyPage = lazy(() => import('./pages/FeaturePages').then(m => ({ default: m.NumerologyPage })));
const SadeSatiPage = lazy(() => import('./pages/FeaturePages').then(m => ({ default: m.SadeSatiPage })));
const MangalDoshaPage = lazy(() => import('./pages/FeaturePages').then(m => ({ default: m.MangalDoshaPage })));
const NakshatraFinderPage = lazy(() => import('./pages/FeaturePages').then(m => ({ default: m.NakshatraFinderPage })));
const MuhuratFinderPage = lazy(() => import('./pages/FeaturePages').then(m => ({ default: m.MuhuratFinderPage })));

const AboutPage = lazy(() => import('./pages/InfoPages').then(m => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./pages/InfoPages').then(m => ({ default: m.ContactPage })));
const LegalPolicyPage = lazy(() => import('./pages/InfoPages').then(m => ({ default: m.LegalPolicyPage })));



function AppShell() {
  const { route } = useRouter();

  const renderPage = () => {
    switch (route.kind) {
      case 'home':
        return <HomePage />;
      case 'kundli':
        return <FreeKundliPage />;
      case 'horoscope':
        return <HoroscopePage selectedSignId={route.sign} />;
      case 'panchang':
        return <PanchangPage />;
      case 'matching':
        return <KundliMatchingPage />;
      case 'numerology':
        return <NumerologyPage />;
      case 'tools':
        if (route.toolSlug === 'sade-sati') return <SadeSatiPage />;
        if (route.toolSlug === 'mangal-dosha') return <MangalDoshaPage />;
        if (route.toolSlug === 'nakshatra-finder') return <NakshatraFinderPage />;
        if (route.toolSlug === 'muhurat') return <MuhuratFinderPage />;
        return <ToolsDirectoryPage />;
      case 'blog':
        return <BlogPage articleSlug={route.slug} />;
      case 'about':
        return <AboutPage />;
      case 'contact':
        return <ContactPage />;
      case 'privacy':
        return <LegalPolicyPage kind="privacy" />;
      case 'terms':
        return <LegalPolicyPage kind="terms" />;
      case 'disclaimer':
        return <LegalPolicyPage kind="disclaimer" />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F0E3] text-[#2E140F]">
      <Header />
      <main className="flex-1">{renderPage()}</main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <RouterProvider>
        <AppShell />
      </RouterProvider>
    </LanguageProvider>
  );
}
