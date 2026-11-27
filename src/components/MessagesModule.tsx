import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Ban, Flag, MessageSquarePlus, Send, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useNavigation } from '../context/NavigationContext.tsx';
import { apiRequest } from '../lib/api.ts';
import type { Message, PublicUser } from '../types.ts';

interface ContactItem {
  id: string;
  fullName: string;
  role: string;
}

export const MessagesModule: React.FC = () => {
  const { user, token, updateUserLocal, pushToast } = useAuth();
  const { current, registerModalEscape } = useNavigation();

  const [messages, setMessages] = useState<Message[]>([]);
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [activePeerId, setActivePeerId] = useState<string>(current.params?.peerId || '');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ContactItem | null>(null);
  const [reportReason, setReportReason] = useState('Inappropriate communication');
  const [reportDetails, setReportDetails] = useState('');

  useEffect(() => {
    if (current.params?.peerId) {
      setActivePeerId(current.params.peerId);
    }
  }, [current.params?.peerId]);

  const loadMessages = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiRequest<{ messages: Message[]; contacts: ContactItem[] }>('/api/messages', { token });
      setMessages(res.messages);
      setContacts(res.contacts);
    } catch {
      // background poll ignore
    }
  }, [token]);

  useEffect(() => {
    loadMessages();
    const timer = setInterval(loadMessages, 4000);
    return () => clearInterval(timer);
  }, [loadMessages]);

  useEffect(() => {
    if (newChatOpen || reportTarget) {
      registerModalEscape(() => {
        setNewChatOpen(false);
        setReportTarget(null);
      });
    } else {
      registerModalEscape(null);
    }
    return () => registerModalEscape(null);
  }, [newChatOpen, reportTarget, registerModalEscape]);

  const conversations = useMemo(() => {
    if (!user) return [];
    const map = new Map<
      string,
      { peerId: string; peerName: string; lastMessage: Message; unreadCount: number; conversationId: string }
    >();
    for (const m of messages) {
      const peerId = m.senderId === user.id ? m.recipientId : m.senderId;
      const peerName = m.senderId === user.id ? m.recipientName : m.senderName;
      const prev = map.get(peerId);
      const unreadIncrement = m.recipientId === user.id && !m.readAt ? 1 : 0;
      map.set(peerId, {
        peerId,
        peerName,
        lastMessage: m,
        unreadCount: (prev?.unreadCount || 0) + unreadIncrement,
        conversationId: m.conversationId,
      });
    }
    return Array.from(map.values()).sort((a, b) =>
      b.lastMessage.createdAt.localeCompare(a.lastMessage.createdAt)
    );
  }, [messages, user]);

  const activeContact = contacts.find((c) => c.id === activePeerId);
  const activeConversationId = user && activePeerId ? [user.id, activePeerId].sort().join('__') : '';
  const activeMessages = messages.filter((m) => m.conversationId === activeConversationId);
  const isBlocked = user && activePeerId ? user.blockedUserIds.includes(activePeerId) : false;

  useEffect(() => {
    if (!token || !activeConversationId || !user) return;
    const hasUnread = activeMessages.some((m) => m.recipientId === user.id && !m.readAt);
    if (hasUnread) {
      apiRequest(`/api/messages/${activeConversationId}/read`, { method: 'POST', token })
        .then(() => loadMessages())
        .catch(() => undefined);
    }
  }, [activeConversationId, activeMessages, token, user, loadMessages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !activePeerId || !draft.trim()) return;
    setSending(true);
    try {
      await apiRequest('/api/messages', {
        method: 'POST',
        token,
        body: { recipientId: activePeerId, body: draft },
      });
      setDraft('');
      await loadMessages();
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleToggleBlock = async (targetId: string) => {
    if (!token) return;
    try {
      const res = await apiRequest<{ user: PublicUser }>(`/api/users/${targetId}/block`, {
        method: 'POST',
        token,
      });
      updateUserLocal(res.user);
      pushToast('info', res.user.blockedUserIds.includes(targetId) ? 'User blocked.' : 'User unblocked.');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Could not update block status.');
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !reportTarget) return;
    try {
      await apiRequest('/api/complaints', {
        method: 'POST',
        token,
        body: {
          targetUserId: reportTarget.id,
          targetLabel: `${reportTarget.fullName} (${reportTarget.role})`,
          reason: reportReason,
          details: reportDetails,
        },
      });
      pushToast('success', 'Safety report submitted to platform administrators.');
      setReportTarget(null);
      setReportDetails('');
    } catch (err: unknown) {
      pushToast('error', err instanceof Error ? err.message : 'Report failed.');
    }
  };

  return (
    <div className="bg-white dark:bg-[#0A1F4D] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden grid lg:grid-cols-12 min-h-[540px]">
      {/* Conversations List */}
      <div
        className={`lg:col-span-4 border-r border-slate-200 dark:border-slate-800 flex flex-col ${
          activePeerId ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#071B49] dark:text-white">Conversations</h2>
          <button
            type="button"
            onClick={() => setNewChatOpen(true)}
            className="min-h-[38px] px-3 rounded-xl bg-[#123C94] dark:bg-[#168BFF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" /> New Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {conversations.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-300">
                No conversations yet. Start a message with a mentor, employer, or candidate.
              </p>
            </div>
          ) : (
            conversations.map((c) => (
              <button
                key={c.peerId}
                type="button"
                onClick={() => setActivePeerId(c.peerId)}
                className={`w-full text-left px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-[#071B49] transition-colors cursor-pointer ${
                  activePeerId === c.peerId ? 'bg-[#168BFF]/10' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#071B49] dark:text-white truncate">{c.peerName}</p>
                  {c.unreadCount > 0 && (
                    <span className="text-xs font-bold text-[#168BFF] tabular-nums">{c.unreadCount} new</span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-300 truncate mt-1">{c.lastMessage.body}</p>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Active Chat Thread */}
      <div className={`lg:col-span-8 flex flex-col ${activePeerId ? 'flex' : 'hidden lg:flex'}`}>
        {!activePeerId ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <p className="text-sm font-semibold text-[#071B49] dark:text-white">Select a conversation</p>
            <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
              Choose a thread on the left or start a new conversation.
            </p>
          </div>
        ) : (
          <>
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setActivePeerId('')}
                  aria-label="Back to conversations"
                  className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#071B49] dark:text-white truncate">
                    {activeContact?.fullName || 'Conversation'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-300 capitalize">
                    {activeContact?.role || 'Member'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleBlock(activePeerId)}
                  className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  {isBlocked ? 'Unblock' : 'Block'}
                </button>
                {activeContact && (
                  <button
                    type="button"
                    onClick={() => setReportTarget(activeContact)}
                    className="min-h-[38px] px-3 rounded-xl border border-red-200 dark:border-red-800 text-red-600 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Report
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[380px]">
              {activeMessages.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-300 text-center py-8">
                  Send your first message below.
                </p>
              ) : (
                activeMessages.map((m) => {
                  const mine = m.senderId === user?.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                          mine
                            ? 'bg-[#123C94] dark:bg-[#168BFF] text-white'
                            : 'bg-slate-100 dark:bg-[#071B49] text-[#17233B] dark:text-slate-100'
                        }`}
                      >
                        <p className="leading-relaxed">{m.body}</p>
                        <p
                          className={`text-[10px] mt-1 tabular-nums ${
                            mine ? 'text-blue-100' : 'text-slate-400'
                          }`}
                        >
                          {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          {mine && (m.readAt ? ' · Read' : ' · Sent')}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={handleSend}
              className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
            >
              <input
                type="text"
                disabled={Boolean(isBlocked)}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={isBlocked ? 'Unblock user to send messages' : 'Write a message...'}
                className="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <button
                type="submit"
                disabled={sending || Boolean(isBlocked) || !draft.trim()}
                className="min-h-[44px] px-4 rounded-xl bg-[#123C94] dark:bg-[#168BFF] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-4 h-4" /> Send
              </button>
            </form>
          </>
        )}
      </div>

      {/* New Chat Picker */}
      {newChatOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white dark:bg-[#0A1F4D] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold">Start Conversation</h3>
              <button type="button" onClick={() => setNewChatOpen(false)} className="p-2 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
              {contacts.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setActivePeerId(c.id);
                    setNewChatOpen(false);
                  }}
                  className="w-full text-left py-3 px-2 hover:bg-slate-50 dark:hover:bg-[#071B49] rounded-lg flex items-center justify-between cursor-pointer"
                >
                  <span className="text-sm font-semibold">{c.fullName}</span>
                  <span className="text-xs text-slate-500 capitalize">{c.role}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Safety Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white dark:bg-[#0A1F4D] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-500" />
                Report Concern · {reportTarget.fullName}
              </h3>
              <button type="button" onClick={() => setReportTarget(null)} className="p-2 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitReport} className="space-y-3.5">
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              >
                <option>Inappropriate communication</option>
                <option>Discriminatory or unsafe job request</option>
                <option>Suspected fraud or impersonation</option>
                <option>Other safety concern</option>
              </select>
              <textarea
                required
                rows={4}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Describe what happened so administrators can review..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071B49] text-sm"
              />
              <button type="submit" className="w-full min-h-[44px] rounded-xl bg-red-600 text-white text-sm font-semibold cursor-pointer">
                Submit Safety Report
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
