import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  MapPin,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { renderTextWithEmoji } from '../lib/renderTextWithEmoji';

type HomeActivity = {
  id: string;
  title: string;
  description: string | null;
  date: string;
  location: string | null;
  location_type: 'internal' | 'external' | null;
  cover_image_url: string | null;
  registered_count: number | null;
};

const INSTAGRAM_URL = 'https://www.instagram.com/umds_mirukuti/?hl=en';

const heroSlides = [
  { src: '/home-volunteer-race.webp', alt: 'マラソン大会でランナーを応援する多国籍の部員たち' },
  { src: '/home-volunteer-kids.webp', alt: '子ども向けイベントで一緒に遊ぶ部員たちと子ども' },
  { src: '/home-volunteer-festival.webp', alt: '学園祭の焼き鳥屋台で協力する留学生部員たち' },
];

const InstagramMark = ({ className = '' }: { className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="18" cy="6" r="1" fill="currentColor" stroke="none" />
  </svg>
);

const formatDate = (value: string) => new Intl.DateTimeFormat('ja-JP', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
}).format(new Date(value));

export default function Home() {
  const [selectedActivity, setSelectedActivity] = useState<HomeActivity | null>(null);
  const [selectedActivityImage, setSelectedActivityImage] = useState<string | null>(null);
  const [activeHero, setActiveHero] = useState(0);
  const [isActivityPaused, setIsActivityPaused] = useState(false);
  const activityTrackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveHero((current) => (current + 1) % heroSlides.length);
    }, 7200);
    return () => window.clearInterval(timer);
  }, []);

  const { data: activities = [], isLoading } = useQuery({
    queryKey: ['home-activities'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('activities')
        .select('id, title, description, date, location, location_type, cover_image_url, registered_count')
        .is('deleted_at', null)
        .neq('status', 'draft')
        .lt('date', new Date().toISOString())
        .order('date', { ascending: false })
        .limit(100);

      if (error) throw error;
      return ((data || []) as HomeActivity[]).filter((activity) => (activity.registered_count || 0) >= 5);
    },
  });

  const moveActivities = useCallback((direction: -1 | 1) => {
    const track = activityTrackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>('[data-activity-card]');
    const step = (card?.getBoundingClientRect().width || track.clientWidth * 0.9) + 16;
    track.scrollBy({ left: direction * step, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (activities.length < 2 || isActivityPaused) return;

    const timer = window.setInterval(() => {
      const track = activityTrackRef.current;
      if (!track) return;

      const maxScroll = track.scrollWidth - track.clientWidth;
      if (track.scrollLeft >= maxScroll - 8) {
        track.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        moveActivities(1);
      }
    }, 3500);

    return () => window.clearInterval(timer);
  }, [activities.length, isActivityPaused, moveActivities]);

  return (
    <div className="home-grid-surface min-h-screen overflow-hidden text-[#18211F]">
      <main>
        <section className="relative mx-auto grid max-w-[1780px] items-center gap-2 px-8 pb-7 pt-10 sm:gap-8 sm:px-8 sm:pb-10 sm:pt-8 lg:min-h-[760px] lg:grid-cols-[0.82fr_1.18fr] lg:gap-0 lg:px-16 lg:py-8">
          <div className="relative z-20 max-w-2xl lg:-translate-y-16">
            <p className="text-[clamp(1.8rem,3.7vw,3.75rem)] font-light leading-[1.08] tracking-[-0.045em] text-[#111817] lg:text-[3rem]">
              OUT IN KOBE,<br />TOGETHER
            </p>
            <h1 className="mt-3 text-lg font-black leading-snug tracking-tight text-[#14201D] sm:mt-6 sm:text-2xl lg:text-[1.8rem]">
              みんなで、神戸のまちへ。
            </h1>
            <p className="mt-2.5 max-w-xl text-sm font-medium leading-[1.7] text-[#4F5A56] sm:mt-5 sm:text-base sm:leading-8 lg:max-w-[22rem] lg:leading-6">
              ミルクティは、流通科学大学の福祉ボランティア部です。児童クラブで子どもたちと遊んだり、高齢者施設を訪ねたり、地域のお祭りや神戸マラソンのお手伝いをしたりしています。
            </p>
          </div>

          <div className="relative -mx-8 flex aspect-[1.35/1] w-[calc(100%+4rem)] max-w-[1060px] items-center justify-center overflow-visible sm:mx-auto sm:aspect-[1.45/1] sm:w-full lg:aspect-[1.58/1]">
            <div className="absolute inset-0 flex items-center justify-center">
              <AnimatePresence mode="wait" initial={false}>
                <motion.img
                  key={heroSlides[activeHero].src}
                  src={heroSlides[activeHero].src}
                  alt={heroSlides[activeHero].alt}
                  className="h-full w-full object-fill sm:h-[112%] sm:w-[112%] sm:object-contain"
                  initial={{ opacity: 0, x: 24, scale: 0.985 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -20, scale: 0.985 }}
                  transition={{ duration: 0.65, ease: 'easeInOut' }}
                />
              </AnimatePresence>
            </div>

            <div className="absolute bottom-[-1.4rem] left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 lg:bottom-[4%]">
              {heroSlides.map((slide, index) => (
                <button
                  key={slide.src}
                  type="button"
                  aria-label={`ヒーロー画像 ${index + 1} を表示`}
                  aria-pressed={activeHero === index}
                  onClick={() => setActiveHero(index)}
                  className={`h-2.5 rounded-full border border-[#18211F]/30 transition-all ${activeHero === index ? 'w-8 bg-[#F24735]' : 'w-2.5 bg-white/80 hover:bg-[#F27AB2]'}`}
                />
              ))}
            </div>

            <a href="#club-activities" aria-label="活動を見る" className="absolute bottom-[2%] right-[1%] z-20 hidden flex-col items-center gap-2 lg:flex">
              <span className="h-12 w-px bg-[#17211E]" />
              <span className="flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full border-2 border-dotted border-[#17211E]/30 bg-[#F7FAF8]/70 text-[#17211E]"><ArrowDown className="h-6 w-6" /></span>
            </a>
          </div>
        </section>

        <section id="club-activities" className="relative z-10 border-y border-white/80 bg-white/75 py-12 backdrop-blur-sm sm:py-20">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
            <div className="mb-8 flex items-end justify-between gap-5">
              <div>
                <p className="text-xs font-black tracking-[0.2em] text-[#F24735]">OUR ACTIVITIES</p>
                <h2 className="mt-2 text-3xl font-black tracking-tight text-[#15201D] sm:text-4xl">私たちが参加した活動</h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5B6561] sm:text-base">
                  ミルクティが参加した活動をご紹介します。画像を押すと添付画像を大きく表示できます。
                </p>
              </div>
              {activities.length > 1 && <div className="hidden shrink-0 gap-2 sm:flex">
                <button type="button" onClick={() => moveActivities(-1)} aria-label="前の活動を見る" className="flex h-11 w-11 items-center justify-center rounded-full border border-[#18211F]/25 bg-white transition hover:border-[#F24735] hover:text-[#F24735]"><ArrowLeft className="h-4 w-4" /></button>
                <button type="button" onClick={() => moveActivities(1)} aria-label="次の活動を見る" className="flex h-11 w-11 items-center justify-center rounded-full border border-[#18211F]/25 bg-white transition hover:border-[#F24735] hover:text-[#F24735]"><ArrowRight className="h-4 w-4" /></button>
              </div>}
            </div>

            {isLoading ? (
              <div className="flex gap-4 overflow-hidden">
                {[0, 1, 2].map((item) => <div key={item} className="h-48 min-w-[90vw] max-w-[430px] animate-pulse rounded-3xl bg-white sm:min-w-[350px]" />)}
              </div>
            ) : activities.length > 0 ? (
              <div
                ref={activityTrackRef}
                className="home-scrollbar-hidden flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3"
                onMouseEnter={() => setIsActivityPaused(true)}
                onMouseLeave={() => setIsActivityPaused(false)}
                onTouchStart={() => setIsActivityPaused(true)}
                onTouchEnd={() => setIsActivityPaused(false)}
              >
                {activities.map((activity, index) => {
                  return (
                    <article
                      key={activity.id}
                      data-activity-card
                      className="group w-[90vw] max-w-[430px] shrink-0 snap-start overflow-hidden rounded-[1.35rem] border border-[#DDE5E1] bg-white text-left shadow-[0_7px_24px_rgba(28,50,43,0.07)] transition hover:-translate-y-1 hover:border-[#41B99A]/70 hover:shadow-[0_18px_35px_rgba(28,50,43,0.12)] sm:w-[360px]"
                    >
                      <div className="flex items-start gap-3.5 p-4">
                        <button type="button" onClick={() => setSelectedActivity(activity)} className="min-w-0 flex-1 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168F7F]">
                          <span className="inline-flex rounded-md bg-[#F1F4F2] px-2 py-1 text-[11px] font-black text-[#58645F]">実施済み</span>
                          <h3 className="mt-2.5 line-clamp-3 text-base font-black leading-6 tracking-tight text-[#17211E]">{activity.title}</h3>
                          <p className="mt-1.5 line-clamp-2 text-sm leading-5 text-[#68736E]">{activity.description?.replace(/\s+/g, ' ').trim() || 'ミルクティの活動の様子をご紹介します。'}</p>
                        </button>
                        {activity.cover_image_url ? (
                          <button
                            type="button"
                            aria-label={`${activity.title}の画像を拡大`}
                            onClick={() => setSelectedActivityImage(activity.cover_image_url)}
                            className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168F7F]"
                          >
                            <img src={activity.cover_image_url} alt="" className="h-full w-full object-contain" />
                          </button>
                        ) : (
                          <button type="button" onClick={() => setSelectedActivity(activity)} aria-label={`${activity.title}の詳細を見る`} className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
                            <img src="/logo-hey.png" alt="" className={`h-16 w-16 object-contain activity-emoji ${index % 2 ? 'delay-150' : ''}`} />
                          </button>
                        )}
                      </div>
                      <button type="button" onClick={() => setSelectedActivity(activity)} aria-label={`${activity.title}の詳細を見る`} className="block w-full border-t border-[#EEF2F0] px-4 py-3.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#168F7F]">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-bold text-[#65716C]">
                          <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-[#F24735]" />{formatDate(activity.date)}</span>
                          <span className="rounded-full bg-[#F2F5F3] px-2.5 py-1 text-[#4E5B55]">{activity.location_type === 'external' ? '学外' : '学内'}</span>
                        </div>
                        <div className="mt-2 flex items-end justify-between gap-3">
                          {activity.location ? <p className="flex min-w-0 items-center gap-1.5 text-xs font-bold text-[#56615D]"><MapPin className="h-3.5 w-3.5 shrink-0 text-[#168F7F]" /><span className="truncate">{activity.location}</span></p> : <span />}
                          <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-black text-[#F24735]">内容を見る <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></span>
                        </div>
                      </button>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-3xl border border-dashed border-[#B8C9C1] bg-white/75 px-6 py-16 text-center">
                <img src="/logo-hey.png" alt="" className="mx-auto h-24 w-24 object-contain" />
                <p className="mt-3 text-lg font-black text-[#26332E]">活動記録を準備中です</p>
                <p className="mt-2 text-sm text-[#69756F]">開催済みで参加者が5名以上の活動が表示されます。</p>
              </div>
            )}
            {activities.length > 1 && <div className="mt-6 flex items-center justify-between gap-4 sm:hidden">
              <span className="text-xs font-bold text-[#78837E]">横にスワイプして活動を見る</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => moveActivities(-1)} aria-label="前の活動を見る" className="flex h-10 w-10 items-center justify-center rounded-full border border-[#18211F]/25 bg-white"><ArrowLeft className="h-4 w-4" /></button>
                <button type="button" onClick={() => moveActivities(1)} aria-label="次の活動を見る" className="flex h-10 w-10 items-center justify-center rounded-full border border-[#18211F]/25 bg-white"><ArrowRight className="h-4 w-4" /></button>
              </div>
            </div>}
          </div>
        </section>

        <section className="mx-auto grid max-w-[1440px] gap-6 px-4 py-12 sm:gap-8 sm:px-8 sm:py-20 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:px-12">
          <div className="max-w-xl">
            <p className="text-xs font-black tracking-[0.2em] text-[#168F7F]">WHAT IS MIRUKUTI?</p>
            <h2 className="mt-2.5 text-[1.9rem] font-black leading-tight tracking-tight text-[#15201D] sm:mt-3 sm:text-4xl">小さな一歩から、<br />人と地域の輪を広げよう。</h2>
            <p className="mt-5 text-sm leading-8 text-[#5B6561] sm:text-base">
              初めてのボランティアも、仲間との新しい活動も。ミルクティでは、一人ひとりのペースを大切にしながら、地域に寄り添う活動に取り組んでいます。
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { number: '01', title: '活動を知る', description: '活動レポートから、ミルクティの取り組みを見てみましょう。', color: 'bg-[#F24735]' },
              { number: '02', title: '仲間とつながる', description: 'メンバーの方はログインして、活動やフォームを確認できます。', color: 'bg-[#F39200]' },
              { number: '03', title: '一緒に参加する', description: '募集中の活動を選んで、参加の一歩を踏み出しましょう。', color: 'bg-[#35A8B8]' },
            ].map((step) => (
              <article key={step.number} className={`min-h-48 rounded-[1.25rem] p-5 text-white shadow-[0_7px_20px_rgba(28,50,43,0.12)] sm:min-h-0 sm:p-6 ${step.color}`}>
                <span className="inline-flex h-9 min-w-9 items-center justify-center rounded-full border border-white/45 bg-white/10 px-2 text-xs font-black text-white">{step.number}</span>
                <h3 className="mt-4 text-lg font-black text-white">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-white/95">{step.description}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="border-t border-[#DDE5E1] bg-white/80 px-5 py-8 backdrop-blur sm:px-8 lg:px-12">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <img src="/ミルクティ-text.png" alt="福祉ボランティア部『ミルクティ』" className="h-12 w-auto object-contain" />
              <img src="/logo.png" alt="" className="h-12 w-auto object-contain" />
              <span className="ml-2 text-xs font-medium text-[#78837E]">流通科学大学</span>
            </div>
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-black text-[#D94873] transition hover:text-[#A92D55]">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-[#FEDA75] via-[#D62976] to-[#4F5BD5] text-white"><InstagramMark className="h-4 w-4" /></span>
              Instagram @umds_mirukuti
            </a>
          </div>
        </footer>
      </main>

      <AnimatePresence>
        {selectedActivityImage && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="活動の添付画像"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#111817]/90 p-3 sm:p-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedActivityImage(null)}
          >
            <button type="button" onClick={() => setSelectedActivityImage(null)} aria-label="画像を閉じる" className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-[#17211E] shadow-lg sm:right-6 sm:top-6"><X className="h-5 w-5" /></button>
            <motion.img
              src={selectedActivityImage}
              alt="活動の添付画像 全体"
              className="max-h-[94vh] max-w-[96vw] object-contain"
              initial={{ scale: 0.96 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.97 }}
              onClick={(event) => event.stopPropagation()}
            />
          </motion.div>
        )}
        {selectedActivity && (
          <motion.div
            className="fixed inset-0 z-[80] flex items-end justify-center bg-[#14201D]/55 p-0 backdrop-blur-sm sm:items-center sm:p-5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedActivity(null)}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-labelledby="home-activity-title"
              className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[1.75rem] bg-white shadow-2xl sm:rounded-[1.75rem]"
              initial={{ y: 28, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 18, opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              onClick={(event) => event.stopPropagation()}
            >
              <button type="button" onClick={() => setSelectedActivity(null)} aria-label="閉じる" className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#26332E] shadow-sm transition hover:bg-white"><X className="h-5 w-5" /></button>
              <div className="flex h-[min(55vh,24rem)] items-center justify-center bg-white sm:h-[min(60vh,30rem)]">
                {selectedActivity.cover_image_url ? (
                  <button type="button" onClick={() => setSelectedActivityImage(selectedActivity.cover_image_url)} aria-label="添付画像を拡大" className="flex h-full w-full items-center justify-center">
                    <img src={selectedActivity.cover_image_url} alt="活動の添付画像" className="max-h-full max-w-full object-contain" />
                  </button>
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-white"><img src="/logo-sitdown.png" alt="" className="h-40 w-40 object-contain" /></div>
                )}
              </div>
              <div className="p-5 sm:p-8">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#63706A]">
                  <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-[#F24735]" />{formatDate(selectedActivity.date)}</span>
                  {selectedActivity.location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-[#168F7F]" />{selectedActivity.location}</span>}
                  <span className="rounded-full bg-[#F2F4F3] px-3 py-1 text-[#68736E]">実施済み</span>
                </div>
                <h2 id="home-activity-title" className="mt-4 text-2xl font-black leading-tight tracking-tight text-[#17211E] sm:text-3xl">{selectedActivity.title}</h2>
                <div className="mt-5 whitespace-pre-wrap text-sm leading-7 text-[#58645E] sm:text-base">
                  {renderTextWithEmoji(selectedActivity.description || '活動の詳細情報はありません。')}
                </div>
                <div className="mt-7 border-t border-[#E2E9E5] pt-5">
                  <p className="text-sm font-bold text-[#7A8580]">開催が終了した活動の記録です。</p>
                </div>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
