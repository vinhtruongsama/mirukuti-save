import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ClipboardList,
  Compass,
  Sparkles,
  Loader2,
  X,
  Shield,
  Crown,
  Menu,
  Hash,
  GraduationCap,
  Heart,
  Globe,
  Mail,
  Phone,
  MessageCircle,
  ArrowRight,
  ChevronDown,
  UserRound
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';
import { format } from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { SurveyResponse as SurveyResponseType } from '../types/survey';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex items-center gap-4">
      <div className="w-1.5 h-9 sm:h-12 rounded-full bg-gradient-to-b from-[#F24735] to-[#168F7F]" />
      <div>
        <h4 className="text-[20px] sm:text-[28px] font-black tracking-tighter text-stone-900">{title}</h4>
        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-stone-400">{subtitle}</p>
      </div>
    </div>
  );
}

export default function Profile() {
  const { currentUser, currentRole } = useAuthStore();
  const { selectedYear } = useAppStore();
  const [isSidebarVisible, setIsSidebarVisible] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const activeRecordTab = searchParams.get('records') === 'forms'
    ? 'forms'
    : searchParams.get('records') === 'info'
      ? 'info'
      : 'activities';
  const setActiveRecordTab = (tab: 'activities' | 'forms' | 'info') => {
    const nextParams = new URLSearchParams(searchParams);
    if (tab === 'activities') nextParams.delete('records');
    else nextParams.set('records', tab);
    setSearchParams(nextParams, { replace: true });
  };
  const [expandedRecordId, setExpandedRecordId] = useState<string | null>(null);

  const { data: profileData, isLoading: isProfileLoading } = useQuery({
    queryKey: ['profile', currentUser?.id, selectedYear?.id],
    queryFn: async () => {
      if (!currentUser || !selectedYear) return null;
      const { data: user, error } = await supabase
        .from('users')
        .select('*, club_memberships(*)')
        .eq('id', currentUser.id)
        .eq('club_memberships.academic_year_id', selectedYear.id)
        .single();
      if (error) throw error;
      return user;
    },
    enabled: !!currentUser && !!selectedYear,
  });

  const activeMembership = profileData?.club_memberships?.[0] || null;

  const { data: appSettings } = useQuery({
    queryKey: ['app-settings'],
    queryFn: async () => {
      const { data, error } = await supabase.from('app_settings').select('*');
      if (error) throw error;
      return data.reduce((acc: any, curr) => {
        acc[curr.key] = curr.value;
        return acc;
      }, {});
    }
  });

  const isAdmin = currentRole && ['president', 'vice_president', 'executive'].includes(currentRole);
  const isFullDisclosure = isAdmin || appSettings?.allow_profile_edit === true;

  const { data: historyData = [], isLoading: isHistoryLoading } = useQuery({
    queryKey: ['user-history', currentUser?.id, selectedYear?.id],
    queryFn: async () => {
      if (!currentUser || !selectedYear) return [];
      const { data, error } = await supabase
        .from('registrations')
        .select('*, activities!inner(*), attendance_records(*)')
        .eq('user_id', currentUser.id)
        .eq('activities.academic_year_id', selectedYear.id);
      if (error) throw error;
      return (data || []).sort((a: any, b: any) => new Date(b.activities.date).getTime() - new Date(a.activities.date).getTime());
    }
  });

  const { data: answeredSurveys = [], isLoading: isSurveyHistoryLoading } = useQuery({
    queryKey: ['user-survey-history', currentUser?.id, selectedYear?.id],
    queryFn: async () => {
      if (!currentUser || !selectedYear) return [];
      const { data, error } = await supabase
        .from('survey_responses')
        .select(`
          id,
          survey_id,
          user_id,
          submitted_at,
          updated_at,
          surveys!inner(
            id,
            title,
            description,
            status,
            response_mode,
            academic_year_id,
            activities(id, title, date, location)
          )
        `)
        .eq('user_id', currentUser.id)
        .eq('surveys.academic_year_id', selectedYear.id)
        .order('updated_at', { ascending: false });
      if (error) throw error;
      return (data || []) as Array<SurveyResponseType & { surveys?: any }>;
    },
    enabled: !!currentUser && !!selectedYear,
  });

  const { data: attendanceStats } = useQuery({
    queryKey: ['attendance-stats', currentUser?.id, selectedYear?.id],
    queryFn: async () => {
      if (!currentUser || !selectedYear) return { internal_count: 0, external_count: 0 };
      const { data, error } = await supabase.rpc('get_user_attendance_stats', {
        user_uuid: currentUser.id,
        academic_year_uuid: selectedYear.id
      });
      if (error) throw error;
      return data?.[0] || { internal_count: 0, external_count: 0 };
    },
    enabled: !!currentUser && !!selectedYear
  });

  if (isProfileLoading) {
    return (
      <div className="home-grid-surface h-[calc(100vh-4rem)] sm:h-[calc(100vh-4.5rem)] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#168F7F] animate-spin" />
      </div>
    );
  }

  if (!profileData) return null;

  const InfoRow = ({ label, value, icon: Icon, color, isVertical }: any) => (
    <div className={cn(
      'group flex py-2.5 border-b border-stone-50 transition-colors gap-2 overflow-visible',
      isVertical ? 'flex-col items-start' : 'items-center'
    )}>
      <div className="flex items-center gap-2.5 shrink-0 min-w-[90px]">
        <div className={`p-1.5 rounded-lg ${color} bg-opacity-10 text-opacity-100`}>
          <Icon className={`w-3.5 h-3.5 ${color.replace('bg-', 'text-')}`} />
        </div>
        <label className="text-[16px] font-bold text-stone-700 uppercase tracking-[0.05em] font-sans">{label}</label>
      </div>
      <div className="flex items-center gap-2 text-stone-900 w-full">
        {!isVertical && <span className="text-stone-600 font-black">:</span>}
        <span className={cn(
          'text-[16px] font-black tracking-tight font-sans break-all',
          label === 'LINE' ? 'text-[#06C755]' : 'text-stone-900',
          isVertical ? 'pl-9 text-[15px] opacity-80' : ''
        )}>
          {(value && value.toString().trim() !== '' && value !== 'null') ? value : '無'}
        </span>
      </div>
    </div>
  );

  return (
    <div className="home-grid-surface h-[calc(100vh-4rem)] sm:h-[calc(100vh-4.5rem)] overflow-hidden relative font-sans text-stone-900">
      {isSidebarVisible && (
        <div
          onClick={() => setIsSidebarVisible(false)}
          className="lg:hidden fixed inset-0 bg-[#168F7F]/15 z-[40]"
        />
      )}

      <div className="h-full flex relative overflow-hidden">
        <aside
          className={`bg-white border-r border-stone-100 flex flex-col z-[50] shrink-0 overflow-hidden relative shadow-2xl lg:shadow-none transition-all duration-300 ${
            isSidebarVisible
              ? 'w-full lg:w-[440px] fixed lg:relative inset-y-0 left-0 max-w-[440px]'
              : 'w-0 fixed lg:w-0 lg:relative'
          }`}
        >
          <button
            onClick={() => setIsSidebarVisible(false)}
            className="absolute top-4 right-4 w-12 h-12 bg-white hover:bg-rose-50 text-stone-400 hover:text-rose-500 rounded-2xl flex items-center justify-center shadow-sm border border-stone-100 transition-colors active:scale-95 z-50"
          >
            <X className="w-6 h-6" strokeWidth={2.5} />
          </button>

          <div className="flex-1 flex flex-col p-8 lg:p-12 overflow-y-auto scrollbar-none">
            <div className="flex flex-col items-center mb-12">
              <div className="relative mb-6">
                <div className="w-24 h-24 rounded-[2.5rem] bg-gradient-to-br from-[#F24735] to-[#168F7F] flex items-center justify-center text-white shadow-2xl shadow-emerald-100">
                  <span className="text-3xl font-black">{profileData.full_name[0]}</span>
                </div>
                {activeMembership?.role === 'admin' && (
                  <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-amber-400 rounded-2xl flex items-center justify-center border-4 border-white shadow-lg">
                    <Crown className="w-5 h-5 text-white fill-white/20" />
                  </div>
                )}
              </div>
              <h2 className="text-[32px] font-black tracking-tighter leading-tight font-serif mb-2 text-center">
                {profileData.full_name}
              </h2>
              <p className="text-[12px] font-black text-[#168F7F] tracking-[0.4em] uppercase opacity-80 text-center">
                {profileData.full_name_kana}
              </p>
            </div>

            {isFullDisclosure && (
              <div className="grid grid-cols-2 gap-4 mb-12">
                <div className="bg-[#EAF6F2]/70 border border-[#168F7F]/15 rounded-[2rem] p-5 flex flex-col items-center gap-2 transition-colors hover:bg-[#EAF6F2] group">
                  <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center text-[#168F7F]">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="text-center">
                    <p className="text-[22px] font-black text-[#087C6E] leading-none">{attendanceStats?.internal_count || 0}</p>
                    <p className="text-[11px] font-black text-[#168F7F] mt-2 uppercase tracking-widest text-[10px]">学内活動</p>
                  </div>
                </div>
                <div className="bg-orange-50/50 border border-orange-100/50 rounded-[2rem] p-5 flex flex-col items-center gap-2 transition-colors hover:bg-orange-100/20 group">
                  <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center text-orange-500">
                    <Compass className="w-5 h-5" />
                  </div>
                  <div className="text-center">
                    <p className="text-[22px] font-black text-orange-900 leading-none">{attendanceStats?.external_count || 0}</p>
                    <p className="text-[11px] font-black text-orange-400 mt-2 uppercase tracking-widest text-[10px]">学外活動</p>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-10">
              <div className="flex items-center gap-1 pb-2 border-b border-stone-100">
                <Shield className="w-4 h-4 text-[#168F7F]" />
                <span className="text-[16px] font-black text-stone-900 uppercase tracking-[0.2em] font-serif">基本情報</span>
              </div>

              <div className="flex flex-col gap-1">
                <InfoRow label="学籍番号" value={profileData.mssv} icon={Hash} color="bg-blue-500" />

                {isFullDisclosure && (
                  <>
                    <InfoRow
                      label="性別"
                      value={profileData.gender === 'Male' ? '男性' : profileData.gender === 'Female' ? '女性' : 'その他'}
                      icon={Heart}
                      color="bg-rose-500"
                    />
                    <InfoRow
                      label="学年"
                      value={activeMembership?.university_year === 0 ? '卒業生' : (activeMembership?.university_year ? `${activeMembership.university_year}年` : '無')}
                      icon={GraduationCap}
                      color="bg-purple-500"
                    />
                    <InfoRow
                      label="国籍"
                      value={profileData.nationality}
                      icon={Globe}
                      color="bg-emerald-500"
                    />
                  </>
                )}
              </div>

              {isFullDisclosure && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="space-y-6 overflow-hidden"
                >
                  <div className="flex items-center gap-3 pt-6 pb-2 border-b border-stone-100">
                    <Mail className="w-4 h-4 text-[#168F7F]" />
                    <span className="text-[16px] font-black text-stone-900 uppercase tracking-[0.2em] font-serif">連絡先</span>
                  </div>

                  <div className="space-y-6">
                    <InfoRow label="連絡用メール" value={profileData.email} icon={Mail} color="bg-rose-500" isVertical={true} />
                    <InfoRow label="大学メール" value={profileData.university_email} icon={Mail} color="bg-[#168F7F]" isVertical={true} />
                    <InfoRow label="電話番号" value={profileData.phone} icon={Phone} color="bg-stone-600" />
                    <InfoRow label="LINE" value={profileData.line_nickname ? `@${profileData.line_nickname}` : null} icon={MessageCircle} color="bg-[#06C755]" />
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        </aside>

        <main className="flex-1 flex flex-col bg-transparent relative overflow-hidden">
          <header className="px-4 pt-4 pb-0 sm:px-8 sm:py-10 lg:px-16 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6 shrink-0 z-10 sm:border-b sm:border-[#DDE5E1] sm:bg-white sm:shadow-sm">
            <div className="relative flex min-h-[38px] items-center pl-3 md:hidden">
              <div className="absolute left-0 top-1/2 h-7 w-1 -translate-y-1/2 rounded-full bg-gradient-to-b from-[#F24735] to-[#168F7F]" />
              <h1 className="px-3 text-2xl font-black tracking-tighter leading-tight text-stone-900">マイページ</h1>
            </div>

            <div className="hidden items-center gap-4 md:flex">
              <button
                type="button"
                onClick={() => setIsSidebarVisible(true)}
                className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#F24735]/20 bg-[#FFF0ED] text-[#F24735] shadow-sm transition active:scale-95 hover:bg-[#FFE4DE]"
                aria-label="プロフィールメニューを開く"
              >
                <Menu className="h-5 w-5" />
              </button>
                <h1 className="text-[24px] lg:text-[36px] font-black tracking-tighter font-serif leading-none text-stone-900">マイページ</h1>
            </div>

            <div className="hidden items-center gap-4 bg-white p-2 pr-4 md:flex md:pr-6 rounded-[1.5rem] md:rounded-[2rem] border border-[#168F7F]/15 shadow-sm transition-all hover:shadow-md">
              <div className="w-10 h-10 bg-[#EAF6F2] rounded-full flex items-center justify-center text-[#168F7F] font-black text-[12px]">26</div>
              <div className="flex flex-col">
                <span className="text-[10px] font-black text-stone-300 uppercase tracking-widest">Academic Year</span>
                <span className="text-[14px] font-black text-[#087C6E]">{selectedYear?.name}</span>
              </div>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-16 py-4 sm:py-12 scrollbar-thin scrollbar-thumb-[#168F7F]/25">
            <div className="space-y-8">
              <div className="flex items-center gap-1 rounded-[2rem] bg-white/85 p-2 shadow-sm ring-1 ring-stone-100">
                <button
                  type="button"
                  onClick={() => setActiveRecordTab('activities')}
                  className={cn(
                    'category-menu inline-flex min-w-0 flex-1 h-11 items-center justify-center gap-1 rounded-[1.25rem] px-2 text-[12px] sm:px-3 sm:text-[13px] transition',
                    activeRecordTab === 'activities'
                      ? 'bg-[#F24735] text-white shadow-[0_10px_24px_rgba(242,71,53,0.18)]'
                      : 'text-stone-500 hover:bg-stone-50 hover:text-stone-900'
                  )}
                >
                  <Sparkles className="h-4 w-4 shrink-0" />
                  活動履歴
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRecordTab('forms')}
                  className={cn(
                    'category-menu inline-flex min-w-0 flex-1 h-11 items-center justify-center gap-1 rounded-[1.25rem] px-2 text-[12px] sm:px-3 sm:text-[13px] transition',
                    activeRecordTab === 'forms'
                      ? 'bg-[#168F7F] text-white shadow-[0_10px_24px_rgba(22,143,127,0.18)]'
                      : 'text-stone-500 hover:bg-stone-50 hover:text-stone-900'
                  )}
                >
                  <ClipboardList className="h-4 w-4 shrink-0" />
                  回答履歴
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRecordTab('info')}
                  className={cn(
                    'category-menu inline-flex min-w-0 flex-1 h-11 items-center justify-center gap-1 rounded-[1.25rem] px-2 text-[12px] sm:px-3 sm:text-[13px] transition',
                    activeRecordTab === 'info'
                      ? 'bg-[#168F7F] text-white shadow-[0_10px_24px_rgba(22,143,127,0.18)]'
                      : 'text-stone-500 hover:bg-stone-50 hover:text-stone-900'
                  )}
                >
                  <UserRound className="h-4 w-4 shrink-0" />
                  個人情報
                </button>
              </div>

              {activeRecordTab === 'activities' ? (
              <section className="space-y-5">
                <SectionTitle title="活動履歴" subtitle="Activity Records" />

                {isHistoryLoading ? (
                  <div className="h-40 flex items-center justify-center">
                    <Loader2 className="w-10 h-10 text-[#168F7F] animate-spin" />
                  </div>
                ) : historyData.length > 0 ? (
                  <div className="flex flex-col gap-3">
                    {historyData.map((reg: any) => {
                      const activity = reg.activities;
                      if (!activity) return null;
                      let status = reg.attendance_status;
                      if (reg.attendance_records && reg.attendance_records.length > 0) {
                        if (reg.attendance_records.some((record: any) => record.status === 'present')) status = 'present';
                        else if (reg.attendance_records.some((record: any) => record.status === 'excused_absence')) status = 'excused_absence';
                        else if (reg.attendance_records.some((record: any) => record.status === 'unexcused_absence')) status = 'unexcused_absence';
                      }
                      const statusStyle = status === 'present'
                        ? 'bg-[#E7F6F0] text-[#087C6E]'
                        : status === 'unexcused_absence'
                          ? 'bg-[#FFF0ED] text-[#D83F32]'
                          : 'bg-[#FFF6E5] text-[#A66A00]';
                      const statusLabel = status === 'present' ? '出席' : status === 'unexcused_absence' ? '欠席' : '確認中';

                      return (
                        <div
                          key={reg.id}
                          className="overflow-hidden rounded-2xl border border-[#DDE5E1] bg-white/95 shadow-[0_3px_12px_rgba(28,50,43,0.05)] transition-colors hover:border-[#168F7F]/30"
                        >
                          <div className="flex min-h-14 w-full min-w-0 items-center gap-3 px-3 py-2.5 sm:px-4"
                          >
                            <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-black ${statusStyle}`}>{statusLabel}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-black leading-5 text-[#18211F] sm:text-base">{activity.title}</span>
                              <span className="mt-0.5 block truncate text-xs font-medium text-[#78837E]">
                                {format(new Date(activity.date), 'yyyy.MM.dd')}{activity.location ? ` ・ ${activity.location}` : ''}
                              </span>
                            </span>
                            <Link
                              to={`/activities/${activity.id}`}
                              aria-label={`活動詳細を見る: ${activity.title}`}
                              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#087C6E] transition hover:bg-[#E7F6F0]"
                            >
                              <ArrowRight className="h-4 w-4" />
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center max-w-sm mx-auto p-8">
                    <div className="w-32 h-32 rounded-[3.5rem] bg-white shadow-xl flex items-center justify-center mb-10 group">
                      <Sparkles className="w-12 h-12 text-rose-500/20 group-hover:text-rose-500 transition-colors duration-700" />
                    </div>
                    <h4 className="text-[26px] font-black tracking-tight mb-4 uppercase leading-tight">一緒に新しい活動に<br />参加しましょう！</h4>
                    <p className="text-stone-400 font-bold text-[14px]">
                      イベントに参加すると、ここにあなたの素敵な活動記録が刻まれます。
                    </p>
                  </div>
                )}
              </section>
              ) : activeRecordTab === 'forms' ? (
              <section className="space-y-5">
                <SectionTitle title="回答したフォーム" subtitle="Answered Forms" />

                {isSurveyHistoryLoading ? (
                  <div className="h-40 flex items-center justify-center">
                    <Loader2 className="w-10 h-10 text-[#168F7F] animate-spin" />
                  </div>
                ) : answeredSurveys.length > 0 ? (
                  <div className="flex flex-col gap-3">
                    {answeredSurveys.map((response) => {
                      const survey = Array.isArray(response.surveys) ? response.surveys[0] : response.surveys;
                      const activity = survey?.activities ? (Array.isArray(survey.activities) ? survey.activities[0] : survey.activities) : null;
                      if (!survey) return null;
                      const recordKey = `survey-${response.id}`;
                      const isExpanded = expandedRecordId === recordKey;

                      return (
                        <div
                          key={response.id}
                          className="overflow-hidden rounded-2xl border border-[#DDE5E1] bg-white/95 shadow-[0_3px_12px_rgba(28,50,43,0.05)] transition-colors hover:border-[#F24735]/30"
                        >
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            aria-controls={`${recordKey}-details`}
                            onClick={() => setExpandedRecordId(isExpanded ? null : recordKey)}
                            className="flex min-h-14 w-full min-w-0 items-center gap-3 px-3 py-2.5 text-left sm:px-4"
                          >
                            <span className="shrink-0 rounded-xl bg-[#F2F4F3] px-2 py-2 text-[10px] font-black text-[#68736E] sm:px-2.5">
                              {format(new Date(response.updated_at || response.submitted_at), 'M/d')}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-black leading-5 text-[#18211F] sm:text-base">{survey.title}</span>
                              <span className="mt-0.5 block truncate text-xs font-medium text-[#78837E]">
                                回答済み{activity?.title ? ` ・ ${activity.title}` : ''}
                              </span>
                            </span>
                            <ChevronDown className={`h-4 w-4 shrink-0 text-[#78837E] transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                          </button>
                          {isExpanded && (
                            <div id={`${recordKey}-details`} className="space-y-3 border-t border-[#E8EEEB] bg-[#FBFCFB] px-4 py-3 text-sm text-[#68736E] sm:px-5">
                              {survey.description && <p className="whitespace-pre-line leading-relaxed">{survey.description}</p>}
                              {activity?.title && <p className="text-xs font-bold">関連活動：{activity.title}</p>}
                              <div className="flex items-center justify-between gap-3">
                                <span className="text-xs font-bold">回答日：{format(new Date(response.updated_at || response.submitted_at), 'yyyy.MM.dd')}</span>
                                <Link to={`/surveys/${survey.id}`} state={{ returnTo: '/profile?records=forms' }} className="inline-flex items-center gap-1.5 text-xs font-black text-[#087C6E] no-underline">
                                  フォームを確認 <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center max-w-sm mx-auto p-8">
                    <div className="w-32 h-32 rounded-[3.5rem] bg-white shadow-xl flex items-center justify-center mb-10 group">
                      <ClipboardList className="w-12 h-12 text-[#168F7F]/35 group-hover:text-[#F24735] transition-colors duration-700" />
                    </div>
                    <h4 className="text-[26px] font-black tracking-tight mb-4 uppercase leading-tight">まだフォーム回答が<br />ありません</h4>
                    <p className="text-stone-400 font-bold text-[14px]">
                      回答したフォームはここからいつでも確認できます。
                    </p>
                  </div>
                )}
              </section>
              ) : (
              <section className="space-y-5">
                <SectionTitle title="個人情報" subtitle="Personal Information" />

                <div className="rounded-[1.75rem] border border-[#DDE5E1] bg-white/95 p-4 shadow-[0_3px_12px_rgba(28,50,43,0.05)] sm:p-6">
                  <div className="mb-3 flex items-center gap-2 border-b border-[#E8EEEB] pb-3">
                    <UserRound className="h-4 w-4 text-[#168F7F]" />
                    <h3 className="text-base font-black text-stone-900">基本情報</h3>
                  </div>
                  <div className="flex flex-col">
                    <InfoRow label="氏名" value={profileData.full_name} icon={UserRound} color="bg-[#168F7F]" />
                    <InfoRow label="フリガナ" value={profileData.full_name_kana} icon={UserRound} color="bg-[#168F7F]" />
                    <InfoRow label="学籍番号" value={profileData.mssv} icon={Hash} color="bg-blue-500" />

                    {isFullDisclosure && (
                      <>
                        <InfoRow
                          label="性別"
                          value={profileData.gender === 'Male' ? '男性' : profileData.gender === 'Female' ? '女性' : 'その他'}
                          icon={Heart}
                          color="bg-rose-500"
                        />
                        <InfoRow
                          label="学年"
                          value={activeMembership?.university_year === 0 ? '卒業生' : (activeMembership?.university_year ? `${activeMembership.university_year}年` : '無')}
                          icon={GraduationCap}
                          color="bg-purple-500"
                        />
                        <InfoRow label="国籍" value={profileData.nationality} icon={Globe} color="bg-emerald-500" />
                      </>
                    )}
                  </div>

                  {isFullDisclosure && (
                    <div className="mt-5 border-t border-[#E8EEEB] pt-4">
                      <div className="mb-2 flex items-center gap-2">
                        <Mail className="h-4 w-4 text-[#168F7F]" />
                        <h3 className="text-base font-black text-stone-900">連絡先</h3>
                      </div>
                      <div className="flex flex-col">
                        <InfoRow label="連絡用メール" value={profileData.email} icon={Mail} color="bg-rose-500" isVertical={true} />
                        <InfoRow label="大学メール" value={profileData.university_email} icon={Mail} color="bg-[#168F7F]" isVertical={true} />
                        <InfoRow label="電話番号" value={profileData.phone} icon={Phone} color="bg-stone-600" />
                        <InfoRow label="LINE" value={profileData.line_nickname ? `@${profileData.line_nickname}` : null} icon={MessageCircle} color="bg-[#06C755]" />
                      </div>
                    </div>
                  )}
                </div>
              </section>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
