import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { Layout } from './components/Layout.jsx';

import { HomePage } from './pages/HomePage.jsx';
import { RosterPage } from './pages/RosterPage.jsx';
import { PlayerCardsPage } from './pages/PlayerCardsPage.jsx';
import { PlayerProfilePage } from './pages/PlayerProfilePage.jsx';
import { ComparePage } from './pages/ComparePage.jsx';
import { StatsPage } from './pages/StatsPage.jsx';
import { InternalPage } from './pages/InternalPage.jsx';
import { TournamentDetailPage } from './pages/TournamentDetailPage.jsx';
import { ChampionsPage } from './pages/ChampionsPage.jsx';
import { FriendliesPage } from './pages/FriendliesPage.jsx';
import { MatchDetailAndLivePage } from './pages/MatchDetailAndLivePage.jsx';
import { AdminPage } from './pages/AdminPage.jsx';

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <Layout>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/roster" element={<RosterPage />} />
                <Route path="/cards" element={<PlayerCardsPage />} />
                <Route path="/players/:id" element={<PlayerProfilePage />} />
                <Route path="/compare" element={<ComparePage />} />
                <Route path="/stats" element={<StatsPage />} />
                <Route path="/records" element={<StatsPage defaultSection="records" />} />
                <Route path="/internal" element={<InternalPage />} />
                <Route path="/internal/:id" element={<TournamentDetailPage />} />
                <Route path="/champions" element={<ChampionsPage />} />
                <Route path="/friendlies" element={<FriendliesPage />} />
                <Route path="/matches/:source/:id" element={<MatchDetailAndLivePage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
