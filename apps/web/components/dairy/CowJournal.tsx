'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Send, Paperclip, Pin, Reply, Trash2, Edit3, Calendar, Eye,
  Image as ImageIcon, FileText, Mic, Film, CheckCircle, AlertCircle,
  RefreshCw, X, ChevronDown, ChevronUp, MessageSquare,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

function getToken() {
  if (typeof document === 'undefined') return null;
  return document.cookie.match(/hrg_session=([^;]+)/)?.[1] ?? null;
}

function getStoredUserId(): string {
  if (typeof localStorage === 'undefined') return '';
  try { const raw = localStorage.getItem('hrg_user'); if (raw) return JSON.parse(raw)?.id ?? ''; } catch {}
  return '';
}

async function apiCall<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, { headers: { 'Content-Type': 'application/json', ...(token?{Authorization:`Bearer ${token}`}:{}) }, ...options });
  const data = await res.json();
  if (!res.ok) throw new Error((data as any).error || 'API error');
  return data as T;
}

async function uploadAttachment(file: File, entityType: string, entityId: string) {
  const token = getToken();
  const fd = new FormData();
  fd.append('file', file); fd.append('entity_type', entityType); fd.append('entity_id', entityId);
  const res = await fetch(`${API_URL}/api/v1/documents/upload`, { method: 'POST', headers: token?{Authorization:`Bearer ${token}`}:{}, body: fd });
  const json = await res.json() as { success: boolean; data?: { url: string; file_name: string; file_type: string }; error?: string };
  if (!res.ok || !json.success) throw new Error(json.error ?? 'Upload failed');
  return json.data!;
}

interface Attachment { type: 'image'|'audio'|'video'|'document'; url: string; name: string; size?: number; }

interface JournalEntry {
  id: string; content: string;
  entry_type: 'note'|'observation'|'instruction'|'reminder'|'system'|'converted';
  attachments: Attachment[]; is_pinned: number|boolean; is_edited: number|boolean;
  visibility: string; follow_up_date?: string; follow_up_done?: number|boolean;
  parent_id?: string; reply_count?: number;
  linked_record_type?: string; linked_record_id?: string;
  created_by: string; created_by_name: string; created_at: string; updated_at: string;
}

export interface CowJournalProps { entityType: 'cow'|'calf'; entityId: string; }

const entryTypeConfig: Record<string, { label: string; className: string }> = {
  note:        { label:'Note',        className:'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300' },
  observation: { label:'Observation', className:'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
  instruction: { label:'Instruction', className:'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
  reminder:    { label:'Reminder',    className:'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' },
  system:      { label:'System',      className:'bg-green-100 text-green-700' },
  converted:   { label:'Converted',   className:'bg-teal-100 text-teal-700' },
};

function fmt(ts: string) { return new Date(ts).toLocaleString('en-IN', { timeZone:'Asia/Kolkata', hour:'2-digit', minute:'2-digit', day:'numeric', month:'short' }); }
function initials(name: string) { return name.split(' ').map(w=>w[0]??'').join('').slice(0,2).toUpperCase(); }
function mimeToType(mime: string): Attachment['type'] { if (mime.startsWith('image/')) return 'image'; if (mime.startsWith('audio/')) return 'audio'; if (mime.startsWith('video/')) return 'video'; return 'document'; }

function AttachIcon({ type }: { type: Attachment['type'] }) {
  if (type==='image') return <ImageIcon className="w-4 h-4" />;
  if (type==='audio') return <Mic className="w-4 h-4" />;
  if (type==='video') return <Film className="w-4 h-4" />;
  return <FileText className="w-4 h-4" />;
}

function ConvertModal({ entry, entityType, entityId, onClose, onSuccess }: { entry: JournalEntry; entityType: string; entityId: string; onClose: ()=>void; onSuccess: ()=>void }) {
  const [targetType, setTargetType] = useState<'health_observation'|'task'>('health_observation');
  const [taskTitle, setTaskTitle] = useState('');
  const [err, setErr] = useState<string|null>(null);
  const [loading, setLoading] = useState(false);
  const convert = async () => {
    setErr(null); setLoading(true);
    try {
      await apiCall(`/api/v1/journal/${entityType}/${entityId}/${entry.id}/convert`, { method:'POST', body: JSON.stringify({ target_type: targetType, title: taskTitle||undefined, record_date: new Date().toISOString().split('T')[0] }) });
      onSuccess(); onClose();
    } catch (e: unknown) { setErr(e instanceof Error ? e.message : 'Failed'); }
    finally { setLoading(false); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-900 dark:text-white">Convert to Formal Record</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="mb-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-xl text-sm text-gray-700 dark:text-gray-300 max-h-24 overflow-y-auto">{entry.content}</div>
        <div className="space-y-3 mb-4">
          <div className="flex gap-3">
            {(['health_observation','task'] as const).map(t => (
              <button key={t} onClick={() => setTargetType(t)}
                className={cn('flex-1 py-2.5 px-3 rounded-xl text-sm font-medium border-2 transition-colors', targetType===t?'border-[#176B4A] bg-green-50 dark:bg-green-900/20 text-[#176B4A]':'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300')}>
                {t==='health_observation'?'🏥 Health Record':'✅ Task'}
              </button>
            ))}
          </div>
          {targetType==='task' && <input type="text" placeholder="Task title (optional)" value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#176B4A]" />}
        </div>
        {err && <p className="text-xs text-red-600 mb-3">{err}</p>}
        <div className="flex gap-2 justify-end">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">Cancel</button>
          <button onClick={convert} disabled={loading} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#176B4A] hover:bg-green-700 disabled:opacity-50 rounded-xl transition-colors">
            {loading && <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}Convert
          </button>
        </div>
      </div>
    </div>
  );
}

function Bubble({ entry, currentUserId, entityType, entityId, onReply, onRefetch }: { entry: JournalEntry; currentUserId: string; entityType: string; entityId: string; onReply: (e: JournalEntry)=>void; onRefetch: ()=>void }) {
  const qc = useQueryClient();
  const isOwn = entry.created_by === currentUserId;
  const [showReplies, setShowReplies] = useState(false);
  const [convertTarget, setConvertTarget] = useState<JournalEntry|null>(null);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(entry.content);
  const pinned = entry.is_pinned===1||entry.is_pinned===true;
  const typeCfg = entryTypeConfig[entry.entry_type] ?? entryTypeConfig.note;

  const deleteMut = useMutation({ mutationFn: () => apiCall(`/api/v1/journal/${entityType}/${entityId}/${entry.id}`, { method:'DELETE' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['journal', entityType, entityId] }) });
  const pinMut = useMutation({ mutationFn: () => apiCall(`/api/v1/journal/${entityType}/${entityId}/${entry.id}`, { method:'PATCH', body: JSON.stringify({ is_pinned: !pinned }) }), onSuccess: () => qc.invalidateQueries({ queryKey: ['journal', entityType, entityId] }) });
  const editMut = useMutation({ mutationFn: (content: string) => apiCall(`/api/v1/journal/${entityType}/${entityId}/${entry.id}`, { method:'PATCH', body: JSON.stringify({ content }) }), onSuccess: () => { setEditing(false); qc.invalidateQueries({ queryKey: ['journal', entityType, entityId] }); } });
  const followupMut = useMutation({ mutationFn: () => apiCall(`/api/v1/journal/${entityType}/${entityId}/${entry.id}/followup`, { method:'PATCH' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['journal', entityType, entityId] }) });

  const { data: thread } = useQuery({
    queryKey: ['journal-thread', entityType, entityId, entry.id],
    queryFn: () => apiCall<{ success: boolean; data: JournalEntry & { replies: JournalEntry[] } }>(`/api/v1/journal/${entityType}/${entityId}/${entry.id}`).then(r=>r.data),
    enabled: showReplies,
  });

  return (
    <>
      <div className={cn('flex gap-2.5 group', isOwn?'flex-row-reverse':'flex-row')}>
        <div className={cn('w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold', isOwn?'bg-[#176B4A] text-white':'bg-[#142B45] text-white')} title={entry.created_by_name}>
          {initials(entry.created_by_name)}
        </div>
        <div className={cn('max-w-[75%] min-w-[8rem] flex flex-col gap-1', isOwn?'items-end':'items-start')}>
          <div className={cn('flex items-center gap-1.5 text-xs text-gray-400', isOwn?'flex-row-reverse':'flex-row')}>
            <span className="font-medium text-gray-600 dark:text-gray-300">{isOwn?'You':entry.created_by_name}</span>
            <span>·</span><span>{fmt(entry.created_at)}</span>
          </div>
          <div className={cn('relative rounded-2xl px-4 py-2.5 text-sm shadow-sm', isOwn?'bg-[#D9FDD3] dark:bg-[#005C4B] text-gray-900 dark:text-white rounded-tr-sm':'bg-white dark:bg-gray-800 text-gray-900 dark:text-white border border-gray-100 dark:border-gray-700 rounded-tl-sm', pinned&&'ring-2 ring-amber-300 dark:ring-amber-600')}>
            {pinned && <span className="absolute -top-2 left-2 text-sm">📌</span>}
            <span className={cn('inline-block text-xs px-1.5 py-0.5 rounded-full font-medium mb-1.5', typeCfg.className)}>{typeCfg.label}</span>
            {(entry.is_edited===1||entry.is_edited===true) && <span className="text-xs text-gray-400 ml-1 italic">edited</span>}
            {editing ? (
              <div className="mt-1">
                <textarea value={editText} onChange={e=>setEditText(e.target.value)} rows={3} className="w-full text-sm bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg px-2 py-1.5 resize-none focus:outline-none focus:ring-2 focus:ring-[#176B4A] text-gray-900 dark:text-white" />
                <div className="flex gap-2 mt-1.5">
                  <button onClick={()=>editMut.mutate(editText)} className="text-xs text-[#176B4A] dark:text-green-400 font-medium hover:underline">{editMut.isPending?'Saving…':'Save'}</button>
                  <button onClick={()=>{setEditing(false);setEditText(entry.content);}} className="text-xs text-gray-400 hover:underline">Cancel</button>
                </div>
              </div>
            ) : <p className="whitespace-pre-wrap leading-relaxed">{entry.content}</p>}
            {entry.attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {entry.attachments.map((att, i) => (
                  <a key={i} href={att.url} target="_blank" rel="noopener noreferrer"
                    className={cn('flex items-center gap-1.5 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-600 hover:opacity-80 transition-opacity', att.type==='image'?'p-0':'px-2.5 py-1.5 text-xs text-gray-600 dark:text-gray-300')}>
                    {att.type==='image' ? <img src={att.url} alt={att.name} className="w-24 h-24 object-cover" /> : <><AttachIcon type={att.type} /><span className="max-w-[120px] truncate">{att.name}</span></>}
                  </a>
                ))}
              </div>
            )}
            {entry.follow_up_date && (
              <div className={cn('flex items-center gap-1.5 mt-2 text-xs rounded-lg px-2 py-1', entry.follow_up_done?'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400':'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-400')}>
                <Calendar className="w-3 h-3" />Follow-up: {entry.follow_up_date}
                {!entry.follow_up_done && <button onClick={()=>followupMut.mutate()} className="ml-1 font-medium underline underline-offset-2">Mark done</button>}
                {!!entry.follow_up_done && <CheckCircle className="w-3 h-3" />}
              </div>
            )}
            {entry.entry_type==='converted' && entry.linked_record_type && (
              <div className="flex items-center gap-1.5 mt-2 text-xs rounded-lg px-2 py-1 bg-teal-50 dark:bg-teal-900/20 text-teal-700 dark:text-teal-300">
                <CheckCircle className="w-3 h-3" />Converted to {entry.linked_record_type.replace(/_/g,' ')}
              </div>
            )}
          </div>
          <div className={cn('flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity', isOwn?'flex-row-reverse':'flex-row')}>
            <button onClick={()=>onReply(entry)} className="flex items-center gap-1 px-2 py-0.5 text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"><Reply className="w-3 h-3" />Reply</button>
            <button onClick={()=>pinMut.mutate()} className={cn('flex items-center gap-1 px-2 py-0.5 text-xs rounded-full transition-colors', pinned?'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20':'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800')}><Pin className="w-3 h-3" />{pinned?'Unpin':'Pin'}</button>
            <button onClick={()=>setConvertTarget(entry)} className="flex items-center gap-1 px-2 py-0.5 text-xs text-gray-400 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-900/20 rounded-full transition-colors"><CheckCircle className="w-3 h-3" />Convert</button>
            {isOwn && <>
              <button onClick={()=>setEditing(true)} className="flex items-center gap-1 px-2 py-0.5 text-xs text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-full transition-colors"><Edit3 className="w-3 h-3" />Edit</button>
              <button onClick={()=>{if(confirm('Delete this entry?'))deleteMut.mutate();}} className="flex items-center gap-1 px-2 py-0.5 text-xs text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full transition-colors"><Trash2 className="w-3 h-3" />Delete</button>
            </>}
          </div>
          {(entry.reply_count??0) > 0 && (
            <button onClick={()=>setShowReplies(v=>!v)} className="flex items-center gap-1 text-xs text-[#176B4A] dark:text-green-400 hover:underline">
              <MessageSquare className="w-3 h-3" />{entry.reply_count} repl{entry.reply_count===1?'y':'ies'}{showReplies?<ChevronUp className="w-3 h-3" />:<ChevronDown className="w-3 h-3" />}
            </button>
          )}
          {showReplies && thread?.replies && thread.replies.length > 0 && (
            <div className="pl-4 border-l-2 border-gray-200 dark:border-gray-700 space-y-3 mt-1">
              {thread.replies.map(reply => <Bubble key={reply.id} entry={reply} currentUserId={currentUserId} entityType={entityType} entityId={entityId} onReply={onReply} onRefetch={onRefetch} />)}
            </div>
          )}
        </div>
      </div>
      {convertTarget && <ConvertModal entry={convertTarget} entityType={entityType} entityId={entityId} onClose={()=>setConvertTarget(null)} onSuccess={onRefetch} />}
    </>
  );
}

export function CowJournal({ entityType, entityId }: CowJournalProps) {
  const qc = useQueryClient();
  const currentUserId = getStoredUserId();
  const [content, setContent] = useState('');
  const [entryType, setEntryType] = useState<'note'|'observation'|'instruction'|'reminder'>('note');
  const [visibility, setVisibility] = useState<'all'|'managers'>('all');
  const [followUpDate, setFollowUpDate] = useState('');
  const [replyTo, setReplyTo] = useState<JournalEntry|null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [sendError, setSendError] = useState<string|null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, error: fetchError, refetch } = useQuery({
    queryKey: ['journal', entityType, entityId],
    queryFn: () => apiCall<{ success: boolean; data: JournalEntry[] }>(`/api/v1/journal/${entityType}/${entityId}?limit=100`).then(r=>r.data),
    refetchInterval: 30000,
  });

  const entries: JournalEntry[] = data ?? [];
  const pinnedEntries = entries.filter(e=>e.is_pinned===1||e.is_pinned===true);
  const regularEntries = [...entries].filter(e=>!(e.is_pinned===1||e.is_pinned===true)).reverse();

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [entries.length]);

  const sendMut = useMutation({
    mutationFn: () => apiCall(`/api/v1/journal/${entityType}/${entityId}`, { method:'POST', body: JSON.stringify({ content, entry_type: entryType, attachments, parent_id: replyTo?.id, visibility, follow_up_date: followUpDate||undefined }) }),
    onSuccess: () => { setContent(''); setAttachments([]); setReplyTo(null); setFollowUpDate(''); setSendError(null); if(textareaRef.current)textareaRef.current.style.height='auto'; qc.invalidateQueries({ queryKey: ['journal', entityType, entityId] }); },
    onError: (err: Error) => setSendError(err.message),
  });

  const handleSend = useCallback(() => { if (!content.trim() && attachments.length===0) return; sendMut.mutate(); }, [content, attachments, sendMut]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const result = await uploadAttachment(file, entityType, entityId);
      setAttachments(prev => [...prev, { type: mimeToType(result.file_type), url: result.url, name: result.file_name }]);
    } catch (err: unknown) { setSendError(err instanceof Error ? err.message : 'Upload failed'); }
    finally { setUploadingFile(false); if(fileInputRef.current) fileInputRef.current.value=''; }
  };

  return (
    <div className="flex flex-col h-full min-h-[500px] bg-[#ECE5DD] dark:bg-gray-950 rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-800">
      <div className="flex items-center gap-3 px-4 py-3 bg-[#142B45] text-white">
        <MessageSquare className="w-5 h-5 text-amber-300" />
        <div><p className="text-sm font-semibold">Journal & Notes</p><p className="text-xs text-blue-200">Auto-refreshes every 30s</p></div>
        <button onClick={()=>refetch()} className="ml-auto text-blue-200 hover:text-white transition-colors" title="Refresh"><RefreshCw className="w-4 h-4" /></button>
      </div>

      {pinnedEntries.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-800 px-4 py-2 space-y-2">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">📌 Pinned Notes</p>
          {pinnedEntries.slice(0,3).map(e => (
            <div key={e.id} className="text-xs bg-white dark:bg-gray-800 rounded-lg px-3 py-2 text-gray-700 dark:text-gray-300 truncate border border-amber-200 dark:border-amber-700">
              <span className="font-medium text-amber-600 dark:text-amber-400">{e.created_by_name}:</span> {e.content}
            </div>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {isLoading && (
          <div className="space-y-3">{[...Array(4)].map((_,i)=>(
            <div key={i} className={cn('flex gap-2.5', i%2===0?'flex-row':'flex-row-reverse')}>
              <div className="w-8 h-8 rounded-full bg-gray-300 dark:bg-gray-700 animate-pulse flex-shrink-0" />
              <div className={cn('h-16 rounded-2xl bg-gray-300 dark:bg-gray-700 animate-pulse', i%2===0?'w-48':'w-64')} />
            </div>
          ))}</div>
        )}
        {fetchError && (
          <div className="flex flex-col items-center gap-2 py-8">
            <AlertCircle className="w-8 h-8 text-red-400" />
            <p className="text-sm text-gray-500">Failed to load journal</p>
            <button onClick={()=>refetch()} className="text-xs text-[#176B4A] hover:underline flex items-center gap-1"><RefreshCw className="w-3 h-3" />Retry</button>
          </div>
        )}
        {!isLoading && !fetchError && entries.length===0 && (
          <div className="flex flex-col items-center justify-center h-48 gap-3 opacity-60">
            <MessageSquare className="w-10 h-10 text-gray-400" />
            <p className="text-sm text-gray-500">No journal entries yet. Start by writing a note!</p>
          </div>
        )}
        {regularEntries.map(entry => <Bubble key={entry.id} entry={entry} currentUserId={currentUserId} entityType={entityType} entityId={entityId} onReply={setReplyTo} onRefetch={refetch} />)}
        <div ref={bottomRef} />
      </div>

      <div className="bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 px-3 py-3 space-y-2">
        {replyTo && (
          <div className="flex items-center gap-2 bg-green-50 dark:bg-green-900/20 border-l-4 border-[#176B4A] rounded-r-lg px-3 py-2">
            <Reply className="w-3.5 h-3.5 text-[#176B4A]" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-[#176B4A] dark:text-green-400">{replyTo.created_by_name}</p>
              <p className="text-xs text-gray-500 truncate">{replyTo.content}</p>
            </div>
            <button onClick={()=>setReplyTo(null)} className="text-gray-400 hover:text-gray-600"><X className="w-3.5 h-3.5" /></button>
          </div>
        )}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {attachments.map((att,i)=>(
              <div key={i} className="flex items-center gap-1.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1 text-xs text-gray-600 dark:text-gray-300">
                <AttachIcon type={att.type} /><span className="max-w-[80px] truncate">{att.name}</span>
                <button onClick={()=>setAttachments(prev=>prev.filter((_,j)=>j!==i))} className="text-gray-400 hover:text-red-500"><X className="w-3 h-3" /></button>
              </div>
            ))}
          </div>
        )}
        {showOptions && (
          <div className="flex flex-wrap gap-2 items-center">
            <select value={entryType} onChange={e=>setEntryType(e.target.value as typeof entryType)}
              className="text-xs px-2 py-1.5 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-[#176B4A]">
              <option value="note">Note</option><option value="observation">Observation</option><option value="instruction">Instruction</option><option value="reminder">Reminder</option>
            </select>
            <select value={visibility} onChange={e=>setVisibility(e.target.value as typeof visibility)}
              className="text-xs px-2 py-1.5 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-[#176B4A]">
              <option value="all">🌐 Everyone</option><option value="managers">👤 Managers only</option>
            </select>
            <div className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-purple-500" />
              <input type="date" value={followUpDate} onChange={e=>setFollowUpDate(e.target.value)} title="Follow-up date"
                className="text-xs px-2 py-1.5 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-purple-400" />
            </div>
          </div>
        )}
        {sendError && <p className="text-xs text-red-600 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{sendError}</p>}
        <div className="flex items-end gap-2">
          <div className="flex gap-1 pb-1.5">
            <input ref={fileInputRef} type="file" className="hidden" accept="image/*,application/pdf,audio/*,video/*" onChange={handleFileSelect} />
            <button type="button" onClick={()=>fileInputRef.current?.click()} disabled={uploadingFile}
              className="p-2 text-gray-400 hover:text-[#176B4A] dark:hover:text-green-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors" title="Attach file">
              {uploadingFile ? <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin inline-block" /> : <Paperclip className="w-4 h-4" />}
            </button>
            <button type="button" onClick={()=>setShowOptions(v=>!v)}
              className={cn('p-2 rounded-full transition-colors', showOptions?'text-[#176B4A] bg-green-50 dark:bg-green-900/20':'text-gray-400 hover:text-[#176B4A] dark:hover:text-green-400 hover:bg-gray-100 dark:hover:bg-gray-800')} title="More options">
              <Eye className="w-4 h-4" />
            </button>
          </div>
          <textarea ref={textareaRef} value={content} onChange={e=>setContent(e.target.value)}
            onInput={()=>{ const el=textareaRef.current; if(el){el.style.height='auto';el.style.height=`${Math.min(el.scrollHeight,160)}px`;} }}
            onKeyDown={e=>{ if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();handleSend();} }}
            rows={1} placeholder="Write a note… (Ctrl+Enter to send)"
            className="flex-1 px-3 py-2.5 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#176B4A] resize-none"
            style={{ minHeight: '44px' }} />
          <button type="button" onClick={handleSend} disabled={sendMut.isPending||(!content.trim()&&attachments.length===0)}
            className={cn('p-2.5 rounded-full transition-colors flex-shrink-0', (content.trim()||attachments.length>0)?'bg-[#176B4A] text-white hover:bg-green-700':'bg-gray-200 dark:bg-gray-700 text-gray-400')}>
            {sendMut.isPending ? <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin inline-block" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
