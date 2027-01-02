import React, { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { TaskItem } from '../lib/api';

interface TasksViewProps {
  tasks: TaskItem[];
  onCreateTask: (payload: { title: string; dueDate?: string; priority?: string }) => Promise<void>;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onOpenEmail: (emailId: string) => void;
}

export function TasksView({
  tasks,
  onCreateTask,
  onToggleTask,
  onDeleteTask,
  onOpenEmail,
}: TasksViewProps) {
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<'normal' | 'high'>('normal');
  const [adding, setAdding] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setAdding(true);
    try {
      await onCreateTask({ title: title.trim(), dueDate: dueDate || undefined, priority });
      setTitle('');
      setDueDate('');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-white space-y-5">
      <div>
        <h1 className="font-display font-bold text-xl text-[#111827]">Tasks & To-dos</h1>
        <p className="text-xs text-[#6B7280] mt-0.5">
          Track action items or turn any email into a task in 1 click.
        </p>
      </div>

      <form onSubmit={handleAdd} className="p-4 rounded-2xl border border-[#EAECEF] bg-[#FAFAFB] flex flex-wrap gap-2.5 items-center">
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a new task..."
          className="flex-1 min-w-[200px] px-3.5 h-10 bg-white border border-[#E2E5EB] rounded-xl text-sm outline-none focus:border-[#3B82F6]"
        />
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="px-3 h-10 bg-white border border-[#E2E5EB] rounded-xl text-xs outline-none"
        />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value === 'high' ? 'high' : 'normal')}
          className="px-3 h-10 bg-white border border-[#E2E5EB] rounded-xl text-xs font-medium outline-none"
        >
          <option value="normal">Normal</option>
          <option value="high">High Priority</option>
        </select>
        <button
          type="submit"
          disabled={adding}
          className="px-4 h-10 compose-btn-glossy text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Add Task
        </button>
      </form>

      <div className="divide-y divide-[#F3F4F6] border border-[#EAECEF] rounded-2xl overflow-hidden">
        {tasks.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#6B7280]">
            No tasks yet — add one above or click &ldquo;Add to Tasks&rdquo; inside any email.
          </div>
        ) : (
          tasks.map((t) => (
            <div key={t.id} className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAFAFB]">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => onToggleTask(t)}
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                    t.isCompleted
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'border-[#D1D5DB] bg-white hover:border-[#2563EB]'
                  }`}
                >
                  {t.isCompleted && <Check className="w-3.5 h-3.5" />}
                </button>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-medium truncate ${
                      t.isCompleted ? 'line-through text-[#9CA3AF]' : 'text-[#111827]'
                    }`}
                  >
                    {t.title}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-[#6B7280] mt-0.5">
                    {t.priority === 'high' && (
                      <span className="px-1.5 py-0.5 rounded bg-[#FFE4E6] text-[#BE123C] font-semibold">
                        High
                      </span>
                    )}
                    {t.dueDate && <span>Due {t.dueDate}</span>}
                    {t.linkedEmailId && (
                      <button
                        type="button"
                        onClick={() => onOpenEmail(t.linkedEmailId!)}
                        className="text-[#2563EB] font-semibold hover:underline"
                      >
                        View linked email
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeleteTask(t.id)}
                className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#BE123C] hover:bg-[#FFE4E6]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
