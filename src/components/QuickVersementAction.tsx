import React, { useState } from 'react';
import { CircleDollarSign, X } from 'lucide-react';
import { User, Versement } from '../types';
import { addVersement } from '../utils/dataService';

interface QuickVersementActionProps {
  user: User;
  variant?: 'green' | 'espresso';
}

const todayKey = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
};

const QuickVersementAction: React.FC<QuickVersementActionProps> = ({ user, variant = 'green' }) => {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayKey());
  const [cashier, setCashier] = useState(user.username || '');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const close = () => {
    if (busy) return;
    setOpen(false);
    setError('');
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedAmount = Number(amount);
    if (!date || !cashier.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Renseignez la date, le nom du caissier et un montant supérieur à zéro.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const versement: Versement = {
        id: `${Date.now()}`,
        date,
        nomCaissier: cashier.trim(),
        montant: parsedAmount
      };
      await addVersement(versement);
      window.dispatchEvent(new CustomEvent('versementUpdated', { detail: versement }));
      setOpen(false);
      setDate(todayKey());
      setCashier(user.username || '');
      setAmount('');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Impossible d’enregistrer le versement.');
    } finally {
      setBusy(false);
    }
  };

  const buttonClass = variant === 'green'
    ? 'inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800'
    : 'inline-flex items-center justify-center gap-2 rounded-xl border border-espresso-900/10 bg-white px-4 py-2.5 text-sm font-semibold text-espresso-800 transition hover:bg-cream-100';

  return <>
    <button type="button" className={buttonClass} onClick={() => setOpen(true)}>
      <CircleDollarSign className="h-5 w-5" />
      <span>Enregistrer un versement</span>
    </button>

    {open && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="quick-versement-title" className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h2 id="quick-versement-title" className="text-lg font-bold text-gray-900">Enregistrer un versement</h2>
            <p className="mt-1 text-xs text-gray-500">Enregistrez rapidement les fonds remis à la caisse.</p>
          </div>
          <button type="button" aria-label="Fermer" onClick={close} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><X className="h-5 w-5" /></button>
        </header>
        <form onSubmit={submit} className="space-y-4 p-5">
          {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          <div>
            <label htmlFor="quick-versement-date" className="mb-1 block text-sm font-medium text-gray-700">Date du versement</label>
            <input id="quick-versement-date" type="date" required value={date} onChange={event => setDate(event.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" />
          </div>
          <div>
            <label htmlFor="quick-versement-cashier" className="mb-1 block text-sm font-medium text-gray-700">Nom du caissier</label>
            <input id="quick-versement-cashier" required value={cashier} onChange={event => setCashier(event.target.value)} placeholder="Nom du caissier" className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" />
          </div>
          <div>
            <label htmlFor="quick-versement-amount" className="mb-1 block text-sm font-medium text-gray-700">Montant versé (FCFA)</label>
            <input id="quick-versement-amount" type="number" min="1" step="1" required value={amount} onChange={event => setAmount(event.target.value)} placeholder="Ex. 25000" className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" />
          </div>
          <footer className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={close} disabled={busy} className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">Annuler</button>
            <button type="submit" disabled={busy} className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60">{busy ? 'Enregistrement…' : 'Enregistrer le versement'}</button>
          </footer>
        </form>
      </section>
    </div>}
  </>;
};

export default QuickVersementAction;
