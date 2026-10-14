import React, { useState, useEffect, useRef, Component } from 'react';
import styled, { keyframes } from 'styled-components';
import * as XLSX from 'xlsx';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// ─── Error Boundary ───────────────────────────────────────────────────
class ChatErrorBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean; errorMsg: string }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }
  static getDerivedStateFromError(error: any) {
    return { hasError: true, errorMsg: String(error?.message || error) };
  }
  componentDidCatch(error: any, info: any) {
    console.error('[ChatBot] Rendering error caught by boundary:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '1rem', color: '#991b1b', background: '#fef2f2', borderRadius: '0.5rem', fontSize: '0.875rem' }}>
          <strong>⚠ Terjadi error saat menampilkan pesan.</strong>
          <br />
          <small>{this.state.errorMsg}</small>
          <br />
          <button
            onClick={() => this.setState({ hasError: false, errorMsg: '' })}
            style={{ marginTop: '0.5rem', background: '#4f46e5', color: 'white', border: 'none', padding: '0.25rem 0.75rem', borderRadius: '0.25rem', cursor: 'pointer' }}
          >
            Coba lagi
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// ─── Keyframes ────────────────────────────────────────────────────────
const slideIn = keyframes`
  from { transform: translateY(20px); opacity: 0; }
  to   { transform: translateY(0);    opacity: 1; }
`;

const fadeIn = keyframes`
  from { opacity: 0; }
  to   { opacity: 1; }
`;

const pulse = keyframes`
  0%   { opacity: 0.4; }
  50%  { opacity: 1;   }
  100% { opacity: 0.4; }
`;

const blink = keyframes`
  0%, 100% { opacity: 1; }
  50%       { opacity: 0; }
`;

// ─── Styled Components ────────────────────────────────────────────────
const StreamingCursor = styled.span`
  display: inline-block;
  width: 2px;
  height: 1.1em;
  background: #4f46e5;
  margin-left: 2px;
  vertical-align: text-bottom;
  animation: ${blink} 1s step-end infinite;
`;

const ChatFloatingButton = styled.button<{ $isOpen: boolean }>`
  position: fixed;
  bottom: 2rem;
  right: 2rem;
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 50%;
  background: ${p => p.$isOpen ? '#ef4444' : 'linear-gradient(135deg,#6366f1 0%,#4f46e5 100%)'};
  color: white;
  border: none;
  cursor: pointer;
  box-shadow: 0 10px 25px -5px rgba(79,70,229,.4);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  z-index: 99998;
  transition: all .3s cubic-bezier(.175,.885,.32,1.275);
  &:hover {
    transform: scale(1.1) rotate(${p => p.$isOpen ? '90deg' : '0deg'});
    box-shadow: 0 15px 30px -5px rgba(79,70,229,.5);
  }
`;

const ChatBotWindow = styled.div<{ $isMaximized: boolean; $width: number; $height: number }>`
  position: fixed;
  bottom: 6.5rem;
  right: 2rem;
  width: ${p => p.$isMaximized ? 'calc(100vw - 4rem)' : `${p.$width}px`};
  height: ${p => p.$isMaximized ? 'calc(100vh - 10rem)' : `${p.$height}px`};
  min-width: 20rem;
  min-height: 25rem;
  background: #fff;
  border-radius: 1.25rem;
  box-shadow: 0 20px 50px -12px rgba(0,0,0,.15);
  display: flex;
  flex-direction: column;
  z-index: 99999;
  overflow: hidden;
  border: 1px solid rgba(229,231,235,.5);
  animation: ${slideIn} .3s ease-out;
  transition: ${p => p.$isMaximized ? 'all .4s cubic-bezier(.4,0,.2,1)' : 'none'};
  @media (max-width: 640px) {
    width: calc(100vw - 2rem) !important;
    height: 80vh !important;
    right: 1rem;
    bottom: 6rem;
  }
`;

const ResizeHandle = styled.div`
  position: absolute;
  top: 0; left: 0;
  width: 20px; height: 20px;
  cursor: nwse-resize;
  z-index: 100000;
  &::after {
    content: "";
    position: absolute;
    top: 4px; left: 4px;
    width: 8px; height: 8px;
    border-top: 2px solid rgba(255,255,255,.4);
    border-left: 2px solid rgba(255,255,255,.4);
  }
  &:hover::after { border-color: rgba(255,255,255,.8); }
`;

const ChatBotHeader = styled.div`
  background: linear-gradient(135deg,#4f46e5 0%,#3730a3 100%);
  color: white;
  padding: 1.25rem 1.5rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 4px 6px -1px rgba(0,0,0,.1);
  flex-shrink: 0;
`;

const HeaderTitle = styled.div`
  display: flex;
  align-items: center;
  gap: .75rem;
  div { display:flex; flex-direction:column; }
  span:first-child { font-size:1.0625rem; font-weight:700; letter-spacing:-.01em; }
  span:last-child  { font-size:.8125rem;  opacity:.8; }
`;

const HeaderActions = styled.div`
  display: flex;
  gap: .5rem;
`;

const ActionButton = styled.button`
  background: rgba(255,255,255,.1);
  border: none;
  color: white;
  cursor: pointer;
  width: 2rem; height: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: .5rem;
  transition: all .2s;
  &:hover { background: rgba(255,255,255,.2); transform: translateY(-1px); }
`;

const ChatBotBody = styled.div`
  flex: 1;
  padding: 1.5rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0;
  background: #f9fafb;
  scroll-behavior: smooth;
  position: relative;
  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-thumb { background: #e5e7eb; border-radius: 10px; }
`;

const ChatAvatar = styled.div<{ $isUser: boolean }>`
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 50%;
  background: ${p => p.$isUser ? '#e5e7eb' : 'linear-gradient(135deg,#818cf8 0%,#4f46e5 100%)'};
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: .9375rem;
  flex-shrink: 0;
  box-shadow: 0 2px 4px rgba(0,0,0,.05);
`;

const DownloadButton = styled.button`
  display: flex;
  align-items: center;
  gap: .5rem;
  background: #10b981;
  color: white;
  border: none;
  padding: .625rem 1rem;
  border-radius: .75rem;
  cursor: pointer;
  font-size: .9375rem;
  font-weight: 600;
  transition: all .2s;
  align-self: flex-start;
  &:hover { background: #059669; transform: translateY(-1px); }
  svg { width: 1.125rem; height: 1.125rem; }
`;

const GuideOverlay = styled.div`
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(255,255,255,.98);
  z-index: 10;
  padding: 1.5rem;
  overflow-y: auto;
  animation: ${fadeIn} .2s ease-out;
`;

const GuideTitle = styled.h3`
  color: #3730a3;
  font-size: 1.125rem;
  font-weight: 700;
  margin: 0 0 1rem;
  display: flex;
  align-items: center;
  gap: .5rem;
`;

const GuideSection = styled.div`margin-bottom: 1.5rem;`;

const GuideLabel = styled.div`
  font-size: .9375rem;
  font-weight: 600;
  color: #4b5563;
  margin-bottom: .5rem;
  text-transform: uppercase;
  letter-spacing: .025em;
`;

const CommandList = styled.div`display:flex; flex-direction:column; gap:.5rem;`;

const CommandItem = styled.div`
  background: #f3f4f6;
  padding: .75rem 1rem;
  border-radius: .75rem;
  font-size: 1rem;
  color: #1f2937;
  border-left: 4px solid #4f46e5;
  cursor: pointer;
  transition: all .2s;
  &:hover { background: #e5e7eb; transform: translateX(4px); }
  span { display:block; font-size:.8125rem; color:#6b7280; margin-top:.25rem; }
`;

const ChatInputArea = styled.div`
  padding: 1rem 1.25rem;
  background: white;
  border-top: 1px solid #f3f4f6;
  flex-shrink: 0;
`;

const InputBox = styled.div`
  background: #f3f4f6;
  border-radius: 1.25rem;
  border: 1px solid transparent;
  padding: .5rem;
  transition: all .2s;
  &:focus-within { background:#fff; border-color:#4f46e5; box-shadow:0 0 0 4px rgba(79,70,229,.1); }
`;

const Input = styled.textarea`
  width: 100%;
  min-height: 4rem;
  max-height: 12rem;
  padding: .5rem .75rem;
  background: transparent;
  border: none;
  outline: none;
  font-size: 1rem;
  line-height: 1.5;
  resize: none;
  font-family: inherit;
  display: block;
  color: #1f2937;
  box-sizing: border-box;
`;

const ActionsRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: .25rem .5rem;
`;

const PreviewBadge = styled.div`
  background: #eef2ff;
  color: #4338ca;
  padding: .5rem .75rem;
  border-radius: .5rem;
  font-size: .875rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border: 1px solid #e0e7ff;
  margin-bottom: .5rem;
`;

const AttachButton = styled.label`
  background: #f3f4f6;
  color: #4b5563;
  width: 2.5rem; height: 2.5rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all .2s;
  flex-shrink: 0;
  &:hover { background:#e5e7eb; color:#4f46e5; }
  input { display: none; }
`;

const SendButton = styled.button`
  background: #4f46e5;
  color: white;
  border: none;
  width: 2.5rem; height: 2.5rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all .2s;
  flex-shrink: 0;
  &:hover:not(:disabled) { background:#4338ca; transform:scale(1.05); }
  &:disabled { background:#e5e7eb; cursor:not-allowed; }
  svg { width:1.125rem; height:1.125rem; margin-left:2px; }
`;

const StopButton = styled.button`
  background: #ef4444;
  color: white;
  border: none;
  width: 2.5rem; height: 2.5rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all .2s;
  flex-shrink: 0;
  &:hover { background:#dc2626; transform:scale(1.05); }
  svg { width:1rem; height:1rem; }
`;

const ActionStepsContainer = styled.div`
  margin-top: .75rem;
  padding: .75rem;
  background: #f8fafc;
  border-radius: .75rem;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: .5rem;
`;

const ActionStepItem = styled.div<{ $status: string }>`
  display: flex;
  align-items: center;
  gap: .5rem;
  font-size: .8125rem;
  color: ${p => p.$status === 'success' ? '#059669' : p.$status === 'error' ? '#dc2626' : '#64748b'};
  &::before {
    content: '${p => p.$status === 'success' ? '✓' : p.$status === 'error' ? '✕' : '○'}';
    font-weight: bold;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.25rem; height: 1.25rem;
    border-radius: 50%;
    background: ${p => p.$status === 'success' ? '#d1fae5' : p.$status === 'error' ? '#fee2e2' : '#f1f5f9'};
  }
`;

const ProcessingIndicator = styled.div`
  font-size: .75rem;
  color: #6366f1;
  margin-bottom: .5rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: .5rem;
  span {
    display: inline-block;
    width: 6px; height: 6px;
    background: #6366f1;
    border-radius: 50%;
    animation: ${pulse} 1.5s infinite ease-in-out;
  }
`;

const TypingDot = styled.div<{ $delay?: string }>`
  width: 8px;
  height: 8px;
  background: #3730a3;
  border-radius: 50%;
  animation: ${pulse} 1s infinite alternate ${p => p.$delay || '0s'};
`;

// ─── Types ────────────────────────────────────────────────────────────────────
type MessageStatus = 'sending' | 'sent' | 'processing' | 'done' | 'error';

interface Message {
  text: string;
  isUser: boolean;
  exportData?: any[];
  actions?: { action: string; status: string; info: string }[];
  isError?: boolean;
  isStreaming?: boolean;
  timestamp?: number; // epoch ms
  status?: MessageStatus;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatTime(epoch?: number): string {
  if (!epoch) return '';
  const d = new Date(epoch);
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function statusIcon(status?: MessageStatus): string {
  switch (status) {
    case 'sending': return '⬤'; // dot
    case 'sent': return '✓';
    case 'processing': return '✓✓';
    case 'done': return '✓✓';
    case 'error': return '⚠';
    default: return '';
  }
}

function statusColor(status?: MessageStatus): string {
  switch (status) {
    case 'sending': return '#9ca3af';
    case 'sent': return '#9ca3af';
    case 'processing': return '#f59e0b';
    case 'done': return '#10b981';
    case 'error': return '#ef4444';
    default: return '#9ca3af';
  }
}

// ─── Constants ────────────────────────────────────────────────────────────────
const STORAGE_KEY = 'saintek_ai_chat_history';
const INITIAL_MSG: Message = {
  text: 'Halo! Saya Saintek Assistant. Ada yang bisa saya bantu mengelola data kampus hari ini? (Ketik ? untuk bantuan)',
  isUser: false,
  timestamp: Date.now(),
  status: 'done',
};

// ─── Safe markdown renderer (fallback to plain text on error) ─────────
function SafeMarkdown({ text }: { text: string }) {
  try {
    return (
      <ReactMarkdown remarkPlugins={[remarkGfm]}>
        {String(text || '')}
      </ReactMarkdown>
    );
  } catch {
    return <span style={{ whiteSpace: 'pre-wrap' }}>{String(text || '')}</span>;
  }
}

// ─── Safe Token Retrieval (Multi-Source: LocalStorage, SessionStorage, Cookies) ─
function getAdminToken(): string | null {
  try {
    // 1. Coba dari sessionStorage atau localStorage (bisa berupa JSON string atau raw string)
    const rawStorage = sessionStorage.getItem('jwtToken') || localStorage.getItem('jwtToken') || localStorage.getItem('strapi_admin_token');
    if (rawStorage) {
      try {
        const parsed = JSON.parse(rawStorage);
        if (typeof parsed === 'string') return parsed;
        if (parsed?.token) return parsed.token;
      } catch {
        return rawStorage;
      }
    }

    // 2. Coba dari Cookie browser (standar bawaan Strapi v5)
    if (typeof document !== 'undefined' && document.cookie) {
      const match = document.cookie.match(/(?:^|;\s*)jwtToken=([^;]*)/);
      if (match && match[1]) {
        return decodeURIComponent(match[1]);
      }
    }
  } catch (err) {
    console.warn('[ChatBot] Error membaca token admin:', err);
  }
  return null;
}

// ─── Main component ───────────────────────────────────────────────────
export const Chatbot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([INITIAL_MSG]);
  const [loading, setLoading] = useState(false);
  const [excelData, setExcelData] = useState<any[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [dimensions, setDimensions] = useState({ width: 420, height: 580 });
  const [isResizing, setIsResizing] = useState(false);
  const [streamingIndex, setStreamingIndex] = useState<number | null>(null); // index pesan yang sedang di-stream
  const [lastUserMsg, setLastUserMsg] = useState<string>(''); // untuk retry
  const abortControllerRef = useRef<AbortController | null>(null);

  const bodyRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setLoading(false);
    setStreamingIndex(null);
    setMessages(prev => {
      const updated = [...prev];
      const last = updated[updated.length - 1];
      if (last && !last.isUser && last.isStreaming) {
        updated[updated.length - 1] = {
          ...last,
          text: (last.text || '') + '\n\n*(Proses dihentikan oleh pengguna)*',
          isStreaming: false,
          status: 'done' as MessageStatus,
        };
      }
      return updated;
    });
  };

  // ── Resize ──────────────────────────────────────────────────────────
  const startResizing = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!isResizing || isMaximized) return;
      const node = windowRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      setDimensions({
        width: Math.max(320, Math.min(rect.right - e.clientX, window.innerWidth - 100)),
        height: Math.max(400, Math.min(rect.bottom - e.clientY, window.innerHeight - 150)),
      });
    };
    const onUp = () => setIsResizing(false);
    if (isResizing) {
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    }
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isResizing, isMaximized]);

  // ── Persist history ─────────────────────────────────────────────────
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Strip exportData before restoring to keep localStorage lean
          setMessages(parsed.map((m: Message) => ({ ...m, exportData: undefined })));
          return;
        }
      }
    } catch { /* ignore */ }
    setMessages([INITIAL_MSG]);
  }, []);

  useEffect(() => {
    try {
      // Don't store exportData in localStorage (large binary-like data)
      const toSave = messages.map(m => ({ text: m.text, isUser: m.isUser, actions: m.actions, timestamp: m.timestamp, status: m.status }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch { /* ignore */ }
  }, [messages]);

  // ── Auto-scroll ─────────────────────────────────────────────────────
  useEffect(() => {
    if (bodyRef.current && !showGuide) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages, loading, showGuide]);

  // ── Scroll ke bawah saat chat dibuka dengan history ─────────────────
  useEffect(() => {
    if (isOpen && bodyRef.current) {
      // Timeout kecil agar DOM selesai render sebelum scroll
      setTimeout(() => {
        if (bodyRef.current) {
          bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
        }
      }, 100);
    }
  }, [isOpen]);

  // ── Handlers ─────────────────────────────────────────────────────────
  const handleClearChat = () => {
    setMessages([INITIAL_MSG]);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (evt: any) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(ws);
        setExcelData(data);
        setInput(`Tolong proses data dari file "${file.name}" ini.`);
      } catch {
        alert('Gagal membaca file Excel. Pastikan formatnya benar.');
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = ''; // Reset input agar bisa upload file yang sama berkali-kali
  };

  const clearFile = () => {
    setExcelData(null);
    setFileName('');
    setInput(prev => prev.includes('Tolong proses data dari file') ? '' : prev);
  };

  const downloadExcel = (data: any[]) => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    XLSX.writeFile(wb, `Laporan_Saintek_AI_${Date.now()}.xlsx`);
  };

  const useCommand = (cmd: string) => {
    setInput(cmd);
    setShowGuide(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSubmit = async (retryMsg?: string) => {
    // Guard: pastikan retryMsg benar-benar string (bukan DOM event yang terpasskan secara tidak sengaja)
    const safeRetry = typeof retryMsg === 'string' ? retryMsg : undefined;
    const msgToSend = safeRetry || (excelData ? (input.trim() || `Memproses file ${fileName} `) : input.trim());
    if (!msgToSend && !excelData || loading) return;

    const displayMsg = excelData ? `📎[File: ${fileName}]\n${msgToSend} ` : msgToSend;
    setLastUserMsg(msgToSend);
    setInput('');

    const historySnap = messages.map(m => ({ role: m.isUser ? 'user' : 'assistant', content: m.text }));

    let finalPrompt = msgToSend;
    if (excelData) {
      finalPrompt = `DATA DARI FILE EXCEL(${fileName}): \n${JSON.stringify(excelData.slice(0, 100))} \n\nINSTRUKSI USER: ${msgToSend} `;
      setExcelData(null);
      setFileName('');
    }

    // Tambah pesan user + placeholder AI
    const aiMsgIndex = messages.length + 1; // index setelah user msg
    setMessages(prev => [
      ...prev,
      { text: displayMsg, isUser: true, timestamp: Date.now(), status: 'sent' as MessageStatus },
      { text: '', isUser: false, isStreaming: true, actions: [], timestamp: Date.now(), status: 'processing' as MessageStatus },
    ]);
    setStreamingIndex(aiMsgIndex);
    setLoading(true);

    try {
      const controller = new AbortController();
      abortControllerRef.current = controller;

      // Dapatkan token JWT admin dengan multi-source helper
      const jwt = getAdminToken();
      const backendUrl = (window as any).strapi?.backendURL || '';

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (jwt) {
        headers['Authorization'] = `Bearer ${jwt}`;
      }

      const res = await fetch(`${backendUrl}/ai-assistant/chat/stream`, {
        method: 'POST',
        signal: controller.signal,
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({ message: finalPrompt, history: historySnap }),
      });

      if (!res.ok || !res.body) {
        if (res.status === 401) {
          throw new Error('UNAUTHORIZED_401');
        } else if (res.status === 403) {
          throw new Error('FORBIDDEN_403');
        } else if (res.status === 429) {
          throw new Error('RATE_LIMITED_429');
        } else if (res.status >= 500) {
          throw new Error(`SERVER_ERROR_${res.status}`);
        } else {
          throw new Error(`HTTP_ERROR_${res.status}`);
        }
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';
      let finalExportData: any[] | null = null;
      let finalActions: any[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const event = JSON.parse(line.slice(6));

            if (event.type === 'chunk') {
              // Teks streaming — tambahkan ke bubble AI
              fullText += event.content;
              setMessages(prev => {
                const updated = [...prev];
                if (updated[aiMsgIndex]) {
                  updated[aiMsgIndex] = { ...updated[aiMsgIndex], text: fullText, isStreaming: true };
                }
                return updated;
              });
            } else if (event.type === 'action') {
              // Update action step
              const newAction = event.action;
              setMessages(prev => {
                const updated = [...prev];
                if (!updated[aiMsgIndex]) return prev;
                const existingActions = [...(updated[aiMsgIndex].actions || [])];
                const existingIdx = existingActions.findIndex(a => a.info === newAction.info);
                if (existingIdx >= 0) {
                  existingActions[existingIdx] = newAction;
                } else {
                  existingActions.push(newAction);
                }
                updated[aiMsgIndex] = { ...updated[aiMsgIndex], actions: existingActions };
                return updated;
              });
              if (newAction.status !== 'processing') finalActions.push(newAction);
            } else if (event.type === 'done') {
              finalExportData = event.exportData || null;
              finalActions = event.actions || finalActions;
            } else if (event.type === 'error') {
              fullText = `Maaf, terjadi kesalahan: ${event.content}`;
            }
          } catch { /* skip malformed line */ }
        }
      }

      // Finalisasi bubble AI
      setMessages(prev => {
        const updated = [...prev];
        if (updated[aiMsgIndex]) {
          updated[aiMsgIndex] = {
            text: fullText || 'Respon kosong dari server.',
            isUser: false,
            isStreaming: false,
            exportData: Array.isArray(finalExportData) ? finalExportData : undefined,
            actions: finalActions,
            timestamp: Date.now(),
            status: 'done' as MessageStatus,
          };
        }
        return updated;
      });

    } catch (err: any) {
      if (err.name === 'AbortError') {
        return; // Dibatalkan oleh pengguna, state sudah ditangani di handleStop
      }

      let errorText = `Maaf, terjadi kesalahan: ${String(err?.message || err)}`;
      const errMsg = String(err?.message || '');

      if (errMsg === 'UNAUTHORIZED_401' || errMsg.includes('401')) {
        errorText = '🔒 **Sesi Login Kedaluwarsa (Error 401)**\n\nToken otentikasi admin Strapi Anda telah kedaluwarsa atau tidak valid. Silakan klik tombol **"🔄 Refresh Halaman Admin"** di bawah ini untuk menyegarkan sesi atau login kembali.';
      } else if (errMsg === 'FORBIDDEN_403' || errMsg.includes('403')) {
        errorText = '⛔ **Akses Ditolak (Error 403)**\n\nAkun Anda tidak memiliki hak akses/izin untuk menggunakan fitur AI Assistant ini.';
      } else if (errMsg === 'RATE_LIMITED_429' || errMsg.includes('429')) {
        errorText = '⏳ **Terlalu Banyak Permintaan (Error 429)**\n\nSistem AI sedang sibuk. Mohon tunggu beberapa detik sebelum mengirim pertanyaan berikutnya.';
      } else if (errMsg.startsWith('SERVER_ERROR_') || errMsg.includes('500') || errMsg.includes('502') || errMsg.includes('503')) {
        errorText = '💥 **Kendala Server Strapi (Error 500)**\n\nTerjadi kesalahan internal pada backend atau gateway AI. Silakan periksa log terminal server Strapi.';
      } else if (errMsg.includes('Failed to fetch') || errMsg.includes('NetworkError')) {
        errorText = '🌐 **Gagal Terhubung ke Server**\n\nTidak dapat menghubungi backend Strapi. Pastikan server Strapi aktif dan jaringan Anda stabil.';
      }

      setMessages(prev => {
        const updated = [...prev];
        if (updated[aiMsgIndex]) {
          updated[aiMsgIndex] = {
            text: errorText,
            isUser: false,
            isStreaming: false,
            isError: true,
            timestamp: Date.now(),
            status: 'error' as MessageStatus,
          };
        }
        return updated;
      });
    } finally {
      abortControllerRef.current = null;
      setLoading(false);
      setStreamingIndex(null);
    }
  };

  // Copy to clipboard
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    });
  };

  // ─── Render ──────────────────────────────────────────────────────────
  return (
    <>
      <ChatFloatingButton
        type="button"
        onClick={() => setIsOpen(o => !o)}
        $isOpen={isOpen}
        title="Tanya AI"
      >
        {isOpen ? '✕' : '💬'}
      </ChatFloatingButton>

      {isOpen && (
        <ChatBotWindow
          ref={windowRef}
          $isMaximized={isMaximized}
          $width={dimensions.width}
          $height={dimensions.height}
          onClick={e => e.stopPropagation()}
        >
          <ResizeHandle onMouseDown={startResizing} title="Tarik untuk ubah ukuran" />

          <ChatBotHeader>
            <HeaderTitle>
              <ChatAvatar $isUser={false}>🤖</ChatAvatar>
              <div>
                <span>Saintek Assistant</span>
                <span>Online • Import &amp; Export Excel</span>
              </div>
            </HeaderTitle>
            <HeaderActions>
              <ActionButton type="button" onClick={() => setShowGuide(g => !g)} title="Panduan Penggunaan">?</ActionButton>
              <ActionButton type="button" onClick={handleClearChat} title="Bersihkan Chat">🧹</ActionButton>
              <ActionButton type="button" onClick={() => setIsMaximized(m => !m)} title={isMaximized ? 'Kecilkan' : 'Perbesar'}>
                {isMaximized ? '❐' : '⬜'}
              </ActionButton>
              <ActionButton type="button" onClick={() => setIsOpen(false)} title="Tutup">✕</ActionButton>
            </HeaderActions>
          </ChatBotHeader>

          <ChatBotBody ref={bodyRef}>
            {showGuide && (
              <GuideOverlay>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                  <GuideTitle>📖 Panduan Asisten AI</GuideTitle>
                  <button type="button" onClick={() => setShowGuide(false)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '1.25rem' }}>✕</button>
                </div>
                <GuideSection>
                  <GuideLabel>🔍 Tanya Data</GuideLabel>
                  <CommandList>
                    <CommandItem onClick={() => useCommand('Tampilkan daftar dosen')}>"Tampilkan daftar dosen"<span>Melihat semua dosen yang terdaftar.</span></CommandItem>
                    <CommandItem onClick={() => useCommand('Ada berapa mahasiswa angkatan 2024?')}>"Ada berapa mahasiswa angkatan 2024?"<span>Menghitung data dengan filter tertentu.</span></CommandItem>
                    <CommandItem onClick={() => useCommand('Ada berapa FAQ sekarang?')}>"Ada berapa FAQ sekarang?"<span>Query data konten website.</span></CommandItem>
                  </CommandList>
                </GuideSection>
                <GuideSection>
                  <GuideLabel>🔗 Query Relasional (Deep Search)</GuideLabel>
                  <CommandList>
                    <CommandItem onClick={() => useCommand('Siapa saja mahasiswa yang mengambil mata kuliah Pemrograman Web?')}>"Siapa mahasiswa yang ambil Pemrograman Web?"<span>Query lintas tabel: KRS → Matakuliah + Mahasiswa.</span></CommandItem>
                    <CommandItem onClick={() => useCommand('Tampilkan jadwal mengajar dosen di hari Senin')}>"Tampilkan jadwal dosen di hari Senin"<span>Query lintas tabel: Jadwal → Dosen + Matakuliah.</span></CommandItem>
                  </CommandList>
                </GuideSection>
                <GuideSection>
                  <GuideLabel>📄 Export (Download Excel)</GuideLabel>
                  <CommandList>
                    <CommandItem onClick={() => useCommand('Buatkan rekap data mahasiswa lengkap')}>"Buatkan rekap data mahasiswa lengkap"<span>Menghasilkan file Excel untuk diunduh.</span></CommandItem>
                    <CommandItem onClick={() => useCommand('Ambil data semua mahasiswa, cukup ambil data NIM, nama, dan program studinya saja')}>"Ambil data NIM, nama, dan program studi mahasiswa"<span>Export dengan kolom spesifik termasuk relasi.</span></CommandItem>
                  </CommandList>
                </GuideSection>
                <GuideSection>
                  <GuideLabel>📊 Import & Update Massal</GuideLabel>
                  <CommandList>
                    <CommandItem>1. Klik ikon 📎 (Lampiran)<span>Pilih file Excel (.xlsx) atau CSV.</span></CommandItem>
                    <CommandItem onClick={() => useCommand('Masukkan data dari excel ini ke mahasiswa')}>
                      2. Import baru: "Masukkan data ini ke mahasiswa"<span>AI membuat data baru dari Excel.</span>
                    </CommandItem>
                    <CommandItem onClick={() => useCommand('Update data mahasiswa dari excel ini berdasarkan NIM')}>
                      3. Update: "Update data mahasiswa dari excel ini berdasarkan NIM"<span>Sebutkan field pencocokan (NIM, NIDN, email, dll). Jika tidak disebut, AI otomatis pakai field unik dari database.</span>
                    </CommandItem>
                    <CommandItem>
                      ⚠️ Keamanan: Transaction (All-or-Nothing)<span>Jika ada 1 baris gagal, semua perubahan dibatalkan (rollback). Tidak ada data parsial.</span>
                    </CommandItem>
                  </CommandList>
                </GuideSection>
                <GuideSection>
                  <GuideLabel>🗑️ Hapus Data</GuideLabel>
                  <CommandList>
                    <CommandItem onClick={() => useCommand('Hapus data mahasiswa dengan NIM 202301005')}>"Hapus data mahasiswa NIM 202301005"<span>AI akan preview data lalu minta konfirmasi sebelum menghapus.</span></CommandItem>
                  </CommandList>
                </GuideSection>
                <GuideSection>
                  <GuideLabel>🌐 Konten Website</GuideLabel>
                  <CommandList>
                    <CommandItem onClick={() => useCommand('Tampilkan semua mitra kampus')}>"Tampilkan semua mitra kampus"<span>Data partner, beasiswa, fasilitas, dll.</span></CommandItem>
                    <CommandItem onClick={() => useCommand('Berapa banyak berita yang sudah dipublikasikan?')}>"Berapa banyak berita yang dipublikasikan?"<span>Statistik konten website.</span></CommandItem>
                  </CommandList>
                </GuideSection>
                <div style={{ textAlign: 'center', marginTop: '2rem', padding: '1rem', background: '#f9fafb', borderRadius: '1rem' }}>
                  <p style={{ fontSize: '.8125rem', color: '#6b7280', margin: 0 }}>💡 AI hanya menjawab pertanyaan seputar kampus. Setiap pesan memiliki timestamp dan status proses.</p>
                  <button
                    type="button"
                    onClick={() => setShowGuide(false)}
                    style={{ background: '#4f46e5', color: 'white', border: 'none', padding: '.5rem 1.5rem', borderRadius: '.5rem', marginTop: '.75rem', cursor: 'pointer', fontWeight: 'bold' }}
                  >
                    Mulai Chat
                  </button>
                </div>
              </GuideOverlay>
            )}

            <ChatErrorBoundary>
              {messages.map((msg, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    flexDirection: msg.isUser ? 'row-reverse' : 'row',
                    gap: '.75rem',
                    alignItems: 'flex-end',
                    marginBottom: '1.25rem',
                  }}
                >
                  <ChatAvatar $isUser={msg.isUser}>{msg.isUser ? '👤' : '🤖'}</ChatAvatar>
                  <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '85%', gap: '0.25rem' }}>
                    <div style={{
                      background: msg.isUser ? '#4f46e5' : (msg.isError ? '#fef2f2' : '#fff'),
                      color: msg.isUser ? '#fff' : (msg.isError ? '#991b1b' : '#1f2937'),
                      padding: '.875rem 1.125rem',
                      borderRadius: msg.isUser ? '1.25rem 1.25rem .25rem 1.25rem' : '1.25rem 1.25rem 1.25rem .25rem',
                      fontSize: '1rem',
                      lineHeight: '1.5',
                      boxShadow: '0 2px 5px rgba(0,0,0,.05)',
                      border: msg.isUser ? 'none' : `1px solid ${msg.isError ? '#fecaca' : '#f3f4f6'} `,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '.75rem',
                      position: 'relative',
                    }}>
                      {/* Teks dengan cursor berkedip saat streaming */}
                      <div style={{ display: 'inline' }}>
                        <SafeMarkdown text={msg.text} />
                        {msg.isStreaming && <StreamingCursor />}
                      </div>

                      {Array.isArray(msg.actions) && msg.actions.length > 0 && (
                        <ActionStepsContainer>
                          {msg.actions.map((act, idx) => (
                            <ActionStepItem key={idx} $status={act.status || 'processing'}>
                              {String(act.info || '')}
                            </ActionStepItem>
                          ))}
                        </ActionStepsContainer>
                      )}

                      {Array.isArray(msg.exportData) && msg.exportData.length > 0 && (
                        <DownloadButton type="button" onClick={() => downloadExcel(msg.exportData!)}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                            <polyline points="7 10 12 15 17 10"></polyline>
                            <line x1="12" y1="15" x2="12" y2="3"></line>
                          </svg>
                          Unduh Dokumen Excel
                        </DownloadButton>
                      )}
                    </div>

                    {/* Timestamp + Status */}
                    {msg.timestamp && (
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        fontSize: '0.7rem',
                        color: '#9ca3af',
                        paddingLeft: msg.isUser ? '0' : '0.25rem',
                        paddingRight: msg.isUser ? '0.25rem' : '0',
                        justifyContent: msg.isUser ? 'flex-end' : 'flex-start',
                      }}>
                        <span>{formatTime(msg.timestamp)}</span>
                        {msg.isUser && msg.status && (
                          <span style={{ color: statusColor(msg.status), fontWeight: 600, letterSpacing: '-1px' }}>
                            {statusIcon(msg.status)}
                          </span>
                        )}
                        {!msg.isUser && msg.status && (
                          <span style={{ color: statusColor(msg.status), fontSize: '0.65rem' }}>
                            {msg.status === 'processing' ? '⏳ Memproses...' : msg.status === 'done' ? '✅' : msg.status === 'error' ? '❌ Error' : ''}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Tombol aksi bawah bubble — hanya untuk AI */}
                    {!msg.isUser && !msg.isStreaming && msg.text && (
                      <div style={{ display: 'flex', gap: '0.375rem', paddingLeft: '0.25rem' }}>
                        <button
                          type="button"
                          title="Salin teks"
                          onClick={() => copyToClipboard(msg.text)}
                          style={{
                            background: 'transparent',
                            border: '1px solid #e5e7eb',
                            borderRadius: '0.375rem',
                            padding: '0.2rem 0.5rem',
                            fontSize: '0.75rem',
                            color: '#6b7280',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            transition: 'all .15s',
                          }}
                          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = '#f3f4f6'; (e.currentTarget as HTMLButtonElement).style.color = '#374151'; }}
                          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; (e.currentTarget as HTMLButtonElement).style.color = '#6b7280'; }}
                        >
                          📋 Salin
                        </button>

                        {msg.isError && (
                          <>
                            {msg.text.includes('401') ? (
                              <button
                                type="button"
                                title="Refresh halaman admin untuk memperbarui sesi login"
                                onClick={() => window.location.reload()}
                                style={{
                                  background: '#fee2e2',
                                  border: '1px solid #f87171',
                                  borderRadius: '0.375rem',
                                  padding: '0.2rem 0.6rem',
                                  fontSize: '0.75rem',
                                  fontWeight: 600,
                                  color: '#b91c1c',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  transition: 'all .15s',
                                }}
                                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = '#fecaca'; }}
                                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = '#fee2e2'; }}
                              >
                                🔄 Refresh Halaman Admin
                              </button>
                            ) : (
                              <button
                                type="button"
                                title="Coba kirim ulang"
                                onClick={() => handleSubmit(lastUserMsg)}
                                style={{
                                  background: 'transparent',
                                  border: '1px solid #fca5a5',
                                  borderRadius: '0.375rem',
                                  padding: '0.2rem 0.5rem',
                                  fontSize: '0.75rem',
                                  color: '#dc2626',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  transition: 'all .15s',
                                }}
                                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = '#fef2f2'; }}
                                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
                              >
                                🔄 Coba Lagi
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Loading hanya tampil jika BELUM ada streaming aktif */}
              {loading && streamingIndex === null && (
                <div style={{ display: 'flex', gap: '.75rem', alignItems: 'flex-end', marginBottom: '1.25rem' }}>
                  <ChatAvatar $isUser={false}>🤖</ChatAvatar>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <ProcessingIndicator><span></span> Berpikir &amp; Memproses...</ProcessingIndicator>
                    <div style={{ background: '#fff', padding: '.875rem 1.125rem', borderRadius: '1.25rem 1.25rem 1.25rem .25rem', width: 'fit-content', border: '1px solid #f3f4f6' }}>
                      <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                        <TypingDot />
                        <TypingDot $delay="0.3s" />
                        <TypingDot $delay="0.6s" />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </ChatErrorBoundary>
          </ChatBotBody>

          <ChatInputArea>
            {fileName && (
              <PreviewBadge>
                <span>📄 {fileName} ({excelData?.length} baris)</span>
                <button type="button" onClick={clearFile} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#4338ca' }}>✕</button>
              </PreviewBadge>
            )}
            <InputBox>
              <Input
                placeholder="Tanya soal data, relasi tabel, atau kirim Excel..."
                value={input}
                onChange={e => setInput(e.currentTarget.value)}
                onKeyDown={handleKeyDown}
                disabled={loading}
                rows={Math.min((input.match(/\n/g) || []).length + 1, 5)}
              />
              <ActionsRow>
                <AttachButton title="Unggah File Excel">
                  📎
                  <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} />
                </AttachButton>
                {loading ? (
                  <StopButton
                    type="button"
                    onClick={handleStop}
                    title="Hentikan Proses (Stop)"
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor">
                      <rect x="6" y="6" width="12" height="12" rx="2" />
                    </svg>
                  </StopButton>
                ) : (
                  <SendButton
                    type="button"
                    onClick={() => handleSubmit()}
                    disabled={(!input.trim() && !excelData) || loading}
                    title="Kirim Pesan"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="22" y1="2" x2="11" y2="13"></line>
                      <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                    </svg>
                  </SendButton>
                )}
              </ActionsRow>
            </InputBox>
          </ChatInputArea>
        </ChatBotWindow>
      )}
    </>
  );
};
