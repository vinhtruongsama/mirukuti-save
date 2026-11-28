import { useState, useEffect } from 'react';
// 1. React & Routing
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

// 2. Third-party Libraries (Icons)
import {
  LayoutDashboard,
  Home,
  Users,
  CalendarDays,
  LogOut,
  X,
  Trophy,
  MessageCircle,
  Menu,
  ClipboardList,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// 3. Internal Components & Stores
import { useAuthStore } from '../../store/useAuthStore';
import { supabase } from '../../lib/supabase';
import { YearSelector } from '../ui/YearSelector';

const ADMIN_NAVIGATION = [
  { name: 'ダッシュボード', to: '/admin', icon: LayoutDashboard },
  { name: 'メンバー管理', to: '/admin/members', icon: Users },
  { name: 'ボランティア活動', to: '/admin/activities', icon: CalendarDays },
  { name: 'アンケート', to: '/admin/surveys', icon: ClipboardList },
  { name: '表彰・資格', to: '/admin/awards', icon: Trophy },
  { name: '問い合わせ', to: '/admin/inquiries', icon: MessageCircle },
];

export default function AdminLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { signOut, currentUser } = useAuthStore();
  // Default: open on desktop (lg+), closed on mobile
  const [isSidebarVisible, setIsSidebarVisible] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  // Auto-close sidebar when navigating on mobile
  useEffect(() => {
    if (window.innerWidth < 1024) {
      setIsSidebarVisible(false);
    }
  }, [pathname]);

  // Unread inquiries badge
  const { data: unreadCount } = useQuery({
    queryKey: ['admin-inquiries-unread'],
    queryFn: async () => {
      const { count } = await supabase
        .from('inquiries')
        .select('*', { count: 'exact', head: true })
        .eq('is_read', false);
      return count || 0;
    },
    refetchInterval: 30000,
  });

  return (
    <div className="admin-layout home-grid-surface flex h-screen overflow-hidden font-sans relative text-[#18211F]">

      {/* Mobile Sidebar Backdrop Overlay */}
      <AnimatePresence>
        {isSidebarVisible && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarVisible(false)}
            className="fixed inset-0 bg-[#18211F]/25 backdrop-blur-sm z-[15]"
          />
        )}
      </AnimatePresence>

      <div className="flex w-full h-full overflow-hidden">
        {/* 1. Refined Sidebar (Synchronized Animation) */}
        <motion.aside
          animate={{
            opacity: isSidebarVisible ? 1 : 0,
            x: isSidebarVisible ? 0 : '105%'
          }}
          transition={{ type: "spring", damping: 30, stiffness: 250 }}
            className="home-grid-surface border-l border-[#DDE5E1] flex flex-col bg-[#F7FAF8] shadow-[-20px_0_40px_-20px_rgba(0,0,0,0.05)] z-20 overflow-hidden fixed inset-y-0 right-0 w-[min(82vw,280px)]"
        >
          {/* Close Button (X) */}
          <button
            onClick={() => setIsSidebarVisible(false)}
            aria-label="メニューを閉じる"
            title="メニューを閉じる"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#FFF0ED] hover:bg-[#F24735] text-[#F24735] hover:text-white border-2 border-[#F24735] flex items-center justify-center transition-all z-30 shadow-sm active:scale-90"
          >
            <X className="w-5 h-5" strokeWidth={2.5} />
          </button>

          <div className="w-full flex flex-col h-full flex-1">
            {/* Section 1: Logo */}
            <div className="p-6 border-b border-[#DDE5E1] flex justify-center">
              <Link to="/" className="group block transition-all duration-700">
                <div className="relative group-hover:scale-105 transition-transform duration-700">
                  <img src="/ミルクティ-text.png" alt="ミルクティ-" className="w-full max-w-[160px] h-auto object-contain" />
                </div>
              </Link>
            </div>

            {/* Section 2: User Identification */}
            <div className="px-6 py-4 border-b border-[#DDE5E1]">
              <span className="text-[15px] font-black text-brand-stone-900 tracking-tight block">
                {currentUser?.full_name || 'System Admin'}
              </span>
              <span className="text-[11px] font-black text-[#168F7F] uppercase tracking-widest block mt-1 opacity-80">
                Administrator Access
              </span>
            </div>

            {/* Section 3: Navigation Functions */}
            <nav className="flex-1 p-4 space-y-2 overflow-y-auto mt-2">
              <Link
                to="/"
                onClick={() => setIsSidebarVisible(false)}
                className="flex items-center gap-3 rounded-xl border border-[#F24735]/20 bg-white px-4 py-3 category-menu text-[#F24735] transition hover:bg-[#FFF0ED]"
              >
                <Home className="w-5 h-5" />
                <span className="tracking-tight">ホームへ戻る</span>
              </Link>
              {ADMIN_NAVIGATION.map((item) => {
                const isActive = pathname === item.to || (item.to !== '/admin' && pathname.startsWith(item.to));
                const Icon = item.icon;

                return (
                  <Link
                    key={item.name}
                    to={item.to}
                    onClick={() => setIsSidebarVisible(false)}
                    className={`flex items-center gap-3 px-4 py-3.5 rounded-2xl category-menu transition-all group ${isActive
                      ? 'bg-[#F24735] text-white shadow-lg shadow-[#F24735]/20'
                      : 'text-[#68736E] hover:text-[#087C6E] hover:bg-white'
                      }`}
                  >
                    <Icon className={`w-5 h-5 transition-colors ${isActive ? 'text-white' : 'text-[#168F7F]/70 group-hover:text-[#087C6E]'}`} />
                    <span className="tracking-tight flex-1">{item.name}</span>
                    {/* Unread badge for inquiries */}
                    {item.to === '/admin/inquiries' && (unreadCount ?? 0) > 0 && (
                      <span className={`min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-black flex items-center justify-center ${isActive ? 'bg-white text-[#F24735]' : 'bg-[#F24735] text-white'
                        }`}>
                        {unreadCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Section 4: Exit */}
            <div className="p-6 border-t border-[#DDE5E1]">
              <button
                onClick={handleSignOut}
                className="w-full h-11 flex items-center justify-center gap-2 text-[13px] font-bold tracking-wide text-[#F24735] hover:bg-[#FFF0ED] rounded-full transition-all border border-[#F24735]/20 shadow-sm"
              >
                <LogOut className="w-4 h-4" /> ログアウト
              </button>
            </div>
          </div>
        </motion.aside>

        {/* 2. Main Content Area (Synchronized Layout) */}
        <motion.main
          layout
          transition={{ type: "spring", damping: 30, stiffness: 250 }}
          className="home-grid-surface flex-1 flex flex-col h-full overflow-hidden"
        >
          {/* 3. Minimalist Top Bar */}
          <motion.header
            layout
            className="home-grid-surface h-[3.75rem] border-b border-[#DDE5E1] bg-[#F7FAF8]/90 backdrop-blur-xl flex items-center justify-between px-4 sm:h-[4.5rem] sm:px-6 lg:px-8 shrink-0 z-10 shadow-sm"
          >
            {/* Left: Modern Home Navigation & Brand Context */}
            <div className="flex items-center gap-2 sm:gap-4">
              <Link to="/" className="flex min-w-0 items-center gap-1" aria-label="ミルクティ ホーム">
                <img src="/ミルクティ-text.png" alt="福祉ボランティア部『ミルクティ』" className="h-9 w-auto object-contain sm:h-12" />
                <img src="/logo.png" alt="" className="h-8 w-auto object-contain sm:h-10" />
              </Link>

            </div>

            {/* Right: Year Selector */}
            <div className="flex items-center group">
              <div className="hidden scale-y-90 origin-right sm:block">
                <YearSelector variant="light" />
              </div>
              <button type="button" onClick={() => setIsSidebarVisible(true)} aria-label="Open menu" title="Menu" className="ml-2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#F24735] bg-[#FFF0ED] text-[#F24735] shadow-sm transition hover:bg-[#F24735] hover:text-white sm:h-10 sm:w-10">
                <Menu className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </div>
          </motion.header>

          {/* 4. Page Content with Viewport Management */}
          <div className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8 scrollbar-thin scrollbar-thumb-[#168F7F]/20">
            <div className="max-w-7xl mx-auto">
              <Outlet />
            </div>
          </div>
        </motion.main>
      </div>
    </div>
  );
}
