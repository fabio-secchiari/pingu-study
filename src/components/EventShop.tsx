import { useState } from 'react';
import { db } from '../db';
import { cosmeticsOf, type CosmeticSlot, type Profile, type SeasonalCosmetic, type StudySession } from '../types';
import { activeEvents, coinsOf, daysLeft, giftedBetween, itemsOf, owns, type EventInstance } from '../lib/events';
import Penguin from './Penguin';

const coinsText = (inst: EventInstance, n: number) =>
  `${n} ${n === 1 ? inst.def.currency.one : inst.def.currency.many}`;

/** Banner in cima all'igloo durante un evento. */
export function EventBanner({ sessions, mine, partner }: { sessions: StudySession[]; mine?: Profile; partner?: Profile }) {
  return (
    <>
      {activeEvents().map((inst) => {
        const days = daysLeft(inst);
        const me = coinsOf(inst, sessions, mine, partner);
        const other = partner ? coinsOf(inst, sessions, partner, mine) : null;
        const gotFrom = giftedBetween(inst, partner, mine);
        return (
          <div
            key={inst.key}
            className="p-4 rounded-3xl bg-gradient-to-r from-[#e8f5ec] via-white to-[#fdeaea] border border-[#bfe0c8] flex flex-wrap items-center gap-3"
          >
            <span className="text-4xl" aria-hidden>
              {inst.def.emoji}
            </span>
            <div className="flex-1 min-w-52">
              <p className="font-bold">Evento {inst.def.name}</p>
              <p className="text-sm text-ink/70">
                Ogni pomodoro vale anche un {inst.def.currency.one} {inst.def.currency.emoji}: spendili per gli accessori in
                edizione limitata. {days <= 1 ? 'Ultimo giorno!' : `Mancano ${days} giorni.`}
              </p>
              {partner && gotFrom > 0 && (
                <p className="text-sm mt-1">
                  🎁 {partner.name} ti ha regalato <b>{coinsText(inst, gotFrom)}</b>
                </p>
              )}
            </div>
            <div className="text-sm text-right tabular-nums">
              {mine && (
                <p>
                  {mine.name}: <b>{inst.def.currency.emoji} {me.left}</b>
                </p>
              )}
              {partner && other && (
                <p className="text-ink/60">
                  {partner.name}: {inst.def.currency.emoji} {other.left}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}

/** Negozio dell'evento: compra con le monete dell'evento, poi indossa. */
export default function EventShop({
  sessions,
  mine,
  partner,
}: {
  sessions: StudySession[];
  mine: Profile;
  partner?: Profile;
}) {
  const current = cosmeticsOf(mine);

  const wear = (c: SeasonalCosmetic, slot: CosmeticSlot) => {
    const on = current[slot] === c.id;
    return db.profiles.update(mine.id, { cosmetics: { ...current, [slot]: on ? undefined : c.id }, accessory: undefined });
  };

  const buy = async (inst: EventInstance, c: SeasonalCosmetic) => {
    const { left } = coinsOf(inst, sessions, mine, partner);
    if (left < c.cost || owns(mine, c.id)) return;
    if (!confirm(`Comprare "${c.label}" per ${coinsText(inst, c.cost)}? Resterà tuo per sempre.`)) return;
    await db.profiles.update(mine.id, {
      owned: [...(mine.owned ?? []), { id: c.id, event: inst.key, paid: c.cost, at: Date.now() }],
      // Lo indossi subito
      cosmetics: { ...current, [c.slot]: c.id },
      accessory: undefined,
    });
  };

  return (
    <div className="space-y-4">
      {activeEvents().map((inst) => {
        const coins = coinsOf(inst, sessions, mine, partner);
        const items = itemsOf(inst);
        const groups = [...new Set(items.map((c) => c.group))];
        return (
          <div key={inst.key} className="space-y-3">
            <div className="p-3 rounded-2xl bg-[#eef8f1] border border-[#bfe0c8] text-sm space-y-0.5">
              <p>
                Hai <b>{inst.def.currency.emoji} {coins.left}</b> da spendere · {coins.earned} pomodori fatti durante
                l'evento
              </p>
              {(coins.received > 0 || coins.given > 0) && (
                <p className="text-xs text-ink/70">
                  {coins.received > 0 && `🎁 ${coinsText(inst, coins.received)} ricevuti`}
                  {coins.received > 0 && coins.given > 0 && ' · '}
                  {coins.given > 0 && `💝 ${coinsText(inst, coins.given)} regalati`}
                </p>
              )}
              <p className="text-xs text-ink/60">
                Quello che compri resta tuo per sempre. {inst.def.expiry}: mancano {daysLeft(inst)} giorni.
              </p>
            </div>
            {partner && (
              <GiftBox inst={inst} sessions={sessions} mine={mine} partner={partner} left={coins.left} />
            )}
            {groups.map((g) => (
              <div key={g} className="space-y-2">
                <p className="text-xs font-semibold text-ink/60">{g}</p>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {items
                    .filter((c) => c.group === g)
                    .map((c) => {
                      const mineToo = owns(mine, c.id);
                      const missing = c.cost - coins.left;
                      const slots: CosmeticSlot[] = c.slot === 'pinna' ? ['pinnaSx', 'pinna'] : [c.slot];
                      return (
                        <div
                          key={c.id}
                          className={`p-2 rounded-2xl border text-center flex flex-col ${
                            mineToo ? 'border-[#9fd3b0] bg-[#f3fbf5]' : 'border-ink/10 bg-white'
                          }`}
                        >
                          <Penguin color={mine.color} cosmetics={{ [c.slot]: c.id }} className="w-10 h-12 mx-auto" />
                          <span className="block text-[11px] leading-tight mt-1 flex-1">{c.label}</span>
                          {mineToo ? (
                            <div className="flex gap-1 mt-1.5 justify-center">
                              {slots.map((sl) => (
                                <button
                                  key={sl}
                                  onClick={() => wear(c, sl)}
                                  className={`px-1.5 py-1 rounded-lg text-[10px] font-medium ${
                                    current[sl] === c.id ? 'bg-penguin-blue text-white' : 'bg-penguin-blue-soft'
                                  }`}
                                >
                                  {current[sl] === c.id ? 'Togli' : sl === 'pinnaSx' ? 'Sx' : sl === 'pinna' ? 'Dx' : 'Indossa'}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <button
                              onClick={() => buy(inst, c)}
                              disabled={missing > 0}
                              className="mt-1.5 px-1.5 py-1 rounded-lg text-[11px] font-semibold bg-penguin-pink text-white disabled:bg-ink/5 disabled:text-ink/50"
                              title={missing > 0 ? `Ti mancano ${coinsText(inst, missing)}` : 'Compra'}
                            >
                              {inst.def.currency.emoji} {c.cost}
                            </button>
                          )}
                          {!mineToo && missing > 0 && <span className="text-[10px] text-ink/45 mt-0.5">ne mancano {missing}</span>}
                        </div>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** Regala monete dell'evento all'altra persona, per fare una colletta. */
function GiftBox({
  inst,
  sessions,
  mine,
  partner,
  left,
}: {
  inst: EventInstance;
  sessions: StudySession[];
  mine: Profile;
  partner: Profile;
  left: number;
}) {
  const [amount, setAmount] = useState(1);
  const [sent, setSent] = useState('');
  const theirs = coinsOf(inst, sessions, partner, mine).left;
  const n = Math.min(Math.max(1, Math.floor(amount) || 1), Math.max(1, left));
  const cur = inst.def.currency;

  // Accessori che l'altra persona non ha e che con un tuo aiuto potrebbe comprare
  const reachable = itemsOf(inst)
    .filter((c) => !owns(partner, c.id) && c.cost > theirs && c.cost - theirs <= left)
    .sort((a, b) => a.cost - theirs - (b.cost - theirs))
    .slice(0, 4);

  const give = async (qty: number) => {
    if (qty < 1 || qty > left) return;
    if (!confirm(`Regalare ${coinsText(inst, qty)} a ${partner.name}?`)) return;
    await db.profiles.update(mine.id, {
      gifts: [...(mine.gifts ?? []), { event: inst.key, to: partner.userId, amount: qty, at: Date.now() }],
    });
    setSent(`${coinsText(inst, qty)} ${qty === 1 ? 'regalato' : 'regalati'} a ${partner.name} 💝`);
    setAmount(1);
  };

  return (
    <div className="p-3 rounded-2xl bg-penguin-pink-soft/60 border border-penguin-pink/40 text-sm space-y-2">
      <p className="font-semibold">
        🎁 Regala {cur.many} a {partner.name}{' '}
        <span className="font-normal text-ink/60">
          (ne ha {cur.emoji} {theirs})
        </span>
      </p>
      {left < 1 ? (
        <p className="text-xs text-ink/60">Fai qualche pomodoro per avere {cur.many} da regalare.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-xl bg-white border border-ink/10">
              <button
                onClick={() => setAmount(n - 1)}
                disabled={n <= 1}
                className="px-2.5 py-1 disabled:opacity-30"
                aria-label="Meno"
              >
                −
              </button>
              <input
                type="number"
                min={1}
                max={left}
                value={n}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-12 text-center tabular-nums bg-transparent outline-none"
                aria-label={`Quanti ${cur.many}`}
              />
              <button
                onClick={() => setAmount(n + 1)}
                disabled={n >= left}
                className="px-2.5 py-1 disabled:opacity-30"
                aria-label="Più"
              >
                +
              </button>
            </div>
            <button
              onClick={() => give(n)}
              className="px-3 py-1.5 rounded-xl bg-penguin-pink-dark text-white font-semibold"
            >
              Regala {cur.emoji} {n}
            </button>
          </div>
          {reachable.length > 0 && (
            <div className="text-xs text-ink/70 space-y-1">
              <p>Colletta: con un tuo aiuto {partner.name} potrebbe comprare</p>
              <div className="flex flex-wrap gap-1.5">
                {reachable.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => give(c.cost - theirs)}
                    className="flex items-center gap-1 pl-1 pr-2 py-0.5 rounded-full bg-white border border-ink/10"
                    title={`Regala i ${c.cost - theirs} che mancano`}
                  >
                    <Penguin color={partner.color} cosmetics={{ [c.slot]: c.id }} className="w-5 h-6" />
                    {c.label}: {c.cost - theirs === 1 ? 'ne manca 1' : `ne mancano ${c.cost - theirs}`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
      {sent && <p className="text-xs text-[#2f7a4a]">{sent}</p>}
      <p className="text-[11px] text-ink/50">Un regalo non si può riprendere indietro.</p>
    </div>
  );
}
