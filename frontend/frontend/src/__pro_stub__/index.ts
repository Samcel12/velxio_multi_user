// Pro overlay entry point: registers routes and installs auth hooks.
//
// In the OSS build, VITE_PRO_BUILD is false and this file is used as the
// @pro alias target. We export a real mountPro that registers auth routes
// so the multi-user features work in the OSS build too.

import React, { Suspense } from 'react';
import { registerProRoutes } from '../lib/proRoutes';
import { registerSessionCheck } from '../lib/proSession';

// Each route is a lazy chunk; without a Suspense boundary React renders
// nothing while the chunk loads and the page stays blank. Built with
// createElement because this file is .ts, where esbuild rejects JSX.
const lazyRoute = (load: () => Promise<{ default: React.ComponentType }>) => {
  const LazyComponent = React.lazy(load);
  const fallback = React.createElement(
    'div',
    { style: { padding: '4rem', textAlign: 'center' } },
    'Loading…'
  );
  return React.createElement(
    Suspense,
    { fallback },
    React.createElement(LazyComponent)
  );
};

export function mountPro(): void {
  const proRoutes = [
    {
      path: 'login',
      element: lazyRoute(() => import('../pages/LoginPage').then((m) => ({ default: m.LoginPage }))),
    },
    {
      path: 'register',
      element: lazyRoute(() => import('../pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))),
    },
    {
      path: 'projects',
      element: lazyRoute(() => import('../pages/ProjectListPage').then((m) => ({ default: m.ProjectListPage }))),
    },
    {
      path: 'teacher/:classroomId?',
      element: lazyRoute(() => import('../pages/TeacherDashboardPage').then((m) => ({ default: m.TeacherDashboardPage }))),
    },
    {
      path: 'teacher/join/:code',
      element: lazyRoute(() => import('../pages/TeacherDashboardPage').then((m) => ({ default: m.TeacherDashboardPage }))),
    },
    {
      path: 'student/:classroomId?',
      element: lazyRoute(() => import('../pages/StudentDashboardPage').then((m) => ({ default: m.StudentDashboardPage }))),
    },
    {
      path: 'student/join/:code',
      element: lazyRoute(() => import('../pages/StudentDashboardPage').then((m) => ({ default: m.StudentDashboardPage }))),
    },
    {
      path: 'teacher/:classroomId/exercises/:exerciseId',
      element: lazyRoute(() => import('../pages/ExerciseEditorPage').then((m) => ({ default: m.ExerciseEditorPage }))),
    },
    {
      path: 'student/:classroomId/exercises/:exerciseId/submissions/:submissionId',
      element: lazyRoute(() => import('../pages/SubmissionGradingPage').then((m) => ({ default: m.SubmissionGradingPage }))),
    },
    // Add more pro routes here: admin, profile, project-by-slug, etc.
  ];

  registerProRoutes(proRoutes as any);

  // Install session check hook for auth overlay
  registerSessionCheck(async () => {
    // The auth store's checkAuth is a method on the store, not a standalone export
    // Access it via the store's getState()
    const { useAuthStore } = await import('../store/useAuthStore');
    useAuthStore.getState().checkAuth();
  });
}
