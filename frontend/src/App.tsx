import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { RepositoryProvider } from './context/RepositoryContext';
import { DashboardLayout } from './layouts/DashboardLayout';
import { DashboardPage } from './pages/DashboardPage';
import { RepositoriesPage } from './pages/RepositoriesPage';
import { IntelPage } from './pages/IntelPage';
import { CodeReviewPage } from './pages/CodeReviewPage';
import { AgentsPage } from './pages/AgentsPage';
import { TestingPage } from './pages/TestingPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { GraphExplorerPage } from './pages/GraphExplorerPage';
import { SettingsPage } from './pages/SettingsPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';

export const App: React.FC = () => {
  return (
    <RepositoryProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<DashboardLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="overview" element={<DashboardPage />} />
            <Route path="repositories" element={<RepositoriesPage />} />
            <Route path="intel" element={<IntelPage />} />
            <Route path="review" element={<CodeReviewPage />} />
            <Route path="agents" element={<AgentsPage />} />
            <Route path="testing" element={<TestingPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="graph" element={<GraphExplorerPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="404" element={<NotFoundPage />} />
            <Route path="*" element={<Navigate to="/404" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </RepositoryProvider>
  );
};

export default App;
