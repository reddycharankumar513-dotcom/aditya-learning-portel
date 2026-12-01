import React, { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Home } from './pages/Home';

const lazyPage = <T extends Record<string, any>, K extends keyof T>(
  loader: () => Promise<T>,
  exportName: K
) =>
  lazy(() =>
    loader().then((mod) => ({ default: mod[exportName] as React.ComponentType<any> }))
  );

// Public Pages (Route-level code splitting)
const About = lazyPage(() => import('./pages/About'), 'About');
const Programs = lazyPage(() => import('./pages/Programs'), 'Programs');
const Courses = lazyPage(() => import('./pages/Courses'), 'Courses');
const CourseDetail = lazyPage(() => import('./pages/CourseDetail'), 'CourseDetail');
const AITutor = lazyPage(() => import('./pages/AITutor'), 'AITutor');
const Internships = lazyPage(() => import('./pages/Internships'), 'Internships');
const Careers = lazyPage(() => import('./pages/Careers'), 'Careers');
const Contact = lazyPage(() => import('./pages/Contact'), 'Contact');
const Login = lazyPage(() => import('./pages/Login'), 'Login');
const Register = lazyPage(() => import('./pages/Register'), 'Register');
const ForgotPassword = lazyPage(() => import('./pages/ForgotPassword'), 'ForgotPassword');
const ResetPassword = lazyPage(() => import('./pages/ResetPassword'), 'ResetPassword');
const Pricing = lazyPage(() => import('./pages/Pricing'), 'Pricing');
const PrivacyPolicy = lazyPage(() => import('./pages/PrivacyPolicy'), 'PrivacyPolicy');
const TermsConditions = lazyPage(() => import('./pages/TermsConditions'), 'TermsConditions');
const NotFound = lazyPage(() => import('./pages/NotFound'), 'NotFound');

// LEARNOVA Student Experience
const Dashboard = lazyPage(() => import('./pages/Dashboard'), 'Dashboard');
const StudentProfile = lazyPage(() => import('./pages/StudentProfile'), 'StudentProfile');
const CareerAssessment = lazyPage(() => import('./pages/CareerAssessment'), 'CareerAssessment');
const InterviewList = lazyPage(() => import('./pages/InterviewList'), 'InterviewList');
const InterviewNew = lazyPage(() => import('./pages/InterviewNew'), 'InterviewNew');
const InterviewSession = lazyPage(() => import('./pages/InterviewSession'), 'InterviewSession');
const InterviewReport = lazyPage(() => import('./pages/InterviewReport'), 'InterviewReport');
const ResumeAnalyzer = lazyPage(() => import('./pages/ResumeAnalyzer'), 'ResumeAnalyzer');
const PersonalizedRoadmap = lazyPage(() => import('./pages/PersonalizedRoadmap'), 'PersonalizedRoadmap');
const CodingSandbox = lazyPage(() => import('./pages/CodingSandbox'), 'CodingSandbox');
const ProjectMentor = lazyPage(() => import('./pages/ProjectMentor'), 'ProjectMentor');
const CareerAnalytics = lazyPage(() => import('./pages/CareerAnalytics'), 'CareerAnalytics');
const CareerHub = lazyPage(() => import('./pages/CareerHub'), 'CareerHub');
const ApplicationTracker = lazyPage(() => import('./pages/ApplicationTracker'), 'ApplicationTracker');
const StudentPortfolio = lazyPage(() => import('./pages/StudentPortfolio'), 'StudentPortfolio');

// LEARNOVA Employer Suite
const EmployerDashboard = lazyPage(() => import('./pages/EmployerDashboard'), 'EmployerDashboard');
const EmployerJobs = lazyPage(() => import('./pages/EmployerJobs'), 'EmployerJobs');
const TalentDiscovery = lazyPage(() => import('./pages/TalentDiscovery'), 'TalentDiscovery');
const EmployerPipeline = lazyPage(() => import('./pages/EmployerPipeline'), 'EmployerPipeline');

// Preserved Existing Student Course Pages
const MyCourses = lazyPage(() => import('./pages/MyCourses'), 'MyCourses');
const LearningPath = lazyPage(() => import('./pages/LearningPath'), 'LearningPath');

// Admin Portal Pages
const AdminDashboard = lazyPage(() => import('./pages/AdminDashboard'), 'AdminDashboard');
const AdminCourses = lazyPage(() => import('./pages/AdminCourses'), 'AdminCourses');
const AdminInternships = lazyPage(() => import('./pages/AdminInternships'), 'AdminInternships');
const AdminUsers = lazyPage(() => import('./pages/AdminUsers'), 'AdminUsers');
const AdminEmployers = lazyPage(() => import('./pages/AdminEmployers'), 'AdminEmployers');
const AdminPlans = lazyPage(() => import('./pages/AdminPlans'), 'AdminPlans');
const AdminPayments = lazyPage(() => import('./pages/AdminPayments'), 'AdminPayments');
const AdminAIConfig = lazyPage(() => import('./pages/AdminAIConfig'), 'AdminAIConfig');
const AdminContent = lazyPage(() => import('./pages/AdminContent'), 'AdminContent');
const AdminNotifications = lazyPage(() => import('./pages/AdminNotifications'), 'AdminNotifications');
const AdminSupport = lazyPage(() => import('./pages/AdminSupport'), 'AdminSupport');
const AdminAuditLogs = lazyPage(() => import('./pages/AdminAuditLogs'), 'AdminAuditLogs');
const AdminSettings = lazyPage(() => import('./pages/AdminSettings'), 'AdminSettings');

const PageLoader = () => (
  <div className="min-h-[60vh] flex items-center justify-center" role="status" aria-live="polite">
    <div className="flex flex-col items-center gap-3">
      <div className="w-9 h-9 rounded-full border-2 border-[#8065FF] border-t-transparent animate-spin" />
      <span className="text-xs text-[#A6B0C8] tracking-wide">Loading workspace...</span>
    </div>
  </div>
);

// Scroll to top helper on navigation
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

// Main Layout Wrapper
const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  return (
    <div className="min-h-screen flex flex-col bg-[#080B18] text-[#F5F7FF] font-sans selection:bg-[#8065FF] selection:text-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#8065FF] focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>
      {!isAdminRoute && <Navbar />}
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      {!isAdminRoute && <Footer />}
    </div>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <ScrollToTop />
          <AppLayout>
            <Suspense fallback={<PageLoader />}>
              <Routes>
            {/* 1. Public Core Pages */}
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/features" element={<Home />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/programs" element={<Programs />} />
            <Route path="/courses" element={<Courses />} />
            <Route path="/courses/:slug" element={<CourseDetail />} />
            <Route path="/ai-tutor" element={<AITutor />} />
            <Route path="/internships" element={<Internships />} />
            <Route path="/careers" element={<Careers />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsConditions />} />

            {/* 2. Authentication Pages */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* 3. LEARNOVA Student Career Intelligence Suite */}
            <Route
              path="/student/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/profile"
              element={
                <ProtectedRoute>
                  <StudentProfile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <StudentProfile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/assessments"
              element={
                <ProtectedRoute>
                  <CareerAssessment />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/interviews"
              element={
                <ProtectedRoute>
                  <InterviewList />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/interviews/new"
              element={
                <ProtectedRoute>
                  <InterviewNew />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/interviews/:id"
              element={
                <ProtectedRoute>
                  <InterviewSession />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/interviews/:id/report"
              element={
                <ProtectedRoute>
                  <InterviewReport />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/resume"
              element={
                <ProtectedRoute>
                  <ResumeAnalyzer />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/career"
              element={
                <ProtectedRoute>
                  <CareerAnalytics />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/learning/roadmap"
              element={
                <ProtectedRoute>
                  <PersonalizedRoadmap />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/coding"
              element={
                <ProtectedRoute>
                  <CodingSandbox />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/projects"
              element={
                <ProtectedRoute>
                  <ProjectMentor />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/career-hub"
              element={
                <ProtectedRoute>
                  <CareerHub />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/opportunities"
              element={
                <ProtectedRoute>
                  <CareerHub />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/applications"
              element={
                <ProtectedRoute>
                  <ApplicationTracker />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/portfolio"
              element={
                <ProtectedRoute>
                  <StudentPortfolio />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/learning"
              element={
                <ProtectedRoute>
                  <PersonalizedRoadmap />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/billing"
              element={
                <ProtectedRoute>
                  <Pricing />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/settings"
              element={
                <ProtectedRoute>
                  <StudentProfile />
                </ProtectedRoute>
              }
            />

            {/* 4. LEARNOVA Employer Portal */}
            <Route
              path="/employer/dashboard"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <EmployerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/company"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <EmployerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/jobs"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <EmployerJobs />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/internships"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <EmployerJobs />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/candidates"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <TalentDiscovery />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/talent"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <TalentDiscovery />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/pipeline"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <EmployerPipeline />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/assessments"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <EmployerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/billing"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <Pricing />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employer/settings"
              element={
                <ProtectedRoute allowedRoles={['employer']}>
                  <EmployerDashboard />
                </ProtectedRoute>
              }
            />

            {/* 5. Preserved Course & Learning Routes */}
            <Route
              path="/dashboard/my-courses"
              element={
                <ProtectedRoute>
                  <MyCourses />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-courses"
              element={
                <ProtectedRoute>
                  <MyCourses />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/learning-path"
              element={
                <ProtectedRoute>
                  <LearningPath />
                </ProtectedRoute>
              }
            />
            <Route
              path="/learning-path"
              element={
                <ProtectedRoute>
                  <LearningPath />
                </ProtectedRoute>
              }
            />

            {/* 6. Protected Administrator Portal Pages */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminUsers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/students"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminUsers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/employers"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminEmployers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/plans"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPlans />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/credits"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPlans />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/payments"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPayments />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/refunds"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPayments />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/subscriptions"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPayments />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/ai"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminAIConfig />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/ai/config"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminAIConfig />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/courses"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminCourses />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/opportunities"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminInternships />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/jobs"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminInternships />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/internships"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminInternships />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/content"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminContent />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/cms"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminContent />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/notifications"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminNotifications />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/broadcast"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminNotifications />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/support"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminSupport />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/tickets"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminSupport />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/audit-logs"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminAuditLogs />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/audit"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminAuditLogs />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/roles"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminSettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminSettings />
                </ProtectedRoute>
              }
            />

            {/* 6. Catch-All 404 Route */}
            <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AppLayout>
      </AuthProvider>
    </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
