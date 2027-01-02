import React, { useRef, useState } from 'react';
import { Paperclip, Send, Trash2, X } from 'lucide-react';
import { api, SavedAccount } from '../lib/api';
import { formatBytes } from './WorkspaceUtils';

interface ComposeModalProps {
  accounts: SavedAccount[];
  activeAccount: SavedAccount;
  initialData?: {
    draftId?: string;
    to?: string;
    cc?: string;
    subject?: string;
    bodyText?: string;
    inReplyTo?: string;
    threadId?: string;
  };
  onClose: () => void;
  onSent: (message: string) => void;
  onDraftSaved: () => void;
}

interface PendingAttachment {
  filename: string;
  contentType: string;
  sizeBytes: number;
  contentBase64: string;
}

export function ComposeModal({
  accounts,
  activeAccount,
  initialData,
  onClose,
  onSent,
  onDraftSaved,
}: ComposeModalProps) {
  const [fromUserId, setFromUserId] = useState(activeAccount.user.id);
  const [to, setTo] = useState(initialData?.to || '');
  const [cc, setCc] = useState(initialData?.cc || '');
  const [bcc, setBcc] = useState('');
  const [showCcBcc, setShowCcBcc] = useState(Boolean(initialData?.cc));
  const [subject, setSubject] = useState(initialData?.subject || '');
  const [bodyText, setBodyText] = useState(initialData?.bodyText || '');
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedAccount = accounts.find((a) => a.user.id === fromUserId) || activeAccount;

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const file of files) {
      if (file.size > 1_572_864) {
        setError(`"${file.name}" exceeds 1.5 MB per-file free-tier limit.`);
        continue;
      }
      const b64 = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          resolve(result.split(',')[1] || '');
        };
        reader.readAsDataURL(file);
      });
      setAttachments((prev) => [
        ...prev,
        {
          filename: file.name,
          contentType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          contentBase64: b64,
        },
      ]);
    }
    e.target.value = '';
  };

  const handleSaveDraft = async () => {
    if (!to.trim() && !subject.trim() && !bodyText.trim()) {
      onClose();
      return;
    }
    try {
      if (initialData?.draftId) {
        await api.updateDraft(initialData.draftId, {
          to: to.split(',').map((s) => s.trim()).filter(Boolean),
          cc: cc.split(',').map((s) => s.trim()).filter(Boolean),
          subject,
          bodyText,
        });
      } else {
        await api.saveDraft({
          to: to.split(',').map((s) => s.trim()).filter(Boolean),
          cc: cc.split(',').map((s) => s.trim()).filter(Boolean),
          subject,
          bodyText,
        });
      }
      onDraftSaved();
    } catch {
      // ignore
    }
    onClose();
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const toList = to.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
    if (toList.length === 0) {
      setError('Enter at least one valid recipient email address.');
      return;
    }

    setSending(true);
    try {
      const senderProvider =
        selectedAccount.user.provider === 'gmail' || selectedAccount.user.email.endsWith('@gmail.com')
          ? 'gmail'
          : 'itsalok';
      const res = await api.sendEmail(
        {
          to: toList,
          cc: cc.split(/[,;]/).map((s) => s.trim()).filter(Boolean),
          bcc: bcc.split(/[,;]/).map((s) => s.trim()).filter(Boolean),
          subject: subject || '(No Subject)',
          bodyText,
          inReplyTo: initialData?.inReplyTo,
          threadId: initialData?.threadId,
          draftId: initialData?.draftId,
          attachments: attachments.map((a) => ({
            filename: a.filename,
            contentType: a.contentType,
            contentBase64: a.contentBase64,
          })),
        },
        selectedAccount.token,
        senderProvider,
      );
      onSent(res.notice || (senderProvider === 'gmail' ? 'Sent via Gmail API!' : 'Email sent via @itsalok.in!'));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send email.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111827]/35 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={handleSaveDraft}
    >
      <div
        className="w-full max-w-[640px] bg-white border border-[#EAECEF] rounded-t-2xl sm:rounded-2xl shadow-[0_20px_60px_rgba(17,24,39,0.18)] overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#EAECEF] flex items-center justify-between bg-[#FAFAFB]">
          <h3 className="font-display font-bold text-sm text-[#111827]">New Message</h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveDraft}
              className="text-xs font-medium text-[#6B7280] hover:text-[#111827] px-2 py-1"
            >
              Save Draft
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-[#6B7280] hover:bg-[#EAECEF]"
              aria-label="Discard"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSend} className="flex-1 flex flex-col overflow-y-auto">
          <div className="px-5 divide-y divide-[#F3F4F6]">
            {/* From Account Switcher */}
            <div className="py-2.5 flex items-center gap-3 text-xs">
              <span className="w-12 text-[#9CA3AF] font-medium">From</span>
              <select
                value={fromUserId}
                onChange={(e) => setFromUserId(e.target.value)}
                className="flex-1 bg-transparent font-medium text-[#111827] outline-none"
              >
                {accounts.map((a) => (
                  <option key={a.user.id} value={a.user.id}>
                    {a.user.fullName} &lt;{a.user.email}&gt;
                  </option>
                ))}
              </select>
            </div>

            {/* To */}
            <div className="py-2.5 flex items-center gap-3 text-xs">
              <span className="w-12 text-[#9CA3AF] font-medium">To</span>
              <input
                type="text"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="recipient@itsalok.in, colleague@example.com"
                className="flex-1 bg-transparent text-sm text-[#111827] outline-none placeholder:text-[#9CA3AF]"
              />
              {!showCcBcc && (
                <button
                  type="button"
                  onClick={() => setShowCcBcc(true)}
                  className="text-[11px] font-semibold text-[#6B7280] hover:text-[#111827]"
                >
                  Cc/Bcc
                </button>
              )}
            </div>

            {showCcBcc && (
              <>
                <div className="py-2.5 flex items-center gap-3 text-xs">
                  <span className="w-12 text-[#9CA3AF] font-medium">Cc</span>
                  <input
                    type="text"
                    value={cc}
                    onChange={(e) => setCc(e.target.value)}
                    placeholder="cc@itsalok.in"
                    className="flex-1 bg-transparent text-sm text-[#111827] outline-none placeholder:text-[#9CA3AF]"
                  />
                </div>
                <div className="py-2.5 flex items-center gap-3 text-xs">
                  <span className="w-12 text-[#9CA3AF] font-medium">Bcc</span>
                  <input
                    type="text"
                    value={bcc}
                    onChange={(e) => setBcc(e.target.value)}
                    placeholder="bcc@itsalok.in"
                    className="flex-1 bg-transparent text-sm text-[#111827] outline-none placeholder:text-[#9CA3AF]"
                  />
                </div>
              </>
            )}

            {/* Subject */}
            <div className="py-2.5 flex items-center gap-3 text-xs">
              <span className="w-12 text-[#9CA3AF] font-medium">Subject</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject"
                className="flex-1 bg-transparent text-sm font-semibold text-[#111827] outline-none placeholder:text-[#9CA3AF]"
              />
            </div>
          </div>

          <textarea
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
            placeholder="Write your message..."
            rows={10}
            className="flex-1 w-full px-5 py-4 text-sm text-[#111827] outline-none resize-none placeholder:text-[#9CA3AF]"
          />

          {attachments.length > 0 && (
            <div className="px-5 py-2.5 border-t border-[#F3F4F6] flex flex-wrap gap-2">
              {attachments.map((att, idx) => (
                <div
                  key={`${att.filename}-${idx}`}
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#F3F4F6] text-xs font-medium text-[#111827]"
                >
                  <span className="truncate max-w-[160px]">{att.filename}</span>
                  <span className="text-[#9CA3AF]">{formatBytes(att.sizeBytes)}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((p) => p.filter((_, i) => i !== idx))}
                    className="text-[#6B7280] hover:text-[#BE123C]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="mx-5 mb-2 px-3 py-2 bg-[#FFE4E6] text-[#BE123C] text-xs font-medium rounded-xl">
              {error}
            </div>
          )}

          {/* Footer */}
          <div className="px-5 py-3 border-t border-[#EAECEF] bg-[#FAFAFB] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={handleFilePick}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg border border-[#E2E5EB] bg-white hover:bg-[#F3F4F6] text-xs font-semibold text-[#374151] inline-flex items-center gap-1.5"
              >
                <Paperclip className="w-3.5 h-3.5" /> Attach File
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-[#9CA3AF] hover:text-[#BE123C] hover:bg-[#FFE4E6]"
                title="Discard draft"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <button
              type="submit"
              disabled={sending}
              className="px-5 h-9 compose-btn-glossy text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sending ? 'Sending...' : 'Send email'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
