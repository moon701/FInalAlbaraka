import React from 'react';
import { PlatformProvider, usePlatform } from './context/PlatformContext.tsx';
import { PublicLayout } from './components/PublicLayout.tsx';
import { HomePage } from './pages/public/HomePage.tsx';
import { AboutPage } from './pages/public/AboutPage.tsx';
import { InitiativesPage } from './pages/public/InitiativesPage.tsx';
import { SponsorshipPage } from './pages/public/SponsorshipPage.tsx';
import { ProgramsPage } from './pages/public/ProgramsPage.tsx';
import { DonateCheckoutPage } from './pages/public/DonateCheckoutPage.tsx';
import { DonationConfirmationPage } from './pages/public/DonationConfirmationPage.tsx';
import { NewsPage } from './pages/public/NewsPage.tsx';
import { VolunteerPage } from './pages/public/VolunteerPage.tsx';
import { ContactPage } from './pages/public/ContactPage.tsx';
import { AuthPages } from './pages/auth/AuthPages.tsx';
import { UserPortalPage } from './pages/auth/UserPortalPage.tsx';
import { AdminDashboardShell } from './pages/admin/AdminDashboardShell.tsx';

const AppRouter: React.FC = () => {
  const { route } = usePlatform();

  if (route.startsWith('/admin')) {
    return <AdminDashboardShell />;
  }

  let content: React.ReactNode;
  switch (route) {
    case '/about':
      content = <AboutPage />;
      break;
    case '/initiatives':
      content = <InitiativesPage />;
      break;
    case '/sponsorship':
      content = <SponsorshipPage />;
      break;
    case '/programs':
      content = <ProgramsPage />;
      break;
    case '/donate':
      content = <DonateCheckoutPage />;
      break;
    case '/donate/confirmation':
      content = <DonationConfirmationPage />;
      break;
    case '/news':
      content = <NewsPage />;
      break;
    case '/volunteer':
      content = <VolunteerPage />;
      break;
    case '/contact':
      content = <ContactPage />;
      break;
    case '/login':
      content = <AuthPages mode="login" />;
      break;
    case '/register':
      content = <AuthPages mode="register" />;
      break;
    case '/forgot-password':
      content = <AuthPages mode="forgot" />;
      break;
    case '/portal':
      content = <UserPortalPage />;
      break;
    case '/':
    default:
      content = <HomePage />;
      break;
  }

  return <PublicLayout>{content}</PublicLayout>;
};

export default function App() {
  return (
    <PlatformProvider>
      <AppRouter />
    </PlatformProvider>
  );
}
