import React, { useState, useEffect, useLayoutEffect } from 'react';
import { Routes, Route, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';

import PrivacyPolicy from "./pages/PrivacyPolicy";
import Terms from "./pages/Terms";

import { trackPageView } from './utils/tracker';

import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import CommandPalette from './components/common/CommandPalette';
import ErrorBoundary from './components/common/ErrorBoundary';
import AdminLayout from './components/admin/AdminLayout';
import ScrollProgress from './components/common/ScrollProgress';
import AmbientBackground from './components/common/AmbientBackground';
import Intro from "./components/Intro";

import Home from './pages/Home';
import About from './pages/About';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import Skills from './pages/Skills';
import Gallery from './pages/Gallery';
import GalleryItemDetail from './pages/GalleryItemDetail';
import Blog from './pages/Blog';
import BlogPost from './pages/BlogPost';
import Resume from './pages/Resume';
import Contact from './pages/Contact';
import NotFound from './pages/NotFound';

import Login from './pages/admin/Login';
import Dashboard from './pages/admin/Dashboard';
import Profile from './pages/admin/Profile';
import ManageProjects from './pages/admin/ManageProjects';
import ManageBlog from './pages/admin/ManageBlog';
import ManageSkills from './pages/admin/ManageSkills';
import ManageExperiences from './pages/admin/ManageExperiences';
import ManageGallery from './pages/admin/ManageGallery';
import ManageInstagram from './pages/admin/ManageInstagram';
import ManageLinkedIn from './pages/admin/ManageLinkedIn';
import Messages from './pages/admin/Messages';
import Analytics from './pages/admin/Analytics';


function LegalPageLayout() {
  const { key } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [key]);

  return <Outlet />;
}

export function App() {
  const location = useLocation();
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const isAdminRoute = location.pathname.startsWith('/admin');

  const [showIntro, setShowIntro] = useState(true);

  // Fire a pageview on every client-side route change. Guards:
  //  - skip /admin* (admin traffic shouldn't pollute public analytics, and the
  //    admin calls its own protected stats)
  //  - skip while the Intro overlay is showing (the URL is already '/', but the
  //    page is not yet meaningful — don't double-count the home visit)
  useEffect(() => {
    if (isAdminRoute) return;
    if (showIntro && location.pathname === '/') return;
    trackPageView(location.pathname);
  }, [location.pathname, isAdminRoute, showIntro]);


  return (
    <div className="min-h-screen flex flex-col justify-between text-neutral-900 dark:text-neutral-100 transition-colors duration-200 selection:bg-indigo-600 selection:text-white">
      {isAdminRoute && <div className="fixed inset-0 -z-10 bg-background-light dark:bg-background-dark" />}
      {!isAdminRoute && (
        <>

          <AmbientBackground />
          <ScrollProgress />
          <Navbar onOpenCommandPalette={() => setCommandPaletteOpen(true)} />
          <CommandPalette
            isOpen={commandPaletteOpen}
            onClose={() => setCommandPaletteOpen(false)}
          />
        </>
      )}

      <div className="flex-1">

        {showIntro && !isAdminRoute && location.pathname === '/' ? (
          <Intro onComplete={() => setShowIntro(false)} />
        ) : (
          <ErrorBoundary>
            <AnimatePresence mode="wait">


              <Routes location={location} key={location.pathname}>
                <Route path="/" element={<Home />} />
                <Route path="/about" element={<About />} />
                <Route path="/projects" element={<Projects />} />
                <Route path="/projects/:slug" element={<ProjectDetail />} />
                <Route path="/skills" element={<Skills />} />
                <Route path="/gallery" element={<Gallery />} />
                <Route path="/gallery/:id" element={<GalleryItemDetail />} />
                <Route path="/blog" element={<Blog />} />
                <Route path="/blog/:slug" element={<BlogPost />} />
                <Route path="/resume" element={<Resume />} />
                <Route path="/contact" element={<Contact />} />

                {/* Public legal pages */}
                <Route element={<LegalPageLayout />}>
                  <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                  <Route path="/terms" element={<Terms />} />
                </Route>

                <Route path="dashboard" element={<Dashboard />} />

                <Route path="/admin/login" element={<Login />} />

                {/* Admin routes */}
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<Dashboard />} />
                  <Route path="profile" element={<Profile />} />
                  <Route path="projects" element={<ManageProjects />} />
                  <Route path="blog" element={<ManageBlog />} />
                  <Route path="skills" element={<ManageSkills />} />
                  <Route path="experience" element={<ManageExperiences />} />
                  <Route path="gallery" element={<ManageGallery />} />
                  <Route path="instagram" element={<ManageInstagram />} />
                  <Route path="linkedin" element={<ManageLinkedIn />} />
                  <Route path="messages" element={<Messages />} />
                  <Route path="analytics" element={<Analytics />} />
                </Route>

                <Route path="*" element={<NotFound />} />
              </Routes>

            </AnimatePresence>
          </ErrorBoundary>)}
      </div>

      {!isAdminRoute && <Footer />}
    </div>
  );
}

export default App;
