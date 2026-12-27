import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import Penguin from '../components/Penguin';
import { cosmeticsOf } from '../types';
import { useIgloo, useMyUserId, useProfiles } from '../lib/cloud';
import { fishOf, subjectRows } from '../lib/stats';
import { fmtMinutes } from '../components/StudyCalendar';
import { fmtClock, usePomodoro } from '../lib/pomodoro';
import StudyCalendar from '../components/StudyCalendar';
import { activeEvents } from '../lib/events';
import { useEffect, useState } from 'react';
import { serverNow } from '../lib/serverTime';

export default function PomodoroPage() {
  const pomo = usePomodoro();
  const { mode, running, remaining, total, fishPop, subjectId } = pomo;
  const me = useMyUserId();
  const { mine, partner } = useProfiles();
  const igloo = useIgloo();
  const subjects = useLiveQuery(() => db.subjects.orderBy('name').toArray(), []) ?? [];
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? [];

  const toggle = pomo.toggle;
  const reset = pomo.reset;
  const switchTo = pomo.switchTo;
  const setSubjectId = pomo.setSubjectId;
  const [mins, secs] = fmtClock(remaining).split(':');
  // Quando il timer è fermo la pagina non si aggiorna da sola: rinfresca l'orario di fine ogni 20 secondi
  const [, tick] = useState(0);
  useEffect(() => {
    if (running) return;
    const t = setInterval(() => tick((n) => n + 1), 20_000);
    return () => clearInterval(t);
  }, [running]);
  const endsAt = new Date(serverNow() + remaining * 1000).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  const pct = 1 - remaining / total;
  const myFish = fishOf(sessions, me, igloo);
  const partnerStudying = !!partner?.studyingUntil && partner.studyingUntil > Date.now();
  const partnerSubject = partner?.studyingSubject ? subjects.find((x) => x.id === partner.studyingSubject)?.name : undefined;
  const together = partnerStudying && running && mode === 'work';
  const weekAgo = Date.now() - 7 * 86400000;
  const weeklyRows = subjectRows(
    sessions.filter((x) => x.userId === me),
    subjects,
    weekAgo
  );
  const weeklyMax = Math.max(1, ...weeklyRows.map((r) => r.min));

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div className="text-center space-y-4">
        <div className="relative flex justify-center items-end gap-2">
          <Penguin
            color={mine?.color ?? (mode === 'work' ? 'blue' : 'pink')}
            cosmetics={cosmeticsOf(mine)} pose={mine?.pose}
            mood={mode === 'break' ? 'sleepy' : together ? 'love' : 'happy'}
            className="w-24 h-28"
          />
          {partnerStudying && partner && (
            <Penguin color={partner.color} cosmetics={cosmeticsOf(partner)} pose={partner.pose} mood={together ? 'love' : 'happy'} className="w-20 h-24" />
          )}
          {fishPop > 0 && (
            <span key={fishPop} className="anim-float absolute -top-2 text-3xl" style={{ animation: 'float-up 1.6s ease-out forwards' }}>
              🐟{activeEvents()[0]?.def.currency.emoji}
            </span>
          )}
        </div>
        {partnerStudying && partner && (
          <p className="text-sm font-medium text-penguin-pink-dark">
            {together ? `💞 Tu e ${partner.name} state studiando insieme!` : `${partner.name} sta studiando ora: unisciti!`}
            {partnerSubject && <span className="block text-xs font-normal text-ink/60">📚 {partner.name} è su {partnerSubject}</span>}
          </p>
        )}
        <select
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
          aria-label="Materia del pomodoro"
          className={`px-4 py-2 rounded-2xl bg-white/80 border text-sm ${
            !subjectId && subjects.length > 0 ? 'border-penguin-pink-dark text-ink/60' : 'border-penguin-blue-soft'
          }`}
        >
          <option value="">{subjects.length > 0 ? 'Che materia studi? 📚' : 'Senza materia'}</option>
          {subjects.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        <div className="flex justify-center gap-2">
          <button
            onClick={() => switchTo('work')}
            className={`px-4 py-2 rounded-full text-sm font-medium border ${
              mode === 'work'
                ? 'bg-penguin-blue text-white border-penguin-blue'
                : 'bg-white/70 border-penguin-blue-soft text-ink/70'
            }`}
          >
            Studio
          </button>
          <button
            onClick={() => switchTo('break')}
            className={`px-4 py-2 rounded-full text-sm font-medium border ${
              mode === 'break'
                ? 'bg-penguin-pink text-white border-penguin-pink'
                : 'bg-white/70 border-penguin-blue-soft text-ink/70'
            }`}
          >
            Pausa
          </button>
        </div>
        {running && (
          <p className="text-xs text-ink/50">
            Puoi cambiare pagina: il timer resta in alto, così intanto ripassi definizioni e flashcard.
          </p>
        )}
      </div>

      <div className="relative mx-auto w-72 h-72 sm:w-80 sm:h-80">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <circle cx="50" cy="50" r="45" fill="none" stroke="#E3F0FB" strokeWidth="8" />
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke={mode === 'work' ? '#7BB8E8' : '#EC7FA9'}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 45}
            strokeDashoffset={2 * Math.PI * 45 * (1 - pct)}
            style={{ transition: 'stroke-dashoffset 0.3s linear' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="text-6xl font-bold tabular-nums">
            {mins}:{secs}
          </div>
          <div className="text-xs text-ink/50 mt-2">
            {mode === 'work' ? 'Studio' : 'Pausa'}
          </div>
          <div className="text-xs text-ink/45 mt-0.5 tabular-nums" title="Calcolato con l'ora del server">
            {running ? 'finisce' : 'finirebbe'} alle {endsAt}
          </div>
        </div>
      </div>

      <div className="flex justify-center gap-3">
        <button
          onClick={toggle}
          className="px-8 py-4 rounded-2xl bg-penguin-blue text-white font-semibold text-lg shadow-md hover:bg-penguin-blue-dark min-w-[140px]"
        >
          {running ? 'Pausa' : 'Avvia'}
        </button>
        <button
          onClick={reset}
          className="px-6 py-4 rounded-2xl bg-white/80 border border-penguin-blue-soft font-medium hover:bg-penguin-blue-soft"
        >
          Reset
        </button>
        <button
          onClick={pomo.skip}
          className="px-5 py-4 rounded-2xl bg-white/80 border border-penguin-blue-soft font-medium hover:bg-penguin-blue-soft"
          title={mode === 'work' ? 'Passa alla pausa (il pomodoro non viene contato)' : 'Salta la pausa'}
        >
          ⏭
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <label className="p-3 rounded-2xl bg-white/70 border border-penguin-blue-soft">
          <span className="block text-xs text-ink/50 mb-1">Studio (min)</span>
          <input
            type="number"
            min={1}
            max={90}
            value={pomo.work}
            onChange={(e) => pomo.setWork(Math.max(1, +e.target.value || 1))}
            className="w-full text-center bg-transparent font-semibold focus:outline-none"
          />
        </label>
        <label className="p-3 rounded-2xl bg-white/70 border border-penguin-blue-soft">
          <span className="block text-xs text-ink/50 mb-1">Pausa (min)</span>
          <input
            type="number"
            min={1}
            max={30}
            value={pomo.brk}
            onChange={(e) => pomo.setBrk(Math.max(1, +e.target.value || 1))}
            className="w-full text-center bg-transparent font-semibold focus:outline-none"
          />
        </label>
        <div className="p-3 rounded-2xl bg-white/70 border border-penguin-blue-soft">
          <span className="block text-xs text-ink/50 mb-1">I tuoi pesciolini</span>
          <span className="font-semibold text-lg">🐟 {myFish}</span>
        </div>
      </div>

      {weeklyRows.length > 0 && (
        <section className="p-4 rounded-3xl bg-white/70 border border-penguin-blue-soft space-y-2">
          <h3 className="text-sm font-semibold">Ultimi 7 giorni</h3>
          {weeklyRows.map((r) => (
            <div key={r.id || 'none'} className={`flex items-center gap-3 text-sm ${r.none ? 'text-ink/45' : ''}`}>
              <span className={`w-32 truncate ${r.none ? 'italic' : ''}`}>{r.name}</span>
              <div className="flex-1 h-2 rounded-full bg-ink/5 overflow-hidden">
                <div
                  className={`h-full ${r.none ? 'bg-ink/15' : 'bg-penguin-blue'}`}
                  style={{ width: `${(r.min / weeklyMax) * 100}%` }}
                />
              </div>
              <span className="w-16 text-right tabular-nums text-ink/60">{fmtMinutes(r.min)}</span>
            </div>
          ))}
          {weeklyRows.some((r) => r.none) && (
            <p className="text-[11px] text-ink/40">
              Le sessioni senza materia si possono assegnare a una materia dal calendario qui sotto.
            </p>
          )}
        </section>
      )}

      <StudyCalendar sessions={sessions} subjects={subjects} me={me} mine={mine} partner={partner} />
    </div>
  );
}