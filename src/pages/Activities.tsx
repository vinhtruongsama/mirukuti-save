import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { Search, Calendar, MapPin, Users, Info, ArrowRight, X, Clock, AlertCircle, Loader2, CheckCircle2, ClipboardList, Sparkles, LayoutGrid, List } from 'lucide-react';
import { format, isPast } from 'date-fns';
import { ja as jaLocale } from 'date-fns/locale';
import * as Dialog from '@radix-ui/react-dialog';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';
import type { Survey, SurveyResponse as SurveySubmission } from '../types/survey';
import {
  getActivityRegistrationQuestions,
  isActivityAnswerComplete,
} from '../lib/activityRegistrationQuestions';
import { isSurveyEligibleForMembership } from '../lib/surveys';
import { cn } from '../lib/utils';
import { renderTextWithEmoji } from '../lib/renderTextWithEmoji';

export default function Activities() {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, memberships } = useAuthStore();
  const { selectedYear } = useAppStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<'ALL' | 'OPEN' | 'CLOSED'>('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedActivity, setSelectedActivity] = useState<any | null>(null);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [selectedSessions, setSelectedSessions] = useState<number[]>([]);
  const [registrationAnswers, setRegistrationAnswers] = useState<Record<string, string | string[]>>({});
  const [showScheduleWarning, setShowScheduleWarning] = useState(false);
  const [showQuestionWarning, setShowQuestionWarning] = useState(false);
  const [isSurveyCenterOpen, setIsSurveyCenterOpen] = useState(false);
  const openSurvey = (surveyId: string) => {
    const returnTo = `${location.pathname}${location.search}${location.hash}`;
    navigate(`/surveys/${surveyId}`, { state: { returnTo } });
  };

  const toggleSession = (idx: number) => {
    setSelectedSessions(prev =>
      prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]
    );
  };

  // Reset warning when user starts selecting
  useEffect(() => {
    if (selectedSessions.length > 0) setShowScheduleWarning(false);
  }, [selectedSessions]);

  useEffect(() => {
    setRegistrationAnswers({});
    setShowScheduleWarning(false);
    setShowQuestionWarning(false);
    setIsConfirmed(false);
  }, [selectedActivity?.id]);

  useEffect(() => {
    if (!selectedActivity) return;
    const questions = getActivityRegistrationQuestions(selectedActivity);
    const allAnswered = questions.every((question: any, idx: number) => isActivityAnswerComplete(question, registrationAnswers[String(idx)]));
    if (allAnswered) setShowQuestionWarning(false);
  }, [registrationAnswers, selectedActivity]);

  const queryClient = useQueryClient();
  const { data: activities = [], isLoading } = useQuery({
    queryKey: ['activities', selectedYear?.id],
    queryFn: async () => {
      if (!selectedYear) return [];

      // 1. Fetch activities (Basic info + metadata)
      const { data: acts, error: actError } = await supabase
        .from('activities')
        .select('*')
        .eq('academic_year_id', selectedYear.id)
        .is('deleted_at', null)
        .order('is_pinned', { ascending: false })
        .order('pinned_at', { ascending: false })
        .order('created_at', { ascending: false });

      if (actError) throw actError;

      // 2. Fetch REAL occupancy counts (bypassing RLS via RPC)
      const { data: occupancyData, error: occError } = await supabase
        .rpc('get_all_session_occupancy', { target_year_id: selectedYear.id });

      if (occError) {
        console.error('Occupancy fetch error:', occError);
      }

      // 3. Merge occupancy data into activities
      return (acts || []).map(act => {
        const occMatch = occupancyData?.find((o: any) => o.activity_id === act.id);
        return {
          ...act,
          sessionCounts: occMatch?.occupancy || {}
        };
      });
    },
    enabled: !!selectedYear,
  });

  // --- REGISTRATION STATUS (User Specific) ---
  const { data: userRegMap = {} as Record<string, any[]> } = useQuery({
    queryKey: ['user-registrations', currentUser?.id, selectedYear?.id],
    queryFn: async () => {
      if (!currentUser || !selectedYear) return {};
      const { data, error } = await supabase
        .from('registrations')
        .select('activity_id, selected_sessions')
        .eq('user_id', currentUser.id);

      if (error) throw error;
      return data.reduce((acc, r) => ({ ...acc, [r.activity_id]: r.selected_sessions }), {});
    },
    enabled: !!currentUser && !!selectedYear,
  });

  const userRegistrations = Object.keys(userRegMap);
  const currentMembership = useMemo(
    () => memberships.find((membership) => membership.academic_year_id === selectedYear?.id) || null,
    [memberships, selectedYear?.id]
  );

  const { data: openSurveys = [] } = useQuery({
    queryKey: ['activity-surveys', selectedYear?.id, userRegistrations.join(',')],
    queryFn: async () => {
      if (!selectedYear) return [];
      const { data, error } = await supabase
        .from('surveys')
        .select('id, title, description, activity_id, status, response_mode, target_config, academic_year_id, created_at, updated_at')
        .eq('academic_year_id', selectedYear.id)
        .eq('status', 'open');
      if (error) throw error;
      return (data || []) as Survey[];
    },
    enabled: !!selectedYear,
  });

  const activitySurveys = useMemo(() => {
    return openSurveys.filter((survey) =>
      isSurveyEligibleForMembership(
        survey,
        currentMembership,
        !!(survey.activity_id && userRegistrations.includes(survey.activity_id)),
        currentUser?.university_year
      )
    );
  }, [currentMembership, currentUser?.university_year, openSurveys, userRegistrations]);

  const surveysByActivity = useMemo(() => {
    const map = new Map<string, Survey[]>();
    activitySurveys.forEach((survey) => {
      if (!survey.activity_id) return;
      const list = map.get(survey.activity_id) || [];
      list.push(survey);
      map.set(survey.activity_id, list);
    });
    return map;
  }, [activitySurveys]);

  const { data: surveyResponses = [] as SurveySubmission[] } = useQuery({
    queryKey: ['activity-survey-responses', currentUser?.id, activitySurveys.map((survey) => survey.id).join(',')],
    queryFn: async () => {
      if (!currentUser || activitySurveys.length === 0) return [];
      const surveyIds = activitySurveys.map((survey) => survey.id);
      const { data, error } = await supabase
        .from('survey_responses')
        .select('id, survey_id, user_id, submitted_at, updated_at')
        .eq('user_id', currentUser.id)
        .in('survey_id', surveyIds)
        .order('updated_at', { ascending: false });
      if (error) throw error;
      return (data || []) as SurveySubmission[];
    },
    enabled: !!currentUser && activitySurveys.length > 0,
  });

  const activityMap = useMemo(() => {
    return new Map(activities.map((activity: any) => [activity.id, activity]));
  }, [activities]);

  const surveyResponseMap = useMemo(() => {
    const map = new Map<string, SurveySubmission>();
    surveyResponses.forEach((response) => {
      if (!map.has(response.survey_id)) {
        map.set(response.survey_id, response);
      }
    });
    return map;
  }, [surveyResponses]);

  const surveyHighlights = useMemo(() => {
    return activitySurveys
      .map((survey) => {
        const activity = survey.activity_id ? activityMap.get(survey.activity_id) : null;
        const response = surveyResponseMap.get(survey.id);
        const hasAnswered = !!response;
        const actionLabel =
          !hasAnswered ? '回答が必要' :
            survey.response_mode === 'single_locked' ? '回答済み' :
              survey.response_mode === 'single_editable' ? '回答を更新できます' :
                '追加回答できます';

        return {
          survey,
          activity,
          response,
          hasAnswered,
          actionLabel,
        };
      })
      .sort((a, b) => {
        if (a.hasAnswered !== b.hasAnswered) return a.hasAnswered ? 1 : -1;
        return new Date(b.survey.updated_at).getTime() - new Date(a.survey.updated_at).getTime();
      });
  }, [activityMap, activitySurveys, surveyResponseMap]);

  const toggleRegistrationMutation = useMutation({
    mutationFn: async ({ activityId, isRegistered }: { activityId: string, isRegistered: boolean }) => {
      if (!currentUser) throw new Error('Unauthorized');

      if (isRegistered) {
        // Cancel
        const { error } = await supabase
          .from('registrations')
          .delete()
          .eq('user_id', currentUser.id)
          .eq('activity_id', activityId);
        if (error) throw error;
        return { type: 'cancel' };
      } else {
        // Register (with latest capacity check)
        const { data: latestRegs, error: fetchError } = await supabase
          .from('registrations')
          .select('selected_sessions')
          .eq('activity_id', activityId);

        if (fetchError) throw fetchError;

        const act = activities.find(a => a.id === activityId);
        if (!act) throw new Error('Activity not found');
        const questions = getActivityRegistrationQuestions(act);
        const missingQuestion = questions.find((question: any, idx: number) => !isActivityAnswerComplete(question, registrationAnswers[String(idx)]));
        if (missingQuestion) {
          throw new Error('追加質問に回答してください。');
        }

        // 1. Global Capacity Check
        if (act.capacity && (latestRegs?.length || 0) >= act.capacity) {
          throw new Error('定員に達したため、申し込みを締め切りました。');
        }

        // 2. Per-Session Capacity Check
        if (act.sessions?.length > 0) {
          const latestCounts: Record<number, number> = {};
          latestRegs?.forEach((reg: any) => {
            reg.selected_sessions?.forEach((sIdx: number | string) => {
              const idxNum = typeof sIdx === 'string' ? parseInt(sIdx) : sIdx;
              latestCounts[idxNum] = (latestCounts[idxNum] || 0) + 1;
            });
          });

          for (const sIdx of selectedSessions) {
            const session = act.sessions[sIdx];
            if (session?.capacity && (latestCounts[sIdx] || 0) >= session.capacity) {
              const datePart = format(new Date(session.date), "M/d");
              throw new Error(`「${datePart} ${session.start_time}」の枠は既に満員です。`);
            }
          }
        }

        const { error } = await supabase
          .from('registrations')
          .insert({
            user_id: currentUser.id,
            activity_id: activityId,
            attendance_status: 'pending',
            selected_sessions: selectedSessions,
            registration_answers: questions.map((question: any, idx: number) => ({
              question: question.prompt,
              type: question.type || 'short_text',
              answer: question.type === 'multiple_choice'
                ? (Array.isArray(registrationAnswers[String(idx)]) ? registrationAnswers[String(idx)] : [])
                : String(registrationAnswers[String(idx)] || '').trim()
            })),
            confirmed_at: new Date().toISOString()
          });
        if (error) throw error;
        return { type: 'register' };
      }
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      queryClient.invalidateQueries({ queryKey: ['user-registrations'] });
      toast.success(res.type === 'register' ? '参加申し込みを受け付けました' : 'キャンセルしました');
    },
    onError: (err: any) => {
      toast.error(err.message || 'エラーが発生しました');
    }
  });

  const customFontClass = 'font-sans tracking-tight';

  const setTextAnswer = (idx: number, value: string) => {
    setRegistrationAnswers((prev) => ({ ...prev, [String(idx)]: value }));
  };

  const setSingleChoiceAnswer = (idx: number, value: string) => {
    setRegistrationAnswers((prev) => ({ ...prev, [String(idx)]: value }));
  };

  const toggleMultipleChoiceAnswer = (idx: number, choice: string) => {
    setRegistrationAnswers((prev) => {
      const key = String(idx);
      const current = Array.isArray(prev[key]) ? prev[key] as string[] : [];
      const next = current.includes(choice)
        ? current.filter((item) => item !== choice)
        : [...current, choice];
      return { ...prev, [key]: next };
    });
  };

  const currentActivities = useMemo(() => {
    return activities.map(act => {
      const isPastYear = selectedYear ? !selectedYear.is_current : false;
      // ALWAYS use the database-managed registered_count for the overall display
      // to avoid RLS filtering issues with the registrations join.
      const registeredCount = act.registered_count || 0;

      // sessionCounts is already merged in the queryFn via RPC
      const sessionCounts = act.sessionCounts || {};

      let computedStatus: 'OPEN' | 'CLOSED' = act.status === 'closed' ? 'CLOSED' : 'OPEN';

      if (isPastYear || isPast(new Date(act.registration_deadline))) {
        computedStatus = 'CLOSED';
      } else if (act.capacity && registeredCount >= act.capacity) {
        computedStatus = 'CLOSED';
      }

      return {
        ...act,
        computedStatus,
        sessionCounts,
        registered: registeredCount,
        displayText: act.title,
        displayLocation: act.location,
        displayDesc: act.description,
        displayNote: act.note || '',
        imageUrl: act.cover_image_url || 'https://images.unsplash.com/photo-1542838132-92c53300491e?q=80&w=1500&auto=format&fit=crop',
        yearName: selectedYear?.name || ''
      };
    }).filter(act => {
      if (act.status === 'draft') return false;
      if (filterMode !== 'ALL' && act.computedStatus !== filterMode) return false;
      if (searchTerm) {
        const lowerSearch = searchTerm.toLowerCase();
        const matchesTitle = act.displayText.toLowerCase().includes(lowerSearch);
        const matchesLocation = act.displayLocation.toLowerCase().includes(lowerSearch);
        if (!matchesTitle && !matchesLocation) return false;
      }
      return true;
    });
  }, [activities, selectedYear, filterMode, searchTerm]);

  return (
    <div className="home-grid-surface min-h-screen relative overflow-hidden selection:bg-emerald-100 selection:text-emerald-900">

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 sm:pt-8 relative z-10">
        <div className="mb-8 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="relative flex items-center pl-3">
              <div className="absolute left-0 top-1/2 w-1 h-7 md:h-12 -translate-y-1/2 bg-gradient-to-b from-[#F24735] to-[#168F7F] rounded-full" />
              <h1 className="text-2xl sm:text-3xl md:text-5xl font-black text-brand-stone-900 mb-2 tracking-tighter">ボランティア活動</h1>
            </div>

            <div className="hidden shrink-0 justify-end sm:flex">
              <div className="bg-white/80 backdrop-blur-xl px-1 md:px-5 py-2 md:py-4 rounded-[1.2rem] md:rounded-[1.75rem] border border-white shadow-[0_8px_28px_rgba(0,0,0,0.09)] flex flex-col items-center gap-2 md:gap-3 group hover:scale-[1.02] transition-all duration-500 w-fit text-center">
                <div className="w-9 h-9 md:w-11 md:h-11 rounded-lg bg-gradient-to-br from-[#4F5BD5]/10 to-[#D62976]/10 flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5 md:w-6 md:h-6 text-[#4F5BD5]" />
                </div>
                <div className="text-center">
                  <p className="text-[9px] md:text-[11px] font-black text-[#D62976] uppercase tracking-[0.22em] mb-0.5">{selectedYear?.name || '---'}</p>
                  <p className="text-brand-stone-900 font-black text-base md:text-xl leading-none">
                    {currentActivities.length} <span className="text-xs md:text-sm text-brand-stone-400 font-bold ml-1">件の活動</span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Optimized Search & Filter Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 md:gap-6">
            {/* Minimalist Search Area */}
            <div className="relative flex-1 max-w-2xl group w-full">
              {/* Sync with Admin Glow Effect */}
              <div className="absolute -inset-0.5 bg-gradient-to-r from-[#F24735]/10 to-[#168F7F]/10 rounded-[1.75rem] blur opacity-0 group-hover:opacity-100 transition duration-500 -z-10" />

              <div className="relative flex items-center bg-white border-2 border-gray-300 rounded-[1.75rem] p-1 shadow-sm transition-all duration-300 group-focus-within:border-[#168F7F]/50 group-focus-within:shadow-[0_15px_35px_-5px_rgba(22,143,127,0.15)] overflow-hidden">
                <Search className="ml-4 w-4 h-4 text-gray-400 transition-colors group-focus-within:text-[#168F7F]" />
                <input
                  type="text"
                  placeholder="活動名・場所を検索..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full px-4 py-2.5 bg-transparent text-gray-900 text-[14px] font-black focus:outline-none placeholder:text-stone-400 tracking-tight"
                />
              </div>
            </div>

            {/* Streamlined Filter Pills */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center justify-start gap-1 bg-white/65 backdrop-blur-md p-1 rounded-[1rem] border border-brand-stone-200 shadow-xs overflow-x-auto scrollbar-hide">
              {[
                { id: 'ALL', label: 'すべて' },
                { id: 'OPEN', label: '募集中' },
                { id: 'CLOSED', label: '募集終了' },
              ].map((filter) => (
                <button
                  key={filter.id}
                  onClick={() => setFilterMode(filter.id as any)}
                  className={`category-menu px-3 sm:px-5 py-2 rounded-[0.8rem] tracking-[0.04em] sm:tracking-[0.08em] transition-all duration-300 whitespace-nowrap ${filterMode === filter.id
                    ? 'bg-white text-[#F24735] shadow-[0_6px_16px_-3px_rgba(242,71,53,0.15)] border border-[#F24735]/10'
                    : 'text-stone-700 hover:text-brand-stone-700'
                    }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <div role="group" aria-label="表示方法" className="flex shrink-0 items-center rounded-xl border border-[#DDE5E1] bg-white/80 p-1 shadow-sm">
              <button type="button" onClick={() => setViewMode('grid')} aria-label="カード表示" aria-pressed={viewMode === 'grid'} className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${viewMode === 'grid' ? 'bg-[#F24735] text-white shadow-sm' : 'text-[#68736E] hover:bg-[#F2F5F3]'}`}>
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setViewMode('list')} aria-label="リスト表示" aria-pressed={viewMode === 'list'} className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${viewMode === 'list' ? 'bg-[#F24735] text-white shadow-sm' : 'text-[#68736E] hover:bg-[#F2F5F3]'}`}>
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
        </div>

        <AnimatePresence mode="popLayout">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-48">
              <div className="w-12 h-12 border-4 border-[#168F7F]/20 border-t-[#F24735] rounded-full animate-spin mb-4" />
              <p className="text-[11px] font-black uppercase text-stone-400 tracking-[0.2em] animate-pulse">Loading data...</p>
            </div>
          ) : currentActivities.length > 0 ? (
            <motion.div layout className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 pb-32' : 'flex flex-col gap-3 pb-32'}>
              {currentActivities.map((activity, index) => {
                const isOpen = activity.computedStatus === 'OPEN';
                const surveysForActivity = surveysByActivity.get(activity.id) || [];

                return viewMode === 'list' ? (
                  <motion.div
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    key={activity.id}
                    className="flex items-center gap-2 rounded-2xl border border-[#DDE5E1] bg-white/95 px-3 py-2.5 shadow-[0_3px_12px_rgba(28,50,43,0.05)] sm:px-4"
                  >
                    <button type="button" onClick={() => setSelectedActivity(activity as any)} aria-label={`${activity.displayText}の詳細を見る`} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                      <span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-black ${isOpen ? 'bg-[#E7F6F0] text-[#087C6E]' : 'bg-[#F2F4F3] text-[#68736E]'}`}>{isOpen ? '募集中' : '終了'}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-black leading-5 text-[#18211F] sm:text-base">{activity.displayText}</span>
                        <span className="mt-0.5 block text-xs font-medium text-[#78837E]">{activity.date ? format(new Date(activity.date), 'M月d日(E)', { locale: jaLocale }) : '---'}</span>
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#78837E]" />
                    </button>
                    {surveysForActivity.length > 0 && (
                      <button type="button" onClick={() => openSurvey(surveysForActivity[0].id)} aria-label="アンケートに回答" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF2F0] text-[#F24735]">
                        <ClipboardList className="h-4 w-4" />
                      </button>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    layout
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -20 }}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                    key={activity.id}
                    className={`bg-white rounded-2xl overflow-hidden border transition-all duration-500 flex flex-col h-full group relative ${isOpen
                      ? 'border-[#168F7F]/25 shadow-[0_15px_35px_-5px_rgba(22,143,127,0.1)] hover:shadow-[0_25px_50px_-12px_rgba(22,143,127,0.2)]'
                      : 'border-stone-100 shadow-sm hover:shadow-xl'
                      }`}
                  >
                    <div className="relative aspect-[16/9] overflow-hidden bg-stone-100 rounded-t-2xl">
                      <img
                        src={activity.imageUrl}
                        alt={activity.displayText}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                      <div className="absolute top-4 left-4 flex flex-col gap-2">
                        {isOpen ? (
                          <span className="px-4 py-2 bg-emerald-500 text-white text-[15px] font-black uppercase tracking-[0.2em] rounded-full shadow-[0_4px_15px_rgba(16,185,129,0.3)]">
                            募集中
                          </span>
                        ) : (
                          <span className="px-4 py-2 bg-white/95 backdrop-blur-md text-brand-stone-500 text-[15px] font-black uppercase tracking-[0.25em] rounded-full shadow-sm">
                            終了
                          </span>
                        )}
                      </div>
                      {surveysForActivity.length > 0 && (
                        <div className="absolute top-4 right-4">
                          <div className="px-3 py-2 bg-white/95 backdrop-blur-md text-[#D62976] rounded-full shadow-lg flex items-center gap-2 border border-pink-100 animate-pulse">
                            <ClipboardList className="w-4 h-4" />
                            <span className="text-[11px] font-black tracking-widest">アンケート</span>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="p-6 flex flex-col flex-1">
                      <h3 className="text-lg font-black text-stone-900 leading-tight line-clamp-2 mb-2 group-hover:text-[#F24735] transition-colors duration-500 h-[3rem]">
                        {activity.displayText}
                      </h3>

                      <div className="mb-4 pt-4 border-t border-stone-50">
                        <div className="flex flex-wrap items-center gap-3">
                          {activity.location_type === 'external' ? (
                            <span className="px-3 py-1 bg-amber-900 text-[#FEDA75] text-[12px] font-black uppercase tracking-widest rounded-full shadow-sm border border-amber-800 shrink-0">
                              学外
                            </span>
                          ) : (
                            <span className="px-3 py-1 bg-brand-stone-900 text-[#FEDA75] text-[12px] font-black uppercase tracking-widest rounded-full shadow-sm border border-brand-stone-800 shrink-0">
                              学内
                            </span>
                          )}

                          <div className="px-3 py-1.5 bg-indigo-50/50 rounded-xl flex items-center gap-2 border border-indigo-100/30 shrink-0">
                            <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                            <span className="text-[12px] font-black text-indigo-900 tracking-tight">
                              {activity.date ? format(new Date(activity.date), 'M月d日(E)', { locale: jaLocale }) : '---'}
                            </span>
                          </div>

                          <div className="px-3 py-1.5 bg-emerald-50/50 rounded-xl flex items-center gap-2 border border-emerald-100/30 ml-auto shrink-0">
                            <Users className="w-3.5 h-3.5 text-emerald-500" />
                            <span className="text-[12px] font-black text-emerald-900 tracking-tight">
                              {activity.capacity ? `${activity.registered} / ${activity.capacity}` : `${activity.registered}`}
                            </span>
                          </div>
                        </div>
                      </div>
                      {surveysForActivity.length > 0 && (
                        <button
                          onClick={() => openSurvey(surveysForActivity[0].id)}
                          className="mb-4 w-full px-4 py-3 rounded-2xl bg-pink-50 text-[#D62976] border border-pink-100 font-black text-[12px] tracking-widest flex items-center justify-center gap-2 hover:bg-[#D62976] hover:text-white transition-all"
                        >
                          <Sparkles className="w-4 h-4" />
                          アンケートに回答
                        </button>
                      )}
                      <button
                        onClick={() => setSelectedActivity(activity as any)}
                        className="w-full group/btn relative flex items-center justify-center gap-3 px-6 py-4 bg-brand-stone-900 text-white rounded-2xl text-[13px] font-black uppercase tracking-[0.2em] overflow-hidden transition-all duration-500 shadow-[0_10px_20px_rgba(0,0,0,0.1)] active:scale-[0.97] hover:-translate-y-1 mt-auto"
                      >
                        <div className={`absolute inset-0 bg-gradient-to-r from-[#F24735] to-[#168F7F] transition-opacity duration-500 ${isOpen ? 'opacity-100' : 'opacity-0 group-hover/btn:opacity-100'
                          }`} />
                        <span className="relative z-10">詳細を見る</span>
                        <ArrowRight className="w-4 h-4 relative z-10 transition-transform group-hover/btn:translate-x-1" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center py-32 text-center">
              <div className="w-20 h-20 bg-brand-stone-100/80 rounded-full flex items-center justify-center mb-6">
                <Info className="w-8 h-8 text-brand-stone-400" />
              </div>
              <h3 className="text-xl font-bold text-brand-stone-900 mb-2">該当する活動が見つかりませんでした。</h3>
              <p className="text-brand-stone-500 max-w-sm">検索キーワードを変更するか、別の学年度を選択してください。</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Dialog.Root open={isSurveyCenterOpen} onOpenChange={setIsSurveyCenterOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-stone-900/60 backdrop-blur-lg z-50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <Dialog.Content className={`fixed left-[50%] top-[50%] z-50 w-[94%] md:w-full max-w-2xl max-h-[85vh] overflow-y-auto translate-x-[-50%] translate-y-[-50%] bg-white p-5 md:p-8 shadow-2xl rounded-[2rem] md:rounded-[2.5rem] ${customFontClass} scrollbar-hide`}>
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Dialog.Title className="text-xl md:text-xl font-black text-stone-900 tracking-tight">アンケートフォーム</Dialog.Title>
                  <p className="text-sm font-bold text-stone-400 mt-2">
                    {surveyHighlights.length > 0
                      ? `現在確認できるフォームは ${surveyHighlights.length} 件あります。`
                      : '現在確認できるフォームはありません。'}
                  </p>
                </div>
                <Dialog.Close className="w-11 h-11 rounded-2xl bg-stone-100 hover:bg-stone-200 transition-colors flex items-center justify-center text-stone-500 shrink-0">
                  <X className="w-5 h-5" />
                </Dialog.Close>
              </div>

              <div className="space-y-3">
                {surveyHighlights.map((item) => (
                  <button
                    key={item.survey.id}
                    type="button"
                    onClick={() => {
                      setIsSurveyCenterOpen(false);
                      openSurvey(item.survey.id);
                    }}
                    className="w-full p-5 rounded-[1.75rem] border border-stone-100 bg-stone-50/70 hover:bg-white hover:border-pink-100 hover:shadow-[0_18px_35px_rgba(214,41,118,0.08)] transition-all text-left"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#D62976]/10 to-[#4F5BD5]/10 text-[#D62976] flex items-center justify-center shrink-0">
                        <ClipboardList className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <span className={`px-3 py-1 rounded-full text-[11px] font-black tracking-[0.2em] uppercase ${item.hasAnswered
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-pink-50 text-[#D62976]'
                            }`}>
                            {item.actionLabel}
                          </span>
                          {item.activity?.title && (
                            <span className="text-[11px] font-black text-stone-400 tracking-[0.18em] uppercase">Activity Survey</span>
                          )}
                        </div>
                        <h3 className="text-base md:text-lg font-black text-stone-900 leading-tight">
                          {item.survey.title}
                        </h3>
                        {item.activity?.title && (
                          <p className="text-sm font-bold text-stone-500 mt-2">
                            {item.activity.title}
                          </p>
                        )}
                        {item.survey.description && (
                          <p className="text-sm text-stone-400 font-medium mt-2 line-clamp-2 whitespace-pre-wrap">
                            {item.survey.description}
                          </p>
                        )}
                      </div>
                      <ArrowRight className="w-5 h-5 text-stone-400 shrink-0 mt-1" />
                    </div>
                  </button>
                ))}

                {surveyHighlights.length === 0 && (
                  <div className="p-8 rounded-[1.75rem] bg-stone-50 text-center">
                    <ClipboardList className="w-8 h-8 text-stone-300 mx-auto mb-3" />
                    <p className="text-sm font-black text-stone-500">今は回答が必要なフォームはありません。</p>
                  </div>
                )}
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Detail Dialog */}
      <Dialog.Root open={!!selectedActivity} onOpenChange={(open) => {
        if (!open) {
          setSelectedActivity(null);
          setIsConfirmed(false);
          setSelectedSessions([]);
        }
      }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-stone-900/60 backdrop-blur-lg z-50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <Dialog.Content className={`fixed left-[50%] top-[50%] z-50 w-[94%] md:w-full max-w-4xl max-h-[90vh] overflow-y-auto translate-x-[-50%] translate-y-[-50%] bg-white p-5 md:p-10 shadow-2xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] rounded-[2rem] md:rounded-[2.5rem] ${customFontClass} scrollbar-hide`}>
            {selectedActivity && (
              <div className="space-y-0 md:space-y-0">
                <div className="sticky top-0 z-[70] -mt-2 -mr-1 flex justify-end pb-3 pointer-events-none">
                  <Dialog.Close className="pointer-events-auto flex h-10 w-10 md:h-11 md:w-11 items-center justify-center rounded-full border border-stone-200/80 bg-white/95 text-[#D62976] shadow-[0_8px_30px_rgb(0,0,0,0.12)] backdrop-blur transition-all duration-300 hover:text-[#b81f64] hover:shadow-[0_15px_45px_rgb(0,0,0,0.18)] active:scale-95 group/close">
                    <X className="h-5 w-5 transition-transform group-hover/close:rotate-90" />
                    <span className="sr-only">Close</span>
                  </Dialog.Close>
                </div>

                {/* Header Pills */}
                <div className="flex flex-wrap items-center gap-2 md:gap-3">
                  <span className="px-3 py-1 bg-stone-900 text-[#FEDA75] text-[10px] md:text-xs font-black uppercase tracking-widest rounded-full shadow-lg">
                    {selectedActivity.location_type === 'external' ? '学外活動' : '学内活動'}
                  </span>
                  {selectedActivity.computedStatus === 'OPEN' ? (
                    <span className="px-4 py-1.5 bg-emerald-500 text-white text-[11px] md:text-[12px] font-black uppercase tracking-[0.2em] rounded-full shadow-[0_4px_12px_rgba(16,185,129,0.2)]">募集中</span>
                  ) : (
                    <span className="px-3 py-1 bg-brand-stone-100 text-brand-stone-500 text-[10px] font-black uppercase tracking-[0.25em] rounded-full border border-brand-stone-200">募集終了</span>
                  )}
                </div>

                <Dialog.Title className="text-2xl md:text-5xl font-black text-stone-900 leading-tight break-words">
                  {selectedActivity.displayText}
                </Dialog.Title>

                {/* Optimized Stats Grid for Mobile */}
                <div className="space-y-3 md:space-y-4">
                  {/* Top Row: Time, Capacity, Deadline */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
                    {/* Time box */}
                    <div className="bg-stone-50 rounded-[1.25rem] md:rounded-[1.5rem] p-4 flex items-center gap-4">
                      <div className="bg-white rounded-xl p-2.5 h-fit shadow-sm border border-stone-400 shrink-0">
                        <Clock className="w-5 h-5 text-[#4F5BD5]" />
                      </div>
                      <div className="flex flex-col justify-center min-w-0">
                        <span className="text-[14px] text-brand-stone-400 font-black uppercase tracking-[0.2em] mb-0.5 truncate">開催日時</span>
                        <span className="text-sm font-black text-brand-stone-900">
                          {selectedActivity.date ? format(new Date(selectedActivity.date), 'M月d日(E)', { locale: jaLocale }) : '---'}
                        </span>
                      </div>
                    </div>
                    {/* Quantity box */}
                    <div className="bg-stone-50 rounded-[1.25rem] md:rounded-[1.5rem] p-4 flex items-center gap-4">
                      <div className="bg-white rounded-xl p-2.5 h-fit shadow-sm border border-stone-400 shrink-0">
                        <Users className="w-5 h-5 text-purple-600" />
                      </div>
                      <div className="flex flex-col justify-center min-w-0">
                        <span className="text-[14px] text-brand-stone-400 font-black uppercase tracking-[0.2em] mb-0.5 truncate">定員</span>
                        <span className="text-sm font-black text-brand-stone-900 truncate">
                          {selectedActivity.capacity ? `${selectedActivity.registered}/${selectedActivity.capacity}名` : `${selectedActivity.registered}名`}
                        </span>
                      </div>
                    </div>
                    {/* Deadline box */}
                    <div className="bg-stone-50 rounded-[1.25rem] md:rounded-[1.5rem] p-4 flex items-center gap-4">
                      <div className="bg-white rounded-xl p-2.5 h-fit shadow-sm border border-stone-400 shrink-0">
                        <AlertCircle className="w-5 h-5 text-rose-500" />
                      </div>
                      <div className="flex flex-col justify-center min-w-0">
                        <span className="text-[14px] text-brand-stone-400 font-black uppercase tracking-[0.2em] mb-0.5 truncate">募集終了</span>
                        <span className="text-sm font-black text-brand-stone-900 truncate">{format(new Date(selectedActivity.registration_deadline), 'M月d日(E)', { locale: jaLocale })}</span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Row: Full-width Location */}
                  <div className="bg-stone-50 rounded-[1.25rem] md:rounded-[1.5rem] p-4 md:p-5 flex items-start gap-4">
                    <div className="bg-white rounded-xl p-2.5 md:p-3 h-fit shadow-sm border border-stone-400 shrink-0 mt-1">
                      <MapPin className="w-5 h-5 md:w-6 md:h-6 text-blue-500" />
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="text-[14px] text-brand-stone-400 font-black uppercase tracking-[0.2em] mb-1.5 block">開催場所</span>
                      <span className="text-sm md:text-base font-black text-brand-stone-900 leading-relaxed break-words">
                        {selectedActivity.displayLocation}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 md:pt-4 space-y-4 md:space-y-6">
                  {/* Body: Activity Content */}
                  <div className="space-y-12">
                    <div className="space-y-5">
                      <div className="flex items-center gap-3">
                        <div className="w-1.5 h-6 bg-brand-stone-900 rounded-xl" />
                        <h3 className="text-xl font-black text-brand-stone-900 uppercase tracking-widest">内容</h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-3 items-start">
                        <div className={selectedActivity.displayNote ? "md:col-span-2" : "md:col-span-3"}>
                          <div className="bg-stone-50/50 rounded-[1.5rem] p-8 md:p-2 border-2 border-stone-400 w-full shadow-sm">
                            <p className="text-stone-700 text-sm md:text-base font-medium leading-relaxed whitespace-pre-wrap w-full">
                              {renderTextWithEmoji(selectedActivity.displayDesc || '')}
                            </p>
                          </div>
                        </div>

                        {selectedActivity.displayNote && (
                          <div className="md:col-span-1">
                            <div className="bg-amber-50/30 rounded-2xl p-1 border border-amber-100/50 flex gap-4 h-full">
                              <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                              <div>
                                <span className="text-[14px] text-amber-700 font-bold uppercase tracking-[0.2em] block mb-2">注意事項</span>
                                <p className="text-amber-800 italic text-xs leading-relaxed whitespace-pre-wrap">
                                  {renderTextWithEmoji(selectedActivity.displayNote)}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {(surveysByActivity.get(selectedActivity.id) || []).length > 0 && (
                      <div className="p-5 md:p-6 rounded-[2rem] bg-gradient-to-r from-[#D62976]/10 to-[#4F5BD5]/10 border border-pink-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-start gap-4">
                          <div className="w-12 h-12 rounded-2xl bg-white text-[#D62976] flex items-center justify-center shadow-sm shrink-0">
                            <ClipboardList className="w-6 h-6" />
                          </div>
                          <div>
                            <p className="text-[12px] font-black text-[#D62976] tracking-[0.25em] uppercase mb-1">Survey</p>
                            <h3 className="text-lg md:text-xl font-black text-stone-900">この活動に関するアンケートがあります</h3>
                            <p className="text-sm font-bold text-stone-500 mt-1">回答内容は管理者に送信されます。</p>
                          </div>
                        </div>
                        <button
                          onClick={() => openSurvey((surveysByActivity.get(selectedActivity.id) || [])[0].id)}
                          className="h-12 px-6 rounded-2xl bg-[#D62976] text-white font-black text-[12px] tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-pink-200 active:scale-95 transition-all"
                        >
                          <Sparkles className="w-4 h-4" />
                          回答する
                        </button>
                      </div>
                    )}

                    {/* NEW: Schedule Section in Modal */}
                    {selectedActivity.sessions && Array.isArray(selectedActivity.sessions) && selectedActivity.sessions.length > 0 && (
                      <div className="space-y-6">
                        <div className="flex items-center gap-3">
                          <div className="w-1.5 h-6 bg-brand-stone-900 rounded-xl" />
                          <h3 className="text-xl font-black text-brand-stone-900 uppercase tracking-widest">スケジュール</h3>
                        </div>

                        <div className="grid grid-cols-1 gap-4">
                          {(() => {
                            const activityId = selectedActivity.id as string;
                            const isRegistered = userRegistrations.includes(activityId);
                            const activeSessions = isRegistered ? (userRegMap as Record<string, any[]>)[activityId] || [] : selectedSessions;

                            return selectedActivity.sessions.map((session: any, idx: number) => {
                              const currentCount = selectedActivity.sessionCounts?.[idx] || 0;
                              const isFull = session.capacity && currentCount >= session.capacity;
                              const isSelected = activeSessions.includes(idx);
                              const canToggle = !isRegistered && (!isFull || isSelected);

                              return (
                                <div
                                  key={idx}
                                  onClick={() => canToggle && toggleSession(idx)}
                                  className={`group p-3 rounded-[1.5rem] border-2 transition-all duration-500 flex items-center gap-6 relative overflow-hidden ${!canToggle ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                                    } ${isSelected
                                      ? 'bg-white text-brand-emerald-500 border-brand-emerald-600 shadow-xl shadow-brand-emerald-500/10 scale-[1.01]'
                                      : isFull
                                        ? 'bg-stone-50 border-stone-200 text-stone-300'
                                        : 'bg-stone-100 border-stone-500 hover:border-brand-stone-600'
                                    }`}
                                >
                                  {/* Full Badge */}
                                  {isFull && !isSelected && (
                                    <div className="absolute top-0 right-0 px-3 py-1 bg-rose-700 text-white text-[13px] font-black uppercase tracking-widest rounded-bl-xl">
                                      満員
                                    </div>
                                  )}

                                  {/* Check Icon (No Frame) */}
                                  <div className="shrink-0">
                                    <CheckCircle2
                                      className={`w-7 h-7 transition-all duration-500 ${isSelected
                                        ? 'text-brand-emerald-500 scale-110'
                                        : isFull
                                          ? 'text-stone-200'
                                          : 'text-stone-300 scale-100 opacity-20'
                                        }`}
                                    />
                                  </div>

                                  <div className="flex-1">
                                    <p className={`text-[12px] font-black uppercase tracking-widest mb-0.5 ${isSelected ? 'text-brand-emerald-900' : 'text-stone-600'}`}>
                                      {format(new Date(session.date), "yyyy年M月d日(E)", { locale: jaLocale })}
                                    </p>
                                    <div className="flex items-center gap-2">
                                      <p className={`text-lg font-black ${isSelected ? 'text-brand-emerald-900' : 'text-brand-stone-900'}`}>
                                        {session.start_time}{session.end_time ? ` - ${session.end_time}` : ' ~'}
                                      </p>
                                      {session.capacity && !isFull && (
                                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${isFull ? "bg-rose-50 border-rose-100 text-rose-500" : "bg-white border-stone-200 text-stone-400"
                                          }`}>
                                          {currentCount}/{session.capacity}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Top: Status Badges / Info / Registration */}
                  <div className="flex flex-col items-center justify-center border-t border-stone-100">
                    {(() => {
                      const isRegistered = userRegistrations.includes(selectedActivity.id);
                      const isPending = toggleRegistrationMutation.isPending;

                      return (
                        <>
                          <div className="w-full flex items-center justify-center">
                            {isRegistered ? (
                              <div className="flex w-full max-w-lg flex-col items-center gap-3 rounded-3xl border border-brand-emerald-100 bg-brand-emerald-50/50 px-5 py-4 md:px-6 md:py-5 shadow-sm">
                                <div className="flex flex-col items-center gap-1">
                                  <div className="flex items-center gap-2 text-brand-emerald-600 font-black text-sm uppercase tracking-widest">
                                    <div className="w-3 h-3 rounded-full bg-brand-emerald-500 animate-pulse" />
                                    申し込み済み
                                  </div>
                                </div>

                                {selectedActivity.cancellation_deadline && !isPast(new Date(selectedActivity.cancellation_deadline)) && (
                                  <div className="flex items-center justify-center">
                                    <button
                                      onClick={() => {
                                        if (window.confirm('参加申し込みをキャンセルしますか？')) {
                                          toggleRegistrationMutation.mutate({
                                            activityId: selectedActivity.id,
                                            isRegistered: true
                                          });
                                        }
                                      }}
                                      disabled={isPending}
                                      className="group inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white/90 px-3 py-2 text-[11px] md:text-xs font-black tracking-[0.14em] text-rose-500 transition-all duration-300 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-wait disabled:opacity-50"
                                    >
                                      {isPending ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <X className="h-3.5 w-3.5 transition-transform group-hover:rotate-90" />
                                      )}
                                      <span className="whitespace-nowrap">申し込みを取り消す</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="w-full flex flex-col items-center gap-8">
                                {currentUser && selectedActivity.computedStatus === 'OPEN' && (
                                  <>
                                    {getActivityRegistrationQuestions(selectedActivity).length > 0 && (
                                      <div className="w-full self-stretch space-y-4">
                                        <div className="flex items-center gap-3">
                                          <div className="w-1.5 h-6 bg-[#D62976] rounded-full" />
                                          <h3 className="text-lg font-black text-brand-stone-900 uppercase tracking-widest">追加質問</h3>
                                        </div>
                                        {getActivityRegistrationQuestions(selectedActivity).map((question: any, idx: number) => (
                                          <div key={idx} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                                            <label className="mb-2 block text-[13px] font-black text-stone-800 leading-relaxed">
                                              {idx + 1}. {question.prompt}
                                              <span className="ml-1 text-[#D62976]">*</span>
                                            </label>
                                            {question.answer_hint?.trim() && (
                                              <p className="mb-3 whitespace-pre-wrap text-[12px] font-bold leading-relaxed text-stone-500">
                                                {question.answer_hint}
                                              </p>
                                            )}
                                            {question.type === 'single_choice' ? (
                                              <div className="space-y-3">
                                                {(question.options || []).map((option: string) => {
                                                  const selected = registrationAnswers[String(idx)] === option;
                                                  return (
                                                    <button
                                                      key={option}
                                                      type="button"
                                                      onClick={() => setSingleChoiceAnswer(idx, option)}
                                                      className={cn(
                                                        "flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all",
                                                        selected
                                                          ? "border-[#4F5BD5] bg-indigo-50 text-[#4F5BD5]"
                                                          : "border-stone-200 bg-stone-50 text-stone-700 hover:border-indigo-200 hover:bg-white"
                                                      )}
                                                    >
                                                      <span className={cn(
                                                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                                                        selected ? "border-[#4F5BD5]" : "border-stone-300"
                                                      )}>
                                                        <span className={cn("h-2.5 w-2.5 rounded-full", selected ? "bg-[#4F5BD5]" : "bg-transparent")} />
                                                      </span>
                                                      <span className="text-sm font-black">{option}</span>
                                                    </button>
                                                  );
                                                })}
                                              </div>
                                            ) : question.type === 'multiple_choice' ? (
                                              <div className="space-y-3">
                                                {(question.options || []).map((option: string) => {
                                                  const selected = Array.isArray(registrationAnswers[String(idx)]) && (registrationAnswers[String(idx)] as string[]).includes(option);
                                                  return (
                                                    <button
                                                      key={option}
                                                      type="button"
                                                      onClick={() => toggleMultipleChoiceAnswer(idx, option)}
                                                      className={cn(
                                                        "flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all",
                                                        selected
                                                          ? "border-[#4F5BD5] bg-indigo-50 text-[#4F5BD5]"
                                                          : "border-stone-200 bg-stone-50 text-stone-700 hover:border-indigo-200 hover:bg-white"
                                                      )}
                                                    >
                                                      <span className={cn(
                                                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2",
                                                        selected ? "border-[#4F5BD5] bg-[#4F5BD5]" : "border-stone-300 bg-white"
                                                      )}>
                                                        {selected && <CheckCircle2 className="h-3.5 w-3.5 text-white" />}
                                                      </span>
                                                      <span className="text-sm font-black">{option}</span>
                                                    </button>
                                                  );
                                                })}
                                              </div>
                                            ) : (
                                              <textarea
                                                value={String(registrationAnswers[String(idx)] || '')}
                                                onChange={(e) => setTextAnswer(idx, e.target.value)}
                                                rows={2}
                                                className={cn(
                                                  "w-full resize-none rounded-xl border bg-stone-50 px-4 py-3 text-sm font-bold text-stone-900 outline-none transition focus:bg-white",
                                                  showQuestionWarning && !isActivityAnswerComplete(question, registrationAnswers[String(idx)])
                                                    ? "border-rose-400"
                                                    : "border-stone-200 focus:border-[#4F5BD5]/40"
                                                )}
                                                placeholder={question.answer_hint?.trim() || "回答を入力..."}
                                              />
                                            )}
                                            {(question.type === 'single_choice' || question.type === 'multiple_choice') && showQuestionWarning && !isActivityAnswerComplete(question, registrationAnswers[String(idx)]) && (
                                              <p className="mt-2 text-[11px] font-black text-rose-500">回答を選択してください。</p>
                                            )}
                                          </div>
                                        ))}
                                        {showQuestionWarning && (
                                          <p className="text-center text-[12px] font-black text-rose-500 tracking-widest uppercase">
                                            追加質問にすべて回答してください
                                          </p>
                                        )}
                                      </div>
                                    )}

                                    {/* Mandatory Schedule Warning & Instructions - Shown only when validation fails */}
                                    <AnimatePresence>
                                      {showScheduleWarning && (
                                        <motion.div
                                          initial={{ opacity: 0, height: 0 }}
                                          animate={{ opacity: 1, height: 'auto' }}
                                          exit={{ opacity: 0, height: 0 }}
                                          className="overflow-hidden w-full max-w-lg"
                                        >
                                          <div className="flex flex-col gap-4 w-full">

                                            <p className="text-center text-[12px] font-black text-rose-500 animate-pulse tracking-widest uppercase">
                                              ↑スケジュールをクリックして選択してください↑
                                            </p>
                                          </div>
                                        </motion.div>
                                      )}
                                    </AnimatePresence>

                                    <div
                                      onClick={() => setIsConfirmed(!isConfirmed)}
                                      className={`group/confirm flex items-start gap-4 p-5 rounded-2xl border transition-all duration-300 cursor-pointer w-full max-w-lg ${isConfirmed
                                        ? 'bg-brand-emerald-50/30 border-brand-emerald-200 shadow-sm shadow-brand-emerald-500/5'
                                        : 'bg-stone-50/50 border-stone-100 hover:border-brand-stone-200'
                                        }`}
                                    >
                                      <div className={`mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all duration-500 shrink-0 ${isConfirmed
                                        ? 'bg-brand-emerald-500 border-brand-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.3)]'
                                        : 'bg-white border-stone-200 group-hover/confirm:border-brand-stone-300'
                                        }`}>
                                        {isConfirmed && (
                                          <motion.svg
                                            initial={{ scale: 0, opacity: 0 }}
                                            animate={{ scale: 1, opacity: 1 }}
                                            className="w-3.5 h-3.5 text-white"
                                            fill="none"
                                            viewBox="0 0 24 24"
                                            stroke="currentColor"
                                            strokeWidth={4}
                                          >
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                          </motion.svg>
                                        )}
                                      </div>
                                      <div className="flex flex-col">
                                        <span className={`text-[13px] md:text-sm font-black transition-colors duration-300 ${isConfirmed ? 'text-brand-emerald-700' : 'text-stone-600'}`}>
                                          内容を全て確認しました。
                                        </span>
                                        <p className="text-[10px] md:text-[11px] text-stone-400 font-medium leading-relaxed mt-0.5">
                                          活動内容および注意事項をすべて読み、理解した上で参加を申し込みます。
                                        </p>
                                      </div>
                                    </div>
                                  </>
                                )}

                                <button
                                  onClick={() => {
                                    if (!currentUser) {
                                      navigate('/login');
                                      return;
                                    }
                                    if (!isConfirmed && selectedActivity.computedStatus === 'OPEN') return;

                                    // Mandatory Schedule Check
                                    if (selectedActivity.sessions?.length > 0 && selectedSessions.length === 0) {
                                      setShowScheduleWarning(true);
                                      return;
                                    }

                                    const questions = getActivityRegistrationQuestions(selectedActivity);
                                    const hasMissingAnswer = questions.some((question: any, idx: number) => !isActivityAnswerComplete(question, registrationAnswers[String(idx)]));
                                    if (hasMissingAnswer) {
                                      setShowQuestionWarning(true);
                                      return;
                                    }

                                    setShowScheduleWarning(false);
                                    setShowQuestionWarning(false);
                                    toggleRegistrationMutation.mutate({
                                      activityId: selectedActivity.id,
                                      isRegistered: false
                                    });
                                  }}
                                  disabled={
                                    selectedActivity.computedStatus !== 'OPEN' ||
                                    !!isPending ||
                                    (!!currentUser && !isConfirmed)
                                  }
                                  className={`w-full sm:w-auto rounded-xl transition-all duration-500 flex items-center justify-center gap-3 font-black px-12 py-5 text-sm shadow-xl relative overflow-hidden group
                                    ${isPending ? 'opacity-70 cursor-wait' : ''}
                                    ${(selectedActivity.computedStatus === 'OPEN' && (!currentUser || isConfirmed))
                                      ? 'bg-brand-stone-900 text-white hover:brightness-110 translate-y-[-2px] cursor-pointer'
                                      : 'bg-stone-50 text-stone-400 border border-stone-200 cursor-not-allowed shadow-none'}
                                  `}
                                >
                                  {/* Background Gradient on Hover */}
                                  {selectedActivity.computedStatus === 'OPEN' && (!currentUser || isConfirmed) && (
                                    <div className="absolute inset-0 bg-gradient-to-r from-[#4F5BD5] to-[#D62976] opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                                  )}

                                  <div className="relative z-10 flex items-center gap-3">
                                    {isPending ? (
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : !currentUser ? (
                                      <>
                                        <span className="whitespace-nowrap">ログインして申し込む</span>
                                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                                      </>
                                    ) : selectedActivity.computedStatus === 'OPEN' ? (
                                      <>
                                        <span className="whitespace-nowrap">参加を申し込む</span>
                                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                                      </>
                                    ) : (
                                      <span className="whitespace-nowrap flex items-center gap-2 font-bold opacity-60">
                                        <X className="w-3.5 h-3.5" /> 募集終了
                                      </span>
                                    )}
                                  </div>
                                </button>
                              </div>
                            )}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
