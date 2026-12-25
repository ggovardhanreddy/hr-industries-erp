'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import {
  ArrowLeft, Milk, Heart, Dna, BarChart2, Tag, Layers, Info,
  Baby, Pill, Utensils, ClipboardList, Droplets,
  DollarSign, FileText, Clock, Camera,
  AlertTriangle, CheckCircle, RefreshCw,
  TrendingUp, TrendingDown, Minus, MessageSquare,
} from 'lucide-react';
import { cn, formatDate, formatCurrency, formatNumber } from '@/lib/utils';
import { RecordMilkModal } from './RecordMilkModal';
import { AddHealthRecordModal } from './AddHealthRecordModal';
import { AddCalfModal } from './AddCalfModal';
import { RecordObservationModal } from '../health/RecordObservationModal';
import { ConfirmDoseModal } from '../health/ConfirmDoseModal';
import { CowJournal } from './CowJournal';
import { PhotoUpload } from './PhotoUpload';
import { EarTagHistory } from './EarTagHistory';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

function getToken() {
  if (typeof document === 'undefined') return null;
  return document.cookie.match(/hrg_session=([^;]+)/)?.[1] ?? null;
}

async function apiCall<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, { headers: { 'Content-Type': 'application/json', ...(token?{Authorization:`Bearer ${token}`}:{}) }, ...options });
  const data = await res.json();
  if (!res.ok) throw new Error((data as any).error || 'API error');
  return data as T;
}

interface WithholdingRecord { id: string; medicine_name: string; withholding_days: number; start_date: string; release_date: string; status: string; }
interface Cow {
  id: string; cow_id: string; ear_tag?: string; name?: string; breed?: string; birth_date?: string; purchase_date?: string;
  purchase_price?: number; shed?: string; section?: string; lactation_no?: number; status: string; notes?: string;
  photo_url?: string; gender?: string; health_status?: string; today_milk?: number; calf_count?: number;
  active_prescriptions?: number; next_medicine_due?: string; created_at?: string;
  withholding_active?: boolean|number; withholding?: WithholdingRecord|null;
}
interface MilkRecord { id: string; collection_date: string; morning_qty: number; evening_qty: number; rejected_qty?: number; fat_percent?: number; snf_percent?: number; notes?: string; }
interface HealthRecord { id: string; record_type: string; record_date: string; symptoms?: string; diagnosis?: string; treatment?: string; vet_name?: string; cost?: number; notes?: string; }
interface BreedingRecord { id: string; event_type: string; event_date: string; bull_name?: string; expected_calving?: string; outcome?: string; notes?: string; }
interface CalfRecord { id: string; calf_id: string; name?: string; sex?: string; birth_date?: string; breed?: string; birth_weight?: number; shed?: string; status?: string; mother_id?: string; }
interface Prescription { id: string; medicine_name?: string; prescribed_date: string; dosage?: string; frequency?: string; duration_days?: number; status?: string; vet_name?: string; }
interface MedAdmin { id: string; medicine_name?: string; administered_date: string; dosage?: string; administered_by?: string; notes?: string; }
interface FeedRecord { id: string; feed_date: string; feed_type?: string; quantity_kg?: number; cost?: number; notes?: string; }
interface CleaningLog { id: string; log_date: string; cleaned_by?: string; cleaning_type?: string; notes?: string; }

interface CowDetailClientProps {
  cowId: string; initialCow: Cow; initialMilk: MilkRecord[];
  initialHealth: HealthRecord[]; initialBreeding: BreedingRecord[]; initialCalves?: CalfRecord[];
}

const cowStatusConfig: Record<string,{label:string;className:string}> = {
  active:{label:'Active',className:'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'},
  dry:{label:'Dry',className:'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'},
  pregnant:{label:'Pregnant',className:'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'},
  sold:{label:'Sold',className:'bg-gray-100 text-gray-500'},
  dead:{label:'Dead',className:'bg-red-100 text-red-700'},
};
const healthStatusConfig: Record<string,{label:string;className:string;dot:string}> = {
  healthy:{label:'Healthy',className:'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',dot:'bg-green-500'},
  sick:{label:'Sick',className:'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',dot:'bg-red-500'},
  under_treatment:{label:'Under Treatment',className:'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',dot:'bg-amber-500'},
  recovering:{label:'Recovering',className:'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',dot:'bg-blue-500'},
};
const recordTypeConfig: Record<string,{label:string;className:string}> = {
  examination:{label:'Exam',className:'bg-blue-100 text-blue-700'}, vaccination:{label:'Vaccine',className:'bg-green-100 text-green-700'},
  treatment:{label:'Treatment',className:'bg-orange-100 text-orange-700'}, surgery:{label:'Surgery',className:'bg-red-100 text-red-700'},
  deworming:{label:'Deworming',className:'bg-purple-100 text-purple-700'},
};
const breedingEventConfig: Record<string,{label:string;className:string}> = {
  heat:{label:'Heat',className:'bg-pink-100 text-pink-700'}, insemination:{label:'AI',className:'bg-purple-100 text-purple-700'},
  pregnancy_check:{label:'Preg. Check',className:'bg-blue-100 text-blue-700'}, calving:{label:'Calving',className:'bg-green-100 text-green-700'},
  abortion:{label:'Abortion',className:'bg-red-100 text-red-700'},
};

type Tab = 'overview'|'milk'|'calves'|'health'|'medicines'|'feed'|'breeding'|'activities'|'cleaning'|'expenses'|'documents'|'journal'|'history';

function calcAge(d?: string): string {
  if (!d) return '—';
  const months=(new Date().getFullYear()-new Date(d).getFullYear())*12+(new Date().getMonth()-new Date(d).getMonth());
  if (months<1) return 'Newborn'; if (months<24) return `${months} months`;
  return `${Math.floor(months/12)} yrs ${months%12} mo`;
}

function MilkSparkline({ records }: { records: MilkRecord[] }) {
  const last7=[...records].sort((a,b)=>a.collection_date.localeCompare(b.collection_date)).slice(-7);
  if(last7.length<2)return null;
  const vals=last7.map(r=>(r.morning_qty||0)+(r.evening_qty||0));
  const max=Math.max(...vals,1), min=Math.min(...vals), W=80, H=28;
  const pts=vals.map((v,i)=>`${(i/(vals.length-1))*W},${H-((v-min)/(max-min||1))*H}`).join(' ');
  return <svg width={W} height={H} className="inline-block"><polyline points={pts} fill="none" stroke="#176B4A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function CowDetailClient({ cowId, initialCow, initialMilk, initialHealth, initialBreeding, initialCalves=[] }: CowDetailClientProps) {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [showMilkModal, setShowMilkModal] = useState(false);
  const [showHealthModal, setShowHealthModal] = useState(false);
  const [showCalfModal, setShowCalfModal] = useState(false);
  const [showObsModal, setShowObsModal] = useState(false);
  const [confirmDose, setConfirmDose] = useState<any>(null);

  const { data: cowData } = useQuery({ queryKey: ['cow', cowId], queryFn: () => apiCall<any>(`/api/v1/dairy/cows/${cowId}`).then(d=>(d as any)?.data??d), initialData: initialCow });
  const cow: Cow = cowData ?? initialCow;
  const cowDisplayName = cow.name || cow.cow_id || cow.id;
  const statusCfg = cowStatusConfig[cow.status] ?? cowStatusConfig.active;
  const healthCfg = healthStatusConfig[cow.health_status ?? 'healthy'] ?? healthStatusConfig.healthy;

  const { data: milkRecords=[] } = useQuery({ queryKey: ['cow-milk', cowId], queryFn: () => apiCall<any>(`/api/v1/dairy/cows/${cowId}/milk`).then(d=>Array.isArray(d)?d:(d as any)?.data??[]), initialData: initialMilk });
  const { data: healthRecords=[], refetch: refetchHealth } = useQuery({ queryKey: ['cow-health', cowId], queryFn: () => apiCall<any>(`/api/v1/dairy/cows/${cowId}/health`).then(d=>Array.isArray(d)?d:(d as any)?.data??[]), initialData: initialHealth });
  const { data: breedingRecords=[] } = useQuery({ queryKey: ['cow-breeding', cowId], queryFn: () => apiCall<any>(`/api/v1/dairy/cows/${cowId}/breeding`).then(d=>Array.isArray(d)?d:(d as any)?.data??[]), initialData: initialBreeding });
  const { data: calvesData, isLoading: calvesLoading, error: calvesError, refetch: refetchCalves } = useQuery({ queryKey: ['calves', cowId], queryFn: () => apiCall<any>(`/api/v1/dairy/calves?mother_id=${cowId}`).then(d=>Array.isArray(d)?d:(d as any)?.data??[]), enabled: activeTab==='calves', initialData: initialCalves.length>0?initialCalves:undefined });
  const calves: CalfRecord[] = calvesData ?? initialCalves;

  const { data: prescriptions=[], isLoading: rxLoading, error: rxError, refetch: refetchRx } = useQuery({ queryKey: ['cow-prescriptions', cowId], queryFn: () => apiCall<any>(`/api/v1/medicines/prescriptions?entity_type=cow&entity_id=${cowId}`).then(d=>Array.isArray(d)?d:(d as any)?.data??[]), enabled: activeTab==='medicines' });
  const { data: medAdmins=[], isLoading: adminLoading } = useQuery({ queryKey: ['cow-med-admins', cowId], queryFn: () => apiCall<any>(`/api/v1/medicines/administrations?entity_type=cow&entity_id=${cowId}`).then(d=>Array.isArray(d)?d:(d as any)?.data??[]), enabled: activeTab==='medicines' });
  const { data: feedRecords=[], isLoading: feedLoading, error: feedError, refetch: refetchFeed } = useQuery({ queryKey: ['cow-feed', cowId], queryFn: () => apiCall<any>(`/api/v1/feed/distribution?entity_type=cow&entity_id=${cowId}`).then(d=>Array.isArray(d)?d:(d as any)?.data??[]), enabled: activeTab==='feed' });
  const { data: cleaningLogs=[], isLoading: cleaningLoading, error: cleaningError, refetch: refetchCleaning } = useQuery({ queryKey: ['cow-cleaning', cowId], queryFn: () => apiCall<any>(`/api/v1/cleaning/logs?entity_id=${cowId}`).then(d=>Array.isArray(d)?d:(d as any)?.data??[]), enabled: activeTab==='cleaning' });

  const tabs: { id: Tab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id:'overview', label:'Overview', icon:<Info className="w-4 h-4" /> },
    { id:'milk', label:'Milk', icon:<Milk className="w-4 h-4" />, count:milkRecords.length },
    { id:'calves', label:'Calves', icon:<Baby className="w-4 h-4" />, count:cow.calf_count??calves.length },
    { id:'health', label:'Health', icon:<Heart className="w-4 h-4" />, count:healthRecords.length },
    { id:'medicines', label:'Medicines', icon:<Pill className="w-4 h-4" />, count:cow.active_prescriptions },
    { id:'feed', label:'Feed', icon:<Utensils className="w-4 h-4" /> },
    { id:'breeding', label:'Breeding', icon:<Dna className="w-4 h-4" />, count:breedingRecords.length },
    { id:'activities', label:'Activities', icon:<ClipboardList className="w-4 h-4" /> },
    { id:'cleaning', label:'Cleaning', icon:<Droplets className="w-4 h-4" /> },
    { id:'expenses', label:'Expenses', icon:<DollarSign className="w-4 h-4" /> },
    { id:'documents', label:'Documents', icon:<FileText className="w-4 h-4" /> },
    { id:'journal', label:'Journal', icon:<MessageSquare className="w-4 h-4" /> },
    { id:'history', label:'History', icon:<Clock className="w-4 h-4" /> },
  ];

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <Link href="/dairy/cows" className="inline-flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 mb-4">
          <ArrowLeft className="w-4 h-4" />Back to Cow Register
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <PhotoUpload currentUrl={cow.photo_url} entityType="cow" entityId={cow.id}
              onUpload={async (url) => { await apiCall(`/api/v1/dairy/cows/${cow.id}`, { method:'PATCH', body:JSON.stringify({photo_url:url}) }); qc.invalidateQueries({queryKey:['cow',cowId]}); }}
              shape="rect" size="lg" placeholder="🐄" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{cowDisplayName}</h1>
                <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', statusCfg.className)}>{statusCfg.label}</span>
                {cow.health_status && <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium flex items-center gap-1', healthCfg.className)}><span className={cn('w-1.5 h-1.5 rounded-full', healthCfg.dot)} />{healthCfg.label}</span>}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{cow.cow_id}{cow.ear_tag&&` · Tag: ${cow.ear_tag}`}{cow.breed&&` · ${cow.breed}`}{cow.shed&&` · Shed ${cow.shed}`}</p>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button onClick={()=>setShowHealthModal(true)} className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-lg transition-colors"><Heart className="w-4 h-4" />Health Record</button>
            <button onClick={()=>setShowMilkModal(true)} className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"><Milk className="w-4 h-4" />Record Milk</button>
          </div>
        </div>
      </div>

      <div className="border-b border-gray-200 dark:border-gray-800 overflow-x-auto">
        <nav className="flex gap-0.5 -mb-px min-w-max">
          {tabs.map(tab => (
            <button key={tab.id} onClick={()=>setActiveTab(tab.id)}
              className={cn('flex items-center gap-1.5 px-3 py-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap',
                activeTab===tab.id?'border-[#176B4A] text-[#176B4A] dark:text-green-400':'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200')}>
              {tab.icon}{tab.label}
              {tab.count!==undefined&&tab.count>0&&<span className={cn('ml-0.5 text-xs px-1.5 py-0.5 rounded-full', activeTab===tab.id?'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400':'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400')}>{tab.count}</span>}
            </button>
          ))}
        </nav>
      </div>

      <div>
        {/* OVERVIEW */}
        {activeTab==='overview' && (
          <div className="space-y-6">
            {(cow.withholding_active===true||cow.withholding_active===1) && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 flex items-start gap-3">
                <AlertTriangle className="text-red-500 mt-0.5 flex-shrink-0" size={20} />
                <div>
                  <p className="font-semibold text-red-700 dark:text-red-300">⚠️ Milk Withholding Active</p>
                  <p className="text-red-600 dark:text-red-400 text-sm mt-0.5">
                    This cow is under a veterinary withholding period. Milk is <strong>NOT saleable</strong> until{' '}
                    {cow.withholding?.release_date?formatDate(cow.withholding.release_date):'further notice'}.{cow.withholding?.medicine_name&&` (${cow.withholding.medicine_name})`}
                  </p>
                </div>
              </div>
            )}
            {cow.active_prescriptions&&cow.active_prescriptions>0&&(
              <div className="flex items-start gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl">
                <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">{cow.active_prescriptions} Active Prescription{cow.active_prescriptions>1?'s':''}</p>
                  {cow.next_medicine_due&&<p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">Next dose due: {formatDate(cow.next_medicine_due)}</p>}
                </div>
                <button onClick={()=>setActiveTab('medicines')} className="ml-auto text-xs text-amber-700 dark:text-amber-400 underline">View</button>
              </div>
            )}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-800 rounded-xl p-4">
                <p className="text-xs text-gray-500 dark:text-gray-400">Today's Milk</p>
                <p className="text-2xl font-bold text-green-700 dark:text-green-400 mt-1">{formatNumber(cow.today_milk??0,1)} L</p>
                <p className="text-xs text-gray-400 mt-1">morning + evening</p>
              </div>
              <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-xl p-4">
                <p className="text-xs text-gray-500 dark:text-gray-400">Lactation No.</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{cow.lactation_no??'—'}</p>
              </div>
              <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-xl p-4">
                <p className="text-xs text-gray-500 dark:text-gray-400">Calves</p>
                <p className="text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1">{cow.calf_count??calves.length??0}</p>
                <button onClick={()=>setActiveTab('calves')} className="text-xs text-amber-600 hover:underline mt-1">View all</button>
              </div>
              <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-xl p-4">
                <p className="text-xs text-gray-500 dark:text-gray-400">Age</p>
                <p className="text-lg font-bold text-gray-900 dark:text-white mt-1 leading-tight">{calcAge(cow.birth_date)}</p>
                <p className="text-xs text-gray-400 mt-1">{cow.birth_date?formatDate(cow.birth_date):'—'}</p>
              </div>
            </div>
            <EarTagHistory entityType="cow" entityId={cow.id} currentTag={cow.ear_tag} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2"><Tag className="w-4 h-4 text-amber-500" />Identity</h3>
                <dl className="space-y-3">
                  <DR label="Cow ID" value={cow.cow_id} /><DR label="Ear Tag" value={cow.ear_tag} /><DR label="Name" value={cow.name} />
                  <DR label="Breed" value={cow.breed} /><DR label="Gender" value={cow.gender} />
                  <DR label="Status" value={<span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', statusCfg.className)}>{statusCfg.label}</span>} />
                  <DR label="Health" value={cow.health_status?<span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', healthCfg.className)}>{healthCfg.label}</span>:undefined} />
                  <DR label="Lactation No" value={cow.lactation_no?.toString()} />
                </dl>
              </div>
              <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2"><Layers className="w-4 h-4 text-amber-500" />Location & Purchase</h3>
                <dl className="space-y-3">
                  <DR label="Shed" value={cow.shed} /><DR label="Section" value={cow.section} />
                  <DR label="Birth Date" value={cow.birth_date?formatDate(cow.birth_date):undefined} />
                  <DR label="Age" value={calcAge(cow.birth_date)} />
                  <DR label="Purchase Date" value={cow.purchase_date?formatDate(cow.purchase_date):undefined} />
                  <DR label="Purchase Price" value={cow.purchase_price?formatCurrency(cow.purchase_price):undefined} />
                  <DR label="Registered" value={cow.created_at?formatDate(cow.created_at):undefined} />
                </dl>
              </div>
            </div>
            {milkRecords.length>=2&&(
              <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2"><BarChart2 className="w-4 h-4 text-blue-500" />Last 7 Days Milk Trend</h3>
                <div className="flex items-end gap-4">
                  <MilkSparkline records={milkRecords} />
                  <div className="text-xs text-gray-400">Avg: {formatNumber(milkRecords.slice(-7).reduce((s:number,r:MilkRecord)=>s+(r.morning_qty||0)+(r.evening_qty||0),0)/Math.min(7,milkRecords.length),1)} L/day</div>
                </div>
              </div>
            )}
            {cow.notes&&<div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5"><h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2 flex items-center gap-2"><Info className="w-4 h-4 text-amber-500" />Notes</h3><p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{cow.notes}</p></div>}
          </div>
        )}

        {/* MILK */}
        {activeTab==='milk'&&(
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2"><Milk className="w-4 h-4 text-blue-500" />Milk Records (Last 90 days)</h3>
              <button onClick={()=>setShowMilkModal(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"><Milk className="w-3.5 h-3.5" />Record Milk</button>
            </div>
            {milkRecords.length>0?(
              <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-400"><th className="text-left px-4 py-3">Date</th><th className="text-right px-3 py-3">Morning (L)</th><th className="text-right px-3 py-3">Evening (L)</th><th className="text-right px-3 py-3">Total (L)</th><th className="text-right px-3 py-3">Rejected</th><th className="text-right px-3 py-3">Fat %</th><th className="text-right px-4 py-3">Trend</th></tr></thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {(milkRecords as MilkRecord[]).slice(0,90).map((r,i,arr)=>{
                  const total=(r.morning_qty||0)+(r.evening_qty||0);
                  const prev=i>0?(arr[i-1].morning_qty||0)+(arr[i-1].evening_qty||0):null;
                  const trend=prev===null?null:total>prev?'up':total<prev?'down':'flat';
                  return <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{formatDate(r.collection_date)}</td>
                    <td className="px-3 py-3 text-right text-blue-600 font-mono">{formatNumber(r.morning_qty,1)}</td>
                    <td className="px-3 py-3 text-right text-purple-600 font-mono">{formatNumber(r.evening_qty,1)}</td>
                    <td className="px-3 py-3 text-right font-mono font-semibold text-gray-900 dark:text-white">{formatNumber(total,1)}</td>
                    <td className="px-3 py-3 text-right text-red-500 font-mono">{r.rejected_qty?formatNumber(r.rejected_qty,1):'—'}</td>
                    <td className="px-3 py-3 text-right text-gray-500 font-mono">{r.fat_percent?`${r.fat_percent}%`:'—'}</td>
                    <td className="px-4 py-3 text-right">{trend==='up'&&<TrendingUp className="w-4 h-4 text-green-500 inline" />}{trend==='down'&&<TrendingDown className="w-4 h-4 text-red-500 inline" />}{trend==='flat'&&<Minus className="w-4 h-4 text-gray-400 inline" />}</td>
                  </tr>;
                })}
              </tbody></table></div>
            ):<ES icon={<Milk className="w-10 h-10" />} message="No milk records yet"><button onClick={()=>setShowMilkModal(true)} className="text-sm text-blue-600 hover:underline">Record first milk</button></ES>}
          </div>
        )}

        {/* CALVES */}
        {activeTab==='calves'&&(
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2"><Baby className="w-4 h-4 text-amber-500" />Calves of {cowDisplayName}</h3>
              <button onClick={()=>setShowCalfModal(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#176B4A] hover:bg-green-700 rounded-lg transition-colors"><Baby className="w-3.5 h-3.5" />Add Calf</button>
            </div>
            {calvesLoading&&<SK />}{calvesError&&<TE onRetry={refetchCalves} />}
            {!calvesLoading&&!calvesError&&calves.length>0?(
              <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-400"><th className="text-left px-4 py-3">Calf ID</th><th className="text-left px-3 py-3">Name</th><th className="text-left px-3 py-3">Sex</th><th className="text-left px-3 py-3">DOB</th><th className="text-left px-3 py-3">Age</th><th className="text-left px-3 py-3">Status</th><th className="text-left px-4 py-3">Actions</th></tr></thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {calves.map(c=><tr key={c.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                  <td className="px-4 py-3 font-mono text-xs text-gray-700 dark:text-gray-300">{c.calf_id}</td>
                  <td className="px-3 py-3 font-medium text-gray-900 dark:text-white">{c.name||'—'}</td>
                  <td className="px-3 py-3"><span className={cn('text-xs px-2 py-0.5 rounded-full font-medium',c.sex==='female'?'bg-pink-100 text-pink-700':'bg-blue-100 text-blue-700')}>{c.sex??'—'}</span></td>
                  <td className="px-3 py-3 text-gray-500">{c.birth_date?formatDate(c.birth_date):'—'}</td>
                  <td className="px-3 py-3 text-gray-500">{calcAge(c.birth_date)}</td>
                  <td className="px-3 py-3"><span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">{c.status??'active'}</span></td>
                  <td className="px-4 py-3"><Link href={`/dairy/calves/${c.id}`} className="text-xs text-[#176B4A] hover:underline">View →</Link></td>
                </tr>)}
              </tbody></table></div>
            ):!calvesLoading&&!calvesError?<ES icon={<Baby className="w-10 h-10" />} message="No calves recorded for this cow"><button onClick={()=>setShowCalfModal(true)} className="text-sm text-green-700 hover:underline">Add first calf</button></ES>:null}
          </div>
        )}

        {/* HEALTH */}
        {activeTab==='health'&&(
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2"><Heart className="w-4 h-4 text-red-500" />Health Records</h3>
              <button onClick={()=>setShowHealthModal(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors"><Heart className="w-3.5 h-3.5" />Add Record</button>
            </div>
            {healthRecords.length>0?(
              <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-400"><th className="text-left px-4 py-3">Date</th><th className="text-left px-3 py-3">Type</th><th className="text-left px-3 py-3">Diagnosis</th><th className="text-left px-3 py-3">Vet</th><th className="text-right px-4 py-3">Cost</th></tr></thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {(healthRecords as HealthRecord[]).map(r=>{const c=recordTypeConfig[r.record_type]||{label:r.record_type,className:'bg-gray-100 text-gray-600'};return<tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50"><td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{formatDate(r.record_date)}</td><td className="px-3 py-3"><span className={cn('text-xs px-2 py-0.5 rounded-full font-medium',c.className)}>{c.label}</span></td><td className="px-3 py-3 text-gray-700 dark:text-gray-300">{r.diagnosis||r.symptoms||'—'}</td><td className="px-3 py-3 text-gray-500">{r.vet_name||'—'}</td><td className="px-4 py-3 text-right font-mono text-gray-900 dark:text-white">{r.cost?formatCurrency(r.cost):'—'}</td></tr>;})}
              </tbody></table></div>
            ):<ES icon={<Heart className="w-10 h-10" />} message="No health records yet"><button onClick={()=>setShowHealthModal(true)} className="text-sm text-red-600 hover:underline">Add first record</button></ES>}
          </div>
        )}

        {/* MEDICINES */}
        {activeTab==='medicines'&&(
          <div className="space-y-6">
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
              <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2"><Pill className="w-4 h-4 text-amber-500" />Active Prescriptions</h3>
                {rxError&&<button onClick={()=>refetchRx()} className="text-xs text-gray-400 flex items-center gap-1"><RefreshCw className="w-3 h-3" />Retry</button>}
              </div>
              {rxLoading&&<SK />}
              {!rxLoading&&(prescriptions as Prescription[]).length>0?(
                <div className="divide-y divide-gray-50 dark:divide-gray-800">
                  {(prescriptions as Prescription[]).map(rx=><div key={rx.id} className="px-4 py-3 flex items-center justify-between"><div><p className="text-sm font-medium text-gray-900 dark:text-white">{rx.medicine_name||'Unknown medicine'}</p><p className="text-xs text-gray-500">{rx.dosage}·{rx.frequency}·{rx.duration_days} days</p><p className="text-xs text-gray-400">{rx.vet_name&&`Dr. ${rx.vet_name}·`}{formatDate(rx.prescribed_date)}</p></div><span className={cn('text-xs px-2 py-0.5 rounded-full font-medium',rx.status==='active'?'bg-green-100 text-green-700':'bg-gray-100 text-gray-500')}>{rx.status??'active'}</span></div>)}
                </div>
              ):!rxLoading?<ES icon={<Pill className="w-8 h-8" />} message="No active prescriptions" />:null}
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
              <div className="p-4 border-b border-gray-100 dark:border-gray-800"><h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2"><CheckCircle className="w-4 h-4 text-green-500" />Administration History</h3></div>
              {adminLoading&&<SK />}
              {!adminLoading&&(medAdmins as MedAdmin[]).length>0?(
                <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-400"><th className="text-left px-4 py-3">Date</th><th className="text-left px-3 py-3">Medicine</th><th className="text-left px-3 py-3">Dosage</th><th className="text-left px-4 py-3">Given By</th></tr></thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">{(medAdmins as MedAdmin[]).map(a=><tr key={a.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50"><td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{formatDate(a.administered_date)}</td><td className="px-3 py-3 text-gray-700 dark:text-gray-300">{a.medicine_name||'—'}</td><td className="px-3 py-3 text-gray-500">{a.dosage||'—'}</td><td className="px-4 py-3 text-gray-500">{a.administered_by||'—'}</td></tr>)}</tbody></table></div>
              ):!adminLoading?<ES icon={<CheckCircle className="w-8 h-8" />} message="No administration records" />:null}
            </div>
          </div>
        )}

        {activeTab==='feed'&&(<div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800"><div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800"><h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2"><Utensils className="w-4 h-4 text-orange-500" />Feed Distribution</h3>{feedError&&<button onClick={()=>refetchFeed()} className="text-xs text-gray-400 flex items-center gap-1"><RefreshCw className="w-3 h-3" />Retry</button>}</div>{feedLoading&&<SK />}{!feedLoading&&!feedError&&(feedRecords as FeedRecord[]).length>0?(<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-400"><th className="text-left px-4 py-3">Date</th><th className="text-left px-3 py-3">Feed Type</th><th className="text-right px-3 py-3">Qty (kg)</th><th className="text-right px-4 py-3">Cost</th></tr></thead><tbody className="divide-y divide-gray-50 dark:divide-gray-800">{(feedRecords as FeedRecord[]).map(f=><tr key={f.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50"><td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{formatDate(f.feed_date)}</td><td className="px-3 py-3 text-gray-700 dark:text-gray-300">{f.feed_type||'—'}</td><td className="px-3 py-3 text-right font-mono text-gray-900 dark:text-white">{f.quantity_kg?formatNumber(f.quantity_kg,1):'—'}</td><td className="px-4 py-3 text-right font-mono text-gray-900 dark:text-white">{f.cost?formatCurrency(f.cost):'—'}</td></tr>)}</tbody></table></div>):!feedLoading?<ES icon={<Utensils className="w-10 h-10" />} message="No feed records found" />:null}{feedError&&<TE onRetry={refetchFeed} />}</div>)}

        {activeTab==='breeding'&&(<div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800"><div className="p-4 border-b border-gray-100 dark:border-gray-800"><h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2"><Dna className="w-4 h-4 text-purple-500" />Breeding Events</h3></div>{breedingRecords.length>0?(<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-400"><th className="text-left px-4 py-3">Date</th><th className="text-left px-3 py-3">Event</th><th className="text-left px-3 py-3">Bull/Sire</th><th className="text-left px-3 py-3">Exp. Calving</th><th className="text-left px-4 py-3">Outcome</th></tr></thead><tbody className="divide-y divide-gray-50 dark:divide-gray-800">{(breedingRecords as BreedingRecord[]).map(r=>{const e=breedingEventConfig[r.event_type]||{label:r.event_type,className:'bg-gray-100 text-gray-600'};return<tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50"><td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{formatDate(r.event_date)}</td><td className="px-3 py-3"><span className={cn('text-xs px-2 py-0.5 rounded-full font-medium',e.className)}>{e.label}</span></td><td className="px-3 py-3 text-gray-700 dark:text-gray-300">{r.bull_name||'—'}</td><td className="px-3 py-3 text-gray-500">{r.expected_calving?formatDate(r.expected_calving):'—'}</td><td className="px-4 py-3 text-gray-500">{r.outcome||'—'}</td></tr>;})} </tbody></table></div>):<ES icon={<Dna className="w-10 h-10" />} message="No breeding events recorded" />}</div>)}

        {activeTab==='activities'&&(<div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-10 text-center"><ClipboardList className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" /><p className="text-sm text-gray-400">Activity records coming soon</p></div>)}

        {activeTab==='cleaning'&&(<div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800"><div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800"><h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2"><Droplets className="w-4 h-4 text-cyan-500" />Cleaning Logs</h3>{cleaningError&&<button onClick={()=>refetchCleaning()} className="text-xs text-gray-400 flex items-center gap-1"><RefreshCw className="w-3 h-3" />Retry</button>}</div>{cleaningLoading&&<SK />}{!cleaningLoading&&!cleaningError&&(cleaningLogs as CleaningLog[]).length>0?(<div className="divide-y divide-gray-50 dark:divide-gray-800">{(cleaningLogs as CleaningLog[]).map(l=><div key={l.id} className="px-4 py-3 flex items-center justify-between"><div><p className="text-sm font-medium text-gray-900 dark:text-white">{l.cleaning_type||'Cleaning'}</p><p className="text-xs text-gray-400">{l.cleaned_by&&`By ${l.cleaned_by}·`}{formatDate(l.log_date)}</p></div>{l.notes&&<p className="text-xs text-gray-500 max-w-xs text-right">{l.notes}</p>}</div>)}</div>):!cleaningLoading?<ES icon={<Droplets className="w-10 h-10" />} message="No cleaning logs found" />:null}{cleaningError&&<TE onRetry={refetchCleaning} />}</div>)}

        {activeTab==='expenses'&&(<div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-10 text-center"><DollarSign className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" /><p className="text-sm text-gray-400">Expense rollup coming soon</p></div>)}

        {activeTab==='documents'&&(
          <div className="space-y-4">
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2"><Camera className="w-4 h-4 text-amber-500" />Profile Photo</h3>
              <div className="flex items-center gap-6">
                <PhotoUpload currentUrl={cow.photo_url} entityType="cow" entityId={cow.id}
                  onUpload={async url=>{await apiCall(`/api/v1/dairy/cows/${cow.id}`,{method:'PATCH',body:JSON.stringify({photo_url:url})});qc.invalidateQueries({queryKey:['cow',cowId]});}}
                  shape="rect" size="lg" placeholder="🐄" />
                <div className="text-xs text-gray-400 space-y-1"><p>Click photo to upload new one.</p><p>Max 10MB · JPG, PNG, WebP.</p></div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-10 text-center"><FileText className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" /><p className="text-sm text-gray-400">Document attachments coming soon</p></div>
          </div>
        )}

        {activeTab==='journal'&&<CowJournal entityType="cow" entityId={cow.id} />}

        {activeTab==='history'&&(
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
            <div className="p-4 border-b border-gray-100 dark:border-gray-800"><h3 className="font-semibold text-gray-900 dark:text-white text-sm flex items-center gap-2"><Clock className="w-4 h-4 text-gray-500" />Chronological Timeline</h3></div>
            {(()=>{
              type TL={date:string;type:string;label:string;detail:string;color:string};
              const items:TL[]=[
                ...milkRecords.map((r:MilkRecord)=>({date:r.collection_date,type:'milk',label:'Milk Collection',detail:`${formatNumber((r.morning_qty||0)+(r.evening_qty||0),1)} L`,color:'bg-blue-500'})),
                ...healthRecords.map((r:HealthRecord)=>({date:r.record_date,type:'health',label:recordTypeConfig[r.record_type]?.label??r.record_type,detail:r.diagnosis||r.symptoms||'',color:'bg-red-500'})),
                ...breedingRecords.map((r:BreedingRecord)=>({date:r.event_date,type:'breeding',label:breedingEventConfig[r.event_type]?.label??r.event_type,detail:r.bull_name||r.outcome||'',color:'bg-purple-500'})),
                ...calves.map((c:CalfRecord)=>({date:c.birth_date??'',type:'calf',label:'Calf Born',detail:c.name?`${c.name} (${c.sex??''})`:c.calf_id,color:'bg-amber-500'})),
              ].filter(i=>!!i.date).sort((a,b)=>b.date.localeCompare(a.date));
              if(items.length===0)return<ES icon={<Clock className="w-10 h-10" />} message="No events recorded yet" />;
              return<div className="p-4 space-y-3">{items.map((item,idx)=><div key={idx} className="flex gap-3 items-start"><div className={cn('w-2 h-2 rounded-full mt-2 flex-shrink-0',item.color)} /><div><p className="text-xs text-gray-400">{formatDate(item.date)}</p><p className="text-sm font-medium text-gray-900 dark:text-white">{item.label}</p>{item.detail&&<p className="text-xs text-gray-500">{item.detail}</p>}</div></div>)}</div>;
            })()}
          </div>
        )}
      </div>

      {showMilkModal&&<RecordMilkModal cowId={cowId} cowName={cowDisplayName} onClose={()=>setShowMilkModal(false)} />}
      {showHealthModal&&<AddHealthRecordModal cowId={cowId} cowName={cowDisplayName} onClose={()=>{setShowHealthModal(false);refetchHealth();}} />}
      {showCalfModal&&<AddCalfModal motherId={cowId} motherName={cowDisplayName} onClose={()=>{setShowCalfModal(false);refetchCalves();qc.invalidateQueries({queryKey:['cow',cowId]});}} />}
    </div>
  );
}

function DR({label,value}:{label:string;value?:string|React.ReactNode}){
  if(value===undefined||value===null||value==='')return null;
  return <div className="flex items-start justify-between gap-4"><dt className="text-xs text-gray-500 dark:text-gray-400 flex-shrink-0 w-32">{label}</dt><dd className="text-xs font-medium text-gray-900 dark:text-white text-right">{value}</dd></div>;
}
function SK(){return<div className="p-4 space-y-3">{[...Array(4)].map((_,i)=><div key={i} className="animate-pulse h-10 bg-gray-100 dark:bg-gray-800 rounded" />)}</div>;}
function TE({onRetry}:{onRetry:()=>void}){return<div className="p-8 text-center"><AlertTriangle className="w-8 h-8 text-red-400 mx-auto mb-2" /><p className="text-sm text-gray-500 mb-3">Failed to load data</p><button onClick={onRetry} className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:underline"><RefreshCw className="w-3.5 h-3.5" />Try again</button></div>;}
function ES({icon,message,children}:{icon:React.ReactNode;message:string;children?:React.ReactNode}){return<div className="p-10 text-center"><div className="text-gray-200 dark:text-gray-700 mx-auto mb-3 w-10 h-10 flex items-center justify-center">{icon}</div><p className="text-sm text-gray-400 mb-2">{message}</p>{children}</div>;}
