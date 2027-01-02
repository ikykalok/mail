import React, { useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  BadgeCheck,
  CalendarPlus,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Film,
  FolderInput,
  Forward,
  Image,
  Mail,
  MoreVertical,
  Reply,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { AiAnalysis, api, EmailDetail, MailFolder } from '../lib/api';
import { formatBytes, formatFullTimestamp, UserAvatar } from './WorkspaceUtils';

interface EmailReaderPaneProps {
  email: EmailDetail | null;
  currentIndex: number;
  totalCount: number;
  folders: MailFolder[];
  aiPanelOpen: boolean;
  onCloseAiPanel: () => void;
  onBackMobile?: () => void;
  onPrev: () => void;
  onNext: () => void;
  onDelete: () => void;
  onToggleStar: () => void;
  onToggleRead: () => void;
  onMoveToFolder: (folderId: string) => void;
  onReply: (email: EmailDetail, presetBody?: string) => void;
  onForward: (email: EmailDetail) => void;
  onCopyOtp: (code: string) => void;
  onAddToTasks: (title: string, emailId: string) => void;
  onAddToCalendar: (title: string, emailId: string) => void;
}

function AttachmentIcon({ type }: { type: string }) {
  if (type.startsWith('image/')) return <Image className="w-4 h-4 text-[#6B7280]" />;
  if (type.startsWith('video/')) return <Film className="w-4 h-4 text-[#6B7280]" />;
  return <FileText className="w-4 h-4 text-[#6B7280]" />;
}

export function EmailReaderPane({
  email,
  currentIndex,
  totalCount,
  folders,
  aiPanelOpen,
  onCloseAiPanel,
  onBackMobile,
  onPrev,
  onNext,
  onDelete,
  onToggleStar,
  onToggleRead,
  onMoveToFolder,
  onReply,
  onForward,
  onCopyOtp,
  onAddToTasks,
  onAddToCalendar,
}: EmailReaderPaneProps) {
  const [allowImages, setAllowImages] = useState(false);
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [aiResult, setAiResult] = useState<AiAnalysis | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const sanitizedHtml = useMemo(() => {
    if (!email?.htmlBody) return null;
    let html = email.htmlBody;
    if (!allowImages) {
      html = html.replace(/<img\b[^>]*>/gi, (tag) => {
        if (/width=["']?(?:0|1)|height=["']?(?:0|1)|open|track|pixel/i.test(tag)) {
          return '';
        }
        return '<span style="display:inline-block;padding:2px 8px;border-radius:6px;background:#F3F4F6;color:#6B7280;font-size:11px;font-weight:500;">[External image blocked]</span>';
      });
    }
    return DOMPurify.sanitize(html, {
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick'],
    });
  }, [email?.htmlBody, allowImages]);

  React.useEffect(() => {
    setAiResult(null);
    setAllowImages(false);
    if (aiPanelOpen && email) {
      setAiLoading(true);
      api
        .analyzeAi({ emailId: email.id })
        .then(setAiResult)
        .catch(() => {})
        .finally(() => setAiLoading(false));
    }
  }, [email?.id, aiPanelOpen]);

  if (!email) {
    return (
      <div className="flex-1 flex items-center justify-center p-10 bg-white">
        <div className="text-center max-w-xs">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F3F4F6] flex items-center justify-center text-[#6B7280] mb-3">
            <Mail className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-[#111827]">Select an email to read</p>
          <p className="mt-1 text-xs text-[#6B7280]">
            AI importance highlights, OTP copy, and attachment downloads appear here.
          </p>
        </div>
      </div>
    );
  }

  const downloadAll = () => {
    for (const att of email.attachments || []) {
      const a = document.createElement('a');
      a.href = api.getAttachmentDownloadUrl(att.id);
      a.download = att.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#FFFFFF] h-full overflow-hidden">
      {/* Toolbar (Exact Match to Screenshot 6) */}
      <div className="px-5 py-3 border-b border-[#F3F4F6] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {onBackMobile && (
            <button
              type="button"
              onClick={onBackMobile}
              className="lg:hidden p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
              aria-label="Back to list"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onDelete}
            title="Delete"
            className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#FFE4E6] hover:text-[#BE123C]"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setFolderMenuOpen((v) => !v)}
              title="Move to folder"
              className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
            >
              <Archive className="w-4 h-4" />
            </button>
            {folderMenuOpen && (
              <div className="absolute left-0 top-9 z-30 w-44 bg-white border border-[#EAECEF] rounded-xl shadow-[0_12px_28px_rgba(17,24,39,0.12)] py-1 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setFolderMenuOpen(false);
                    onMoveToFolder('archive');
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#F3F4F6]"
                >
                  Archive
                </button>
                {folders.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setFolderMenuOpen(false);
                      onMoveToFolder(f.id);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-[#F3F4F6] flex items-center gap-2"
                  >
                    <FolderInput className="w-3.5 h-3.5 text-[#6B7280]" /> {f.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onMoveToFolder('spam')}
            title="Mark as spam"
            className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
          >
            <AlertTriangle className="w-4 h-4" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((v) => !v)}
              title="More actions"
              className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
            {moreMenuOpen && (
              <div className="absolute left-0 top-9 z-30 w-48 bg-white border border-[#EAECEF] rounded-xl shadow-[0_12px_28px_rgba(17,24,39,0.12)] py-1 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onToggleRead();
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#F3F4F6]"
                >
                  {email.isRead ? 'Mark as Unread' : 'Mark as Read'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onAddToTasks(email.subject, email.id);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#F3F4F6] flex items-center gap-2"
                >
                  <CheckSquare className="w-3.5 h-3.5 text-[#6B7280]" /> Add to Tasks
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onAddToCalendar(email.subject, email.id);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#F3F4F6] flex items-center gap-2"
                >
                  <CalendarPlus className="w-3.5 h-3.5 text-[#6B7280]" /> Add to Calendar
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Pagination < 1 of N > */}
        <div className="flex items-center gap-2 text-xs font-medium text-[#6B7280]">
          <button
            type="button"
            onClick={onPrev}
            disabled={currentIndex <= 0}
            className="p-1 rounded-lg hover:bg-[#F3F4F6] disabled:opacity-35"
            aria-label="Previous email"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span>
            {currentIndex + 1} of {Math.max(1, totalCount)}
          </span>
          <button
            type="button"
            onClick={onNext}
            disabled={currentIndex >= totalCount - 1}
            className="p-1 rounded-lg hover:bg-[#F3F4F6] disabled:opacity-35"
            aria-label="Next email"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Email Content */}
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
        {/* Subject + Timestamp */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <h1 className="font-display font-bold text-xl text-[#111827] leading-snug">
            {email.subject}
          </h1>
          <span className="text-xs font-medium text-[#9CA3AF] shrink-0 pt-1">
            {formatFullTimestamp(email.receivedAt)}
          </span>
        </div>

        {/* Sender Row */}
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <UserAvatar name={email.fromName} seed={email.fromAddress} size={40} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                {email.senderVerified && (
                  <BadgeCheck className="w-4 h-4 text-[#2563EB] shrink-0" />
                )}
                <span className="text-sm font-semibold text-[#111827]">{email.fromName}</span>
                <span className="text-xs text-[#6B7280] truncate">{email.fromAddress}</span>
              </div>
              <p className="text-xs text-[#6B7280] mt-0.5 truncate">
                <span className="text-[#9CA3AF]">To:</span> {email.toAddresses || email.toAddress}
                {email.ccAddresses ? (
                  <>
                    {' '}
                    <span className="text-[#9CA3AF]">Cc:</span> {email.ccAddresses}
                  </>
                ) : null}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleStar}
              title="Star"
              className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6]"
            >
              <Star className={`w-4 h-4 ${email.isStarred ? 'fill-[#F59E0B] text-[#F59E0B]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onReply(email)}
              title="Reply"
              className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
            >
              <Reply className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onForward(email)}
              title="Forward"
              className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
            >
              <Forward className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* AI Importance / OTP Highlight Banner */}
        {(email.otpCode || email.isImportant) && (
          <div className="px-4 py-2.5 rounded-xl bg-[#F6F0FF] border border-[#EDE4FF] flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-medium text-[#7C3AED]">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                {email.otpCode
                  ? `OTP Detected: ${email.otpCode} — Tap to Copy`
                  : 'This message is highly important.'}
              </span>
            </div>
            {email.otpCode && (
              <button
                type="button"
                onClick={() => onCopyOtp(email.otpCode!)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#7C3AED] text-white text-xs font-semibold hover:bg-[#6D28D9]"
              >
                <Copy className="w-3 h-3" /> Copy {email.otpCode}
              </button>
            )}
          </div>
        )}

        {/* AI Assistant Drawer (when purple sparkle button is active) */}
        {aiPanelOpen && (
          <div className="p-4 rounded-xl bg-[#FAF5FF] border border-[#E9D5FF] space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7C3AED]">
                <Sparkles className="w-4 h-4" /> My Mail AI Assistant
              </span>
              <button
                type="button"
                onClick={onCloseAiPanel}
                className="text-xs text-[#6B7280] hover:text-[#111827]"
              >
                Hide
              </button>
            </div>
            {aiLoading ? (
              <p className="text-xs text-[#6B7280]">Analyzing email...</p>
            ) : aiResult ? (
              <>
                <ul className="space-y-1 text-xs text-[#374151] list-disc pl-4">
                  {aiResult.summaryBullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {aiResult.quickReplies.map((r, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => onReply(email, r)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-[#E9D5FF] text-[11px] font-medium text-[#6D28D9] hover:bg-[#F3E8FF]"
                    >
                      ↩ {r}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onAddToTasks(aiResult.suggestedTask?.title || email.subject, email.id)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E7EB] text-[11px] font-semibold text-[#111827] hover:bg-[#F3F4F6]"
                  >
                    + Add to Tasks
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddToCalendar(aiResult.suggestedEvent?.title || email.subject, email.id)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E7EB] text-[11px] font-semibold text-[#111827] hover:bg-[#F3F4F6]"
                  >
                    + Add to Calendar
                  </button>
                </div>
              </>
            ) : null}
          </div>
        )}

        {/* Privacy Tracker Shield (Subtle inline pill when trackers blocked or external images present) */}
        {(email.trackersBlocked > 0 || email.hasExternalImages) && (
          <div className="flex items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              {email.trackersBlocked > 0
                ? `${email.trackersBlocked} Trackers Blocked`
                : 'Trackers Blocked'}
            </span>
            {email.hasExternalImages && (
              <button
                type="button"
                onClick={() => setAllowImages((v) => !v)}
                className="px-2.5 py-1 rounded-full bg-[#F3F4F6] text-[#374151] font-medium hover:bg-[#E5E7EB]"
              >
                {allowImages ? 'Hide External Images' : 'Load External Images'}
              </button>
            )}
          </div>
        )}

        {/* Email Body */}
        <div className="pt-1 text-[14px] leading-[1.65] text-[#1F2937] overflow-x-auto">
          {sanitizedHtml ? (
            <div
              className="prose prose-sm max-w-none break-words"
              dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
            />
          ) : (
            <pre className="whitespace-pre-wrap font-sans text-[14px] text-[#1F2937]">
              {email.textBody}
            </pre>
          )}
        </div>

        {/* Attachment Box (Exact Match to Screenshot 3 & 6) */}
        {email.attachments && email.attachments.length > 0 && (
          <div className="mt-6 p-4 rounded-xl border border-[#EAECEF] bg-[#FAFAFB]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-[#111827]">Attachment</span>
                <span className="text-[#6B7280]">
                  Secured by <strong className="text-[#111827]">My Mail</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={downloadAll}
                title="Download All"
                className="p-1.5 rounded-lg text-[#374151] hover:bg-[#EAECEF]"
              >
                <Download className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {email.attachments.map((att) => (
                <div
                  key={att.id}
                  className="px-3 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#E5E7EB] flex items-start gap-2.5 min-w-[185px]"
                >
                  <div className="pt-0.5">
                    <AttachmentIcon type={att.contentType} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#111827] truncate max-w-[150px]">
                      {att.filename}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-[11px]">
                      <span className="text-[#9CA3AF]">{formatBytes(att.sizeBytes)}</span>
                      <span className="text-[#E5E7EB]">|</span>
                      <a
                        href={api.getAttachmentDownloadUrl(att.id)}
                        download={att.filename}
                        className="font-semibold text-[#2563EB] hover:underline"
                      >
                        Download
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
