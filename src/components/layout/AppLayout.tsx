import { useEffect, useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { Activity, User, ShieldCheck, LogIn, LogOut, MessageCircle, ClipboardList, Menu, X, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import InquiryModal from '../ui/InquiryModal';

const INSTAGRAM_URL = 'https://www.instagram.com/umds_mirukuti/?hl=en';

const InstagramMark = ({ className = '' }: { className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="18" cy="6" r="1" fill="currentColor" stroke="none" />
  </svg>
);

interface HomeNavigationProps {
  isAuthenticated: boolean;
  currentRole: string | null;
  currentUserName: string | null;
  onContact: () => void;
  onLogout: () => void;
}

const HomeNavigation = ({ isAuthenticated, currentRole, currentUserName, onContact, onLogout }: HomeNavigationProps) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const links = [
    { path: '/activities', label: '活動・参加申込', icon: Activity },
    { path: '/surveys', label: 'フォーム', icon: ClipboardList },
    { path: '/profile', label: 'マイページ', icon: User },
    ...(currentRole && ['president', 'vice_president', 'executive'].includes(currentRole)
      ? [{ path: '/admin', label: '管理メニュー', icon: ShieldCheck }]
      : []),
  ];

  return (
    <>
      <header className="home-grid-surface sticky top-0 z-50 border-b border-[#DDE5E1] bg-[#F7FAF8]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[3.25rem] w-full items-center justify-between px-4 sm:h-[6.25rem] sm:px-8 lg:h-[4.5rem] lg:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-1.5 text-[#18211F]" aria-label="ミルクティ ホーム">
            <img src="/ミルクティ-text.png" alt="福祉ボランティア部『ミルクティ』" className="h-10 w-auto object-contain sm:h-[3.75rem]" />
            <img src="/logo.png" alt="" className="h-10 w-auto object-contain sm:h-12" />
          </Link>

          <div className="hidden items-center gap-2.5 sm:flex">
            <button type="button" onClick={onContact} className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-[#F24735] bg-white/70 px-4 text-sm font-black text-[#F24735] transition hover:bg-[#F24735] hover:text-white lg:h-8 lg:px-5">
              <MessageCircle className="h-4 w-4" />お問い合わせ
            </button>
            {!isAuthenticated && <Link to="/login" className="inline-flex h-10 min-w-28 items-center justify-center gap-2 rounded-md border border-[#168F7F] bg-white/70 px-5 text-sm font-black text-[#168F7F] transition hover:bg-[#168F7F] hover:text-white lg:h-8">ログイン</Link>}
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Instagram ミルクティ" className="ml-1 flex h-11 w-11 items-center justify-center rounded-full border border-[#18211F]/25 bg-white/75 text-[#18211F] transition hover:border-[#D62976] hover:text-[#D62976] lg:h-10 lg:w-10"><InstagramMark className="h-5 w-5" /></a>
            {isAuthenticated && <button type="button" onClick={() => setMenuOpen(true)} aria-label="メニューを開く" className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#F24735] bg-[#FFF0ED] text-[#F24735] transition hover:bg-[#F24735] hover:text-white lg:h-10 lg:w-10"><Menu className="h-5 w-5" strokeWidth={2.5} /></button>}
          </div>

          <div className="flex items-center gap-2 sm:hidden">
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Instagram ミルクティ" className="flex h-9 w-9 items-center justify-center rounded-full border border-[#18211F]/25 bg-white/90 text-[#18211F]"><InstagramMark className="h-[1.1rem] w-[1.1rem]" /></a>
            {isAuthenticated && <button type="button" onClick={() => setMenuOpen(true)} aria-label="メニューを開く" className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#F24735] bg-[#FFF0ED] text-[#F24735]"><Menu className="h-[1.1rem] w-[1.1rem]" strokeWidth={2.5} /></button>}
          </div>
        </div>
        <div className="grid h-[2.05rem] grid-cols-2 border-t border-[#DDE5E1]/80 sm:hidden">
          <button type="button" onClick={onContact} className="inline-flex items-center justify-center gap-1.5 border-b-2 border-[#F24735] bg-white/50 text-sm font-black text-[#F24735]">お問い合わせ<ChevronRight className="h-3 w-3" /></button>
          {!isAuthenticated ? (
            <Link to="/login" className="inline-flex items-center justify-center gap-1.5 border-b-2 border-[#41B99A] bg-white/50 text-sm font-black text-[#168F7F]">ログイン<ChevronRight className="h-3 w-3" /></Link>
          ) : (
            <Link to="/activities" className="inline-flex items-center justify-center gap-1.5 border-b-2 border-[#41B99A] bg-white/50 text-sm font-black text-[#087C6E]">活動を見る<ChevronRight className="h-3 w-3" /></Link>
          )}
        </div>
      </header>

      <AnimatePresence>
        {isAuthenticated && menuOpen && (
          <>
            <motion.button
              type="button"
              aria-label="メニューを閉じる"
              className="fixed inset-0 z-[70] cursor-default bg-[#14201D]/35 backdrop-blur-[2px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuOpen(false)}
            />
            <motion.aside
              className="home-grid-surface fixed inset-y-0 right-0 z-[71] flex w-[min(82vw,320px)] flex-col border-l border-[#DDE5E1] bg-[#F7FAF8] p-5 shadow-2xl sm:p-7"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
            >
              <div className="flex items-center justify-between border-b border-[#E1E8E4] pb-5">
                <Link to="/" onClick={() => setMenuOpen(false)} className="flex items-center gap-1.5">
                  <img src="/ミルクティ-text.png" alt="福祉ボランティア部『ミルクティ』" className="h-10 w-auto object-contain" />
                  <img src="/logo.png" alt="" className="h-10 w-auto object-contain" />
                </Link>
                <button type="button" onClick={() => setMenuOpen(false)} aria-label="メニューを閉じる" title="メニューを閉じる" className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#F24735] bg-[#FFF0ED] text-[#F24735] shadow-sm transition hover:bg-[#F24735] hover:text-white"><X className="h-5 w-5" strokeWidth={2.5} /></button>
              </div>
              <div className="mt-5 border-b border-[#DDE5E1] pb-4">
                <p className="text-[13px] font-black text-[#18211F]">{currentUserName || 'Member'}</p>
                <p className="mt-1 text-[10px] font-black tracking-[0.16em] text-[#168F7F]">{currentRole && ['president', 'vice_president', 'executive'].includes(currentRole) ? 'ADMINISTRATOR ACCESS' : 'MEMBER ACCESS'}</p>
              </div>
              <nav className="mt-3 flex flex-col gap-1">
                {links.map((item) => {
                  const Icon = item.icon;
                  return <Link key={item.path} to={item.path} onClick={() => setMenuOpen(false)} className="group flex items-center justify-between rounded-2xl border border-transparent px-3 py-3 text-[13px] font-bold text-[#68736E] transition hover:border-[#DDE5E1] hover:bg-white"><span className="flex items-center gap-3"><Icon className="h-5 w-5 text-[#168F7F]" />{item.label}</span><ChevronRight className="h-4 w-4 text-[#8D9892] transition group-hover:translate-x-1" /></Link>;
                })}
                <button type="button" onClick={() => { setMenuOpen(false); onContact(); }} className="group flex items-center justify-between rounded-2xl border border-transparent px-3 py-3 text-left text-[13px] font-bold text-[#68736E] transition hover:border-[#DDE5E1] hover:bg-white"><span className="flex items-center gap-3"><MessageCircle className="h-5 w-5 text-[#168F7F]" />お問い合わせ</span><ChevronRight className="h-4 w-4 text-[#8D9892] transition group-hover:translate-x-1" /></button>
              </nav>
              <div className="mt-auto border-t border-[#E1E8E4] pt-5">
                <button type="button" onClick={onLogout} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[#DDE5E1] bg-white text-sm font-black text-[#5F6B65] transition hover:border-[#F24735] hover:text-[#F24735]"><LogOut className="h-4 w-4" />ログアウト</button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export const AppLayout = () => {
  const { fetchAcademicYears } = useAppStore();
  const { currentRole, currentUser, session, signOut } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [memberMenuOpen, setMemberMenuOpen] = useState(false);

  useEffect(() => {
    fetchAcademicYears();
  }, [fetchAcademicYears]);

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const isLoginPage = location.pathname === '/login';
  const isHomePage = location.pathname === '/';

  const navItems = [
    ...(currentUser ? [
      { path: '/activities', label: '活動', icon: Activity },
      { path: '/surveys', label: 'フォーム', icon: ClipboardList },
      { path: '/profile', label: 'マイページ', icon: User }
    ] : []),
    ...(currentRole && ['president', 'vice_president', 'executive'].includes(currentRole)
      ? [{ path: '/admin', label: '管理', icon: ShieldCheck }]
      : []),
  ];



  return (
    <div className="min-h-screen bg-brand-stone-50 font-sans selection:bg-brand-emerald-500/30">
      {!isLoginPage && (isHomePage ? (
        <HomeNavigation
          isAuthenticated={!!session}
          currentRole={currentRole}
          currentUserName={currentUser?.full_name || null}
          onContact={() => setInquiryOpen(true)}
          onLogout={handleLogout}
        />
      ) : (
        <header className="home-grid-surface sticky top-0 z-50 border-b border-[#DDE5E1] bg-[#F7FAF8]/90 backdrop-blur-xl shadow-[0_2px_15px_-3px_rgba(0,0,0,0.07)] transition-all duration-300">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-[4rem] sm:h-[4.5rem] flex items-center justify-between gap-2">
            <div className="flex md:flex-1 items-center justify-start h-full shrink-0">
              <Link to="/" className="flex items-center gap-1 group transition-all duration-500 hover:brightness-110 h-full">
                <div className="flex h-[62.5%] transition-transform duration-500 group-hover:translate-x-3 sm:h-[75%]">
                  <img src="/ミルクティ-text.png" alt="福祉ボランティア部『ミルクティ』" className="h-full w-auto object-contain" />
                </div>
                <div className="relative flex h-[62.5%] w-8 items-center justify-center overflow-hidden transition-all duration-500 group-hover:scale-105 group-hover:rotate-3 sm:h-[75%] sm:w-20">
                  <img src="/logo.png" alt="" className="relative z-10 h-full w-auto object-contain" />
                </div>
              </Link>
            </div>





            <div className="flex flex-1 items-center justify-end gap-2 sm:gap-3 h-full">
              {(!currentRole || !['president', 'vice_president', 'executive'].includes(currentRole)) && (
                <button onClick={() => setInquiryOpen(true)}
                  className="group hidden items-center gap-2 rounded-full border border-[#F24735]/20 bg-white px-4 py-2.5 text-[11px] font-black uppercase tracking-widest text-[#F24735] shadow-sm transition-all duration-500 hover:bg-[#F24735] hover:text-white hover:shadow-[0_4px_15px_rgba(242,71,53,0.25)] sm:flex lg:px-5">
                  <MessageCircle className="h-4 w-4" /><span className="hidden lg:inline">お問い合わせ</span>
                </button>
              )}
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Instagram ミルクティ"
                className="hidden h-10 w-10 items-center justify-center rounded-full border border-brand-stone-200 bg-white text-brand-stone-600 transition-colors hover:border-[#D62976] hover:text-[#D62976] sm:flex">
                <InstagramMark className="h-5 w-5" />
              </a>
              {session ? (
                <button onClick={() => setMemberMenuOpen(true)} aria-label="メニューを開く" title="Menu"
                  className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#F24735] bg-[#FFF0ED] text-[#F24735] shadow-sm transition-all duration-300 hover:bg-[#F24735] hover:text-white sm:h-11 sm:w-11">
                  <Menu className="h-5 w-5" strokeWidth={2.5} />
                </button>
              ) : (
                <Link to="/login" className="group flex items-center gap-2 rounded-full border border-[#168F7F]/20 bg-white px-4 py-2 text-[11px] font-black uppercase tracking-widest text-[#168F7F] shadow-sm transition-all duration-500 hover:bg-[#168F7F] hover:text-white hover:shadow-[0_4px_15px_rgba(22,143,127,0.22)] sm:px-6 sm:py-2.5">
                  <LogIn className="h-4 w-4" /><span>Login</span>
                </Link>
              )}
            </div>
          </div>
        </header>
      ))}

      {!isHomePage && !!session && (
        <AnimatePresence>
          {memberMenuOpen && (
            <>
              <motion.button
                type="button"
                aria-label="メニューを閉じる"
                className="fixed inset-0 z-[70] cursor-default bg-[#14201D]/35 backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMemberMenuOpen(false)}
              />
              <motion.aside
                className="home-grid-surface fixed inset-y-0 right-0 z-[71] flex w-[min(82vw,320px)] flex-col border-l border-[#DDE5E1] bg-[#F7FAF8] p-5 shadow-2xl sm:p-7"
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ duration: 0.24, ease: 'easeOut' }}
              >
                <div className="flex items-center justify-between border-b border-[#DDE5E1] pb-4">
                  <Link to="/" onClick={() => setMemberMenuOpen(false)} className="flex items-center gap-1.5">
                    <img src="/ミルクティ-text.png" alt="福祉ボランティア部『ミルクティ』" className="h-10 w-auto object-contain" />
                    <img src="/logo.png" alt="" className="h-10 w-auto object-contain" />
                  </Link>
                  <button type="button" onClick={() => setMemberMenuOpen(false)} aria-label="メニューを閉じる" title="メニューを閉じる" className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#F24735] bg-[#FFF0ED] text-[#F24735] shadow-sm transition hover:bg-[#F24735] hover:text-white">
                    <X className="h-5 w-5" strokeWidth={2.5} />
                  </button>
                </div>

                <div className="border-b border-[#DDE5E1] py-4">
                  <p className="text-[13px] font-black text-[#18211F]">{currentUser?.full_name || 'Member'}</p>
                  <p className="mt-1 text-[10px] font-black tracking-[0.16em] text-[#168F7F]">
                    {currentRole && ['president', 'vice_president', 'executive'].includes(currentRole) ? 'ADMINISTRATOR ACCESS' : 'MEMBER ACCESS'}
                  </p>
                </div>

                <nav className="mt-3 flex flex-col gap-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setMemberMenuOpen(false)}
                        className={`group flex min-h-11 items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-bold transition ${isActive ? 'bg-[#F24735] text-white shadow-[0_8px_18px_rgba(242,71,53,0.18)]' : 'text-[#68736E] hover:bg-white'}`}
                      >
                        <span className="flex items-center gap-3"><Icon className={`h-[18px] w-[18px] ${isActive ? 'text-white' : 'text-[#168F7F]'}`} />{item.label}</span>
                        <ChevronRight className="h-4 w-4 opacity-60" />
                      </Link>
                    );
                  })}
                  <button type="button" onClick={() => { setMemberMenuOpen(false); setInquiryOpen(true); }} className="group flex min-h-11 items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13px] font-bold text-[#68736E] transition hover:bg-white">
                    <span className="flex items-center gap-3"><MessageCircle className="h-[18px] w-[18px] text-[#168F7F]" />お問い合わせ</span>
                    <ChevronRight className="h-4 w-4 opacity-60" />
                  </button>
                </nav>

                <div className="mt-auto border-t border-[#DDE5E1] pt-4">
                  <button type="button" onClick={handleLogout} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#F24735]/25 bg-white/80 text-[13px] font-bold text-[#F24735] transition hover:bg-[#FFF0ED]">
                    <LogOut className="h-4 w-4" />ログアウト
                  </button>
                </div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>
      )}

      <main>
        <Outlet />
      </main>
      <InquiryModal isOpen={inquiryOpen} onClose={() => setInquiryOpen(false)} />
    </div>
  );
};
