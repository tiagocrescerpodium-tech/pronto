import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { Home as HomeIcon, Search as SearchIcon, Calendar, Wallet as WalletIcon, User as UserIcon, Loader2 } from 'lucide-react';
import Home from './components/Home';
import Search from './components/Search';
import Profile from './components/Profile';
import ServiceDetails from './components/ServiceDetails';
import MyServices from './components/MyServices';
import Wallet from './components/Wallet';
import BecomeProfessional from './components/BecomeProfessional';
import ProfessionalProfile from './components/ProfessionalProfile';
import ProfessionalDashboard from './components/ProfessionalDashboard';
import AuthScreen from './components/Auth/AuthScreen';
import Terms from './components/Auth/Terms';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { cn } from './lib/utils';
import { Toaster } from 'sonner';

function BottomNav() {
  const location = useLocation();
  
  const navItems = [
    { path: '/', icon: HomeIcon, label: 'Início' },
    { path: '/search', icon: SearchIcon, label: 'Busca' },
    { path: '/services', icon: Calendar, label: 'Serviços' },
    { path: '/wallet', icon: WalletIcon, label: 'Carteira' },
    { path: '/profile', icon: UserIcon, label: 'Perfil' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 px-6 py-3 flex justify-between items-center z-50 safe-area-bottom">
      {navItems.map((item) => {
        const isActive = location.pathname === item.path;
        return (
          <Link 
            key={item.path} 
            to={item.path}
            className={cn(
              "flex flex-col items-center gap-1 transition-all duration-300",
              isActive ? "text-primary scale-110" : "text-gray-400 hover:text-gray-600"
            )}
          >
            <item.icon size={22} />
            <span className="text-[10px] font-bold uppercase tracking-wider">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function Placeholder({ title }: { title: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-screen px-6 text-center">
      <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
      <p className="text-gray-500 mt-2">Esta funcionalidade está sendo desenvolvida.</p>
      <Link to="/" className="mt-6 bg-primary text-white px-8 py-3 rounded-2xl font-bold shadow-lg shadow-primary/20">
        Voltar para Início
      </Link>
    </div>
  );
}

function AppContent() {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 className="text-[#00d4ff] animate-spin" size={40} />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <Toaster position="top-center" richColors />
        <AuthScreen />
      </>
    );
  }

  if (profile && !profile.termsAccepted) {
    return (
      <>
        <Toaster position="top-center" richColors />
        <Terms />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-transparent">
      <Toaster position="top-center" expand={false} richColors />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<Search />} />
        <Route path="/services" element={<MyServices />} />
        <Route path="/wallet" element={<Wallet />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/services/:id" element={<ServiceDetails />} />
        <Route path="/become-professional" element={<BecomeProfessional />} />
        <Route path="/professional/:id" element={<ProfessionalProfile />} />
        <Route path="/dashboard" element={<ProfessionalDashboard />} />
      </Routes>
      <BottomNav />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <AppContent />
      </Router>
    </AuthProvider>
  );
}
