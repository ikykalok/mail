import React, { useMemo, useState } from 'react';
import { Calendar as CalIcon, ChevronLeft, ChevronRight, MapPin, Plus, Trash2 } from 'lucide-react';
import { CalendarEventItem } from '../lib/api';

interface CalendarViewProps {
  events: CalendarEventItem[];
  onCreateEvent: (payload: {
    title: string;
    description?: string;
    startAt: number;
    endAt: number;
    location?: string;
  }) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarView({ events, onCreateEvent, onDeleteEvent }: CalendarViewProps) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [title, setTitle] = useState('');
  const [dateStr, setDateStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeStr, setTimeStr] = useState('15:00');
  const [location, setLocation] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const daysGrid = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; key: string }> = [];
    for (let i = 0; i < firstDow; i++) cells.push({ day: null, key: `pad-${i}` });
    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(month + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      cells.push({ day: d, key: `${year}-${mStr}-${dStr}` });
    }
    return cells;
  }, [cursor]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const ev of events) {
      const key = new Date(ev.startAt * 1000).toISOString().slice(0, 10);
      const list = map.get(key) || [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [events]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      const startEpoch = Math.floor(new Date(`${dateStr}T${timeStr}:00`).getTime() / 1000);
      await onCreateEvent({
        title: title.trim(),
        startAt: Number.isFinite(startEpoch) ? startEpoch : Math.floor(Date.now() / 1000),
        endAt: (Number.isFinite(startEpoch) ? startEpoch : Math.floor(Date.now() / 1000)) + 3600,
        location: location.trim() || undefined,
      });
      setTitle('');
      setLocation('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-white space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display font-bold text-xl text-[#111827]">Calendar</h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Schedule events or save meeting invites straight from your emails.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
            className="p-2 rounded-xl border border-[#EAECEF] hover:bg-[#F3F4F6]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold text-[#111827] min-w-[130px] text-center">
            {cursor.toLocaleString(undefined, { month: 'long', year: 'numeric' })}
          </span>
          <button
            type="button"
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
            className="p-2 rounded-xl border border-[#EAECEF] hover:bg-[#F3F4F6]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Month Grid */}
        <div className="xl:col-span-7 border border-[#EAECEF] rounded-2xl overflow-hidden">
          <div className="grid grid-cols-7 bg-[#FAFAFB] border-b border-[#EAECEF]">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-2 text-center text-[11px] font-semibold text-[#6B7280]">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-[#F3F4F6]">
            {daysGrid.map((cell) => {
              const dayEvents = cell.day ? eventsByDay.get(cell.key) || [] : [];
              const isToday = cell.key === new Date().toISOString().slice(0, 10);
              return (
                <div key={cell.key} className="min-h-[78px] p-1.5 bg-white">
                  {cell.day && (
                    <>
                      <span
                        className={`inline-flex w-6 h-6 items-center justify-center rounded-full text-xs font-semibold ${
                          isToday ? 'bg-[#2563EB] text-white' : 'text-[#374151]'
                        }`}
                      >
                        {cell.day}
                      </span>
                      <div className="mt-1 space-y-1">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className="px-1.5 py-0.5 rounded bg-[#DBEAFE] text-[#1D4ED8] text-[10px] font-semibold truncate"
                          >
                            {ev.title}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Add Event + Agenda */}
        <div className="xl:col-span-5 space-y-4">
          <form onSubmit={handleAdd} className="p-4 rounded-2xl border border-[#EAECEF] bg-[#FAFAFB] space-y-3">
            <p className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Add Event
            </p>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Event title (e.g. Design Review)"
              className="w-full px-3 h-9 bg-white border border-[#E2E5EB] rounded-xl text-xs outline-none focus:border-[#3B82F6]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="px-3 h-9 bg-white border border-[#E2E5EB] rounded-xl text-xs outline-none"
              />
              <input
                type="time"
                value={timeStr}
                onChange={(e) => setTimeStr(e.target.value)}
                className="px-3 h-9 bg-white border border-[#E2E5EB] rounded-xl text-xs outline-none"
              />
            </div>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location or meeting link (optional)"
              className="w-full px-3 h-9 bg-white border border-[#E2E5EB] rounded-xl text-xs outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-9 compose-btn-glossy text-white text-xs font-semibold"
            >
              {submitting ? 'Adding...' : 'Create Event'}
            </button>
          </form>

          <div className="border border-[#EAECEF] rounded-2xl p-4 space-y-2.5">
            <p className="text-xs font-bold text-[#111827]">Upcoming Agenda ({events.length})</p>
            {events.length === 0 ? (
              <p className="text-xs text-[#6B7280]">No scheduled events yet.</p>
            ) : (
              events.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 rounded-xl bg-[#FAFAFB] border border-[#EAECEF] flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#111827] truncate">{ev.title}</p>
                    <p className="text-[11px] text-[#6B7280] flex items-center gap-1 mt-0.5">
                      <CalIcon className="w-3 h-3" />
                      {new Date(ev.startAt * 1000).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                    {ev.location && (
                      <p className="text-[11px] text-[#6B7280] flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3" /> {ev.location}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteEvent(ev.id)}
                    className="p-1 text-[#9CA3AF] hover:text-[#BE123C]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
