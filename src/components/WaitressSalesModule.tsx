import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine, ArrowUpFromLine, BadgeCheck, BookOpen, Check,
  Clock3, Plus, RefreshCw, RotateCcw, Search, ShieldCheck, UserRound,
  Wallet, X
} from 'lucide-react';
import { Product, QuickReturn, QuickSale, SalaryAdvance, User, Waitress, WaitressClosing, WaitressClosingLine } from '../types';
import {
  deleteWaitressClosing, getProducts, getQuickReturns, getQuickSales, getSalaryAdvances,
  getWaitressClosings, getWaitresses, recordQuickReturn, recordQuickSale, saveSalaryAdvance,
  saveWaitress, saveWaitressClosing
} from '../utils/dataService';
import QuickVersementAction from './QuickVersementAction';

type Tab = 'sorties' | 'retours' | 'cloture' | 'serveuses' | 'avances';
const TABS: { id: Tab; label: string }[] = [
  { id: 'sorties', label: 'Sortie rapide' },
  { id: 'retours', label: 'Retours' },
  { id: 'cloture', label: 'Point journalier' },
  { id: 'serveuses', label: 'Serveuses' },
  { id: 'avances', label: 'Avances sur salaire' }
];
const localDateKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const closingKey = (date: string, waitressId: string) => `${date}__${waitressId}`;
const money = (amount: number) => `${Math.round(Number(amount) || 0).toLocaleString('fr-FR')} FCFA`;
const buttonClass = 'inline-flex items-center justify-center gap-2 rounded-xl bg-espresso-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-espresso-800 disabled:cursor-not-allowed disabled:opacity-45';
const secondaryClass = 'inline-flex items-center justify-center gap-2 rounded-xl border border-espresso-900/10 bg-white px-4 py-2.5 text-sm font-semibold text-espresso-800 transition hover:bg-cream-100 disabled:cursor-not-allowed disabled:opacity-45';

const WaitressSalesModule: React.FC<{ user: User }> = ({ user }) => {
  const [tab, setTab] = useState<Tab>('sorties');
  const [waitresses, setWaitresses] = useState<Waitress[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<QuickSale[]>([]);
  const [returns, setReturns] = useState<QuickReturn[]>([]);
  const [closings, setClosings] = useState<WaitressClosing[]>([]);
  const [advances, setAdvances] = useState<SalaryAdvance[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [selectedWaitressId, setSelectedWaitressId] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [productSearch, setProductSearch] = useState('');
  const [selectedSaleId, setSelectedSaleId] = useState('');
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({});
  const [closingDate, setClosingDate] = useState(localDateKey());
  const [cashReceived, setCashReceived] = useState<Record<string, string>>({});
  const [newWaitressName, setNewWaitressName] = useState('');
  const [advanceWaitressId, setAdvanceWaitressId] = useState('');
  const [advanceAmount, setAdvanceAmount] = useState('');
  const [advanceNote, setAdvanceNote] = useState('');
  const [deductionAdvanceId, setDeductionAdvanceId] = useState('');
  const [deductionAmount, setDeductionAmount] = useState('');
  const [payrollPeriod, setPayrollPeriod] = useState(localDateKey().slice(0, 7));
  const canValidate = user.type === 'Propriétaire' || user.type === 'Gestionnaire';

  const refresh = async () => {
    const [waitressData, productData, salesData, returnData, closingData, advanceData] = await Promise.all([
      getWaitresses(), getProducts(), getQuickSales(), getQuickReturns(), getWaitressClosings(), getSalaryAdvances()
    ]);
    setWaitresses(waitressData.sort((a, b) => a.name.localeCompare(b.name, 'fr')));
    setProducts(productData.sort((a, b) => a.nom.localeCompare(b.nom, 'fr')));
    setSales(salesData.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setReturns(returnData.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setClosings(closingData.sort((a, b) => b.closedAt.localeCompare(a.closedAt)));
    setAdvances(advanceData.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setSelectedWaitressId(current => current || waitressData.find(item => item.active)?.id || '');
    setAdvanceWaitressId(current => current || waitressData.find(item => item.active)?.id || '');
  };

  useEffect(() => {
    refresh().catch(error => setNotice(error instanceof Error ? error.message : 'Impossible de charger les carnets.'))
      .finally(() => setLoading(false));
    const handleDataRestored = () => { void refresh(); };
    window.addEventListener('dataRestored', handleDataRestored);
    return () => window.removeEventListener('dataRestored', handleDataRestored);
  }, []);

  const activeWaitresses = waitresses.filter(item => item.active);
  const closingWaitresses = waitresses.filter(item => item.active || sales.some(sale => sale.waitressId === item.id && sale.date === closingDate) || returns.some(itemReturn => itemReturn.waitressId === item.id && itemReturn.date === closingDate));
  const selectedWaitress = activeWaitresses.find(item => item.id === selectedWaitressId) || null;
  const today = localDateKey();
  const todaysSales = useMemo(() => sales.filter(sale => sale.date === today), [sales, today]);
  const todaysReturns = useMemo(() => returns.filter(item => item.date === today), [returns, today]);
  const todaysIssued = todaysSales.reduce((sum, sale) => sum + sale.items.reduce((lineSum, line) => lineSum + line.quantity, 0), 0);
  const todaysReturned = todaysReturns.reduce((sum, item) => sum + item.items.reduce((lineSum, line) => lineSum + line.quantity, 0), 0);
  const todaysNet = todaysSales.reduce((sum, sale) => sum + sale.total, 0) - todaysReturns.reduce((sum, item) => sum + item.total, 0);

  const filteredProducts = products.filter(product =>
    product.nom.toLocaleLowerCase('fr').includes(productSearch.toLocaleLowerCase('fr')) ||
    product.categorie.toLocaleLowerCase('fr').includes(productSearch.toLocaleLowerCase('fr'))
  );
  const cartItems = products.filter(product => (quantities[product.id] || 0) > 0).map(product => ({
    productId: product.id,
    productName: product.nom,
    quantity: quantities[product.id],
    unitPrice: Number(product.prixVente) || 0,
    total: quantities[product.id] * (Number(product.prixVente) || 0)
  }));
  const cartTotal = cartItems.reduce((sum, line) => sum + line.total, 0);

  const remainingOnSale = (sale: QuickSale, productId: string) => {
    const issued = sale.items.filter(line => line.productId === productId).reduce((sum, line) => sum + line.quantity, 0);
    const returned = returns.filter(item => item.saleId === sale.id).flatMap(item => item.items)
      .filter(line => line.productId === productId).reduce((sum, line) => sum + line.quantity, 0);
    return Math.max(0, issued - returned);
  };
  const returnCandidates = todaysSales.filter(sale =>
    !closings.some(item => item.id === closingKey(today, sale.waitressId)) &&
    sale.items.some(line => remainingOnSale(sale, line.productId) > 0)
  );
  const selectedSale = returnCandidates.find(sale => sale.id === selectedSaleId) || null;

  const summarizeWaitress = (waitress: Waitress, date: string) => {
    const waitressSales = sales.filter(sale => sale.waitressId === waitress.id && sale.date === date);
    const waitressReturns = returns.filter(item => item.waitressId === waitress.id && item.date === date);
    const lines = new Map<string, WaitressClosingLine>();
    waitressSales.forEach(sale => sale.items.forEach(item => {
      const key = `${item.productId}__${item.unitPrice}`;
      const line = lines.get(key) || {
        productId: item.productId, productName: item.productName,
        issuedQuantity: 0, returnedQuantity: 0, soldQuantity: 0,
        unitPrice: item.unitPrice, total: 0
      };
      line.issuedQuantity += item.quantity;
      lines.set(key, line);
    }));
    waitressReturns.forEach(returnItem => returnItem.items.forEach(item => {
      const key = `${item.productId}__${item.unitPrice}`;
      const line = lines.get(key) || {
        productId: item.productId, productName: item.productName,
        issuedQuantity: 0, returnedQuantity: 0, soldQuantity: 0,
        unitPrice: item.unitPrice, total: 0
      };
      line.returnedQuantity += item.quantity;
      lines.set(key, line);
    }));
    const closingLines = Array.from(lines.values()).map(line => {
      const soldQuantity = Math.max(0, line.issuedQuantity - line.returnedQuantity);
      return { ...line, soldQuantity, total: soldQuantity * line.unitPrice };
    }).filter(line => line.issuedQuantity > 0 || line.returnedQuantity > 0);
    return {
      lines: closingLines,
      issuedQuantity: closingLines.reduce((sum, line) => sum + line.issuedQuantity, 0),
      returnedQuantity: closingLines.reduce((sum, line) => sum + line.returnedQuantity, 0),
      soldQuantity: closingLines.reduce((sum, line) => sum + line.soldQuantity, 0),
      expectedAmount: closingLines.reduce((sum, line) => sum + line.total, 0)
    };
  };

  const updateCartQuantity = (product: Product, delta: number) => {
    setQuantities(current => {
      const next = Math.max(0, Math.min(Number(product.stockActuel) || 0, (current[product.id] || 0) + delta));
      return { ...current, [product.id]: next };
    });
  };

  const submitQuickSale = async () => {
    if (!selectedWaitress || cartItems.length === 0) return;
    if (closings.some(item => item.id === closingKey(today, selectedWaitress.id))) {
      setNotice('La journée de cette serveuse est déjà clôturée. Rouvrez la clôture avant toute nouvelle sortie.');
      return;
    }
    setBusy(true);
    try {
      const createdAt = new Date().toISOString();
      const sale: QuickSale = {
        id: crypto.randomUUID(), waitressId: selectedWaitress.id, waitressName: selectedWaitress.name,
        date: today, createdAt, cashier: user.username, items: cartItems, total: cartTotal
      };
      await recordQuickSale(sale);
      setQuantities({});
      setNotice(`Sortie enregistrée pour ${selectedWaitress.name} · ${money(sale.total)}. Le stock du bar a été mis à jour.`);
      window.dispatchEvent(new CustomEvent('stockUpdated'));
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Impossible d’enregistrer la sortie.');
    } finally {
      setBusy(false);
    }
  };

  const submitReturn = async () => {
    if (!selectedSale) return;
    const items = selectedSale.items.map(line => ({
      ...line,
      quantity: Number(returnQuantities[line.productId]) || 0,
      total: (Number(returnQuantities[line.productId]) || 0) * line.unitPrice
    })).filter(line => line.quantity > 0);
    if (items.length === 0) { setNotice('Indiquez au moins une quantité à retourner.'); return; }
    setBusy(true);
    try {
      const returned: QuickReturn = {
        id: crypto.randomUUID(), saleId: selectedSale.id,
        waitressId: selectedSale.waitressId, waitressName: selectedSale.waitressName,
        date: today, createdAt: new Date().toISOString(), cashier: user.username,
        items, total: items.reduce((sum, line) => sum + line.total, 0)
      };
      await recordQuickReturn(returned);
      setSelectedSaleId(''); setReturnQuantities({});
      setNotice(`Retour enregistré pour ${selectedSale.waitressName} · ${money(returned.total)} recrédités au stock.`);
      window.dispatchEvent(new CustomEvent('stockUpdated'));
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Impossible d’enregistrer ce retour.');
    } finally {
      setBusy(false);
    }
  };

  const closeWaitressDay = async (waitress: Waitress) => {
    const summary = summarizeWaitress(waitress, closingDate);
    if (summary.issuedQuantity === 0) { setNotice(`${waitress.name} n’a aucune sortie à clôturer pour cette date.`); return; }
    const id = closingKey(closingDate, waitress.id);
    if (closings.some(item => item.id === id)) { setNotice('Cette journée est déjà clôturée.'); return; }
    const receivedInput = cashReceived[waitress.id];
    if (receivedInput === undefined || receivedInput.trim() === '') { setNotice('Saisissez le montant réellement remis au bar avant de clôturer.'); return; }
    const received = Number(receivedInput);
    if (!Number.isFinite(received) || received < 0) { setNotice('Le montant remis doit être un nombre positif ou nul.'); return; }
    const shortageAmount = Math.max(0, summary.expectedAmount - received);
    const closing: WaitressClosing = {
      id, waitressId: waitress.id, waitressName: waitress.name, date: closingDate,
      closedAt: new Date().toISOString(), closedBy: user.username,
      lines: summary.lines, issuedQuantity: summary.issuedQuantity,
      returnedQuantity: summary.returnedQuantity, soldQuantity: summary.soldQuantity,
      expectedAmount: summary.expectedAmount, cashReceived: received,
      shortageAmount, shortageValidated: false
    };
    setBusy(true);
    try {
      await saveWaitressClosing(closing);
      if (shortageAmount > 0) {
        const shortage: SalaryAdvance = {
          id: crypto.randomUUID(), waitressId: waitress.id, waitressName: waitress.name,
          kind: 'shortage', amount: shortageAmount, createdAt: new Date().toISOString(),
          createdBy: user.username, status: 'pending', closingId: id,
          note: `Manquant à la clôture du ${closingDate}`, deductions: []
        };
        await saveSalaryAdvance(shortage);
      }
      setCashReceived(current => ({ ...current, [waitress.id]: '' }));
      setNotice(shortageAmount > 0
        ? `Clôture enregistrée. Le manquant de ${money(shortageAmount)} attend la validation d’un responsable comme avance sur salaire.`
        : `Clôture de ${waitress.name} enregistrée. Montant attendu remis au bar : ${money(summary.expectedAmount)}.`);
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Impossible d’enregistrer la clôture.');
    } finally {
      setBusy(false);
    }
  };

  const addWaitress = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = newWaitressName.trim();
    if (!name) return;
    if (waitresses.some(item => item.name.toLocaleLowerCase('fr') === name.toLocaleLowerCase('fr'))) {
      setNotice('Une serveuse porte déjà ce nom.'); return;
    }
    setBusy(true);
    try {
      const waitress: Waitress = { id: crypto.randomUUID(), name, active: true, createdAt: new Date().toISOString() };
      await saveWaitress(waitress);
      setNewWaitressName(''); setSelectedWaitressId(waitress.id); setAdvanceWaitressId(waitress.id);
      setNotice(`${name} a été ajoutée aux serveuses actives.`);
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Impossible d’ajouter cette serveuse.');
    } finally { setBusy(false); }
  };

  const toggleWaitress = async (waitress: Waitress) => {
    setBusy(true);
    try {
      await saveWaitress({ ...waitress, active: !waitress.active });
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Impossible de modifier cette serveuse.');
    } finally { setBusy(false); }
  };

  const requestAdvance = async (event: React.FormEvent) => {
    event.preventDefault();
    const waitress = waitresses.find(item => item.id === advanceWaitressId);
    const amount = Number(advanceAmount);
    if (!waitress || !Number.isFinite(amount) || amount <= 0) { setNotice('Choisissez une serveuse et saisissez un montant valide.'); return; }
    setBusy(true);
    try {
      const advance: SalaryAdvance = {
        id: crypto.randomUUID(), waitressId: waitress.id, waitressName: waitress.name,
        kind: 'salary_advance', amount, createdAt: new Date().toISOString(),
        createdBy: user.username, status: 'pending', note: advanceNote.trim(), deductions: []
      };
      await saveSalaryAdvance(advance);
      setAdvanceAmount(''); setAdvanceNote('');
      setNotice(`Demande d’avance de ${money(amount)} enregistrée en attente de validation.`);
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Impossible d’enregistrer cette avance.');
    } finally { setBusy(false); }
  };

  const reviewAdvance = async (advance: SalaryAdvance, status: 'approved' | 'rejected') => {
    if (!canValidate) return;
    setBusy(true);
    try {
      const updated: SalaryAdvance = {
        ...advance, status,
        approvedBy: user.username,
        approvedAt: new Date().toISOString()
      };
      await saveSalaryAdvance(updated);
      if (advance.kind === 'shortage' && advance.closingId && status === 'approved') {
        const closing = closings.find(item => item.id === advance.closingId);
        if (closing) await saveWaitressClosing({ ...closing, shortageValidated: true });
      }
      setNotice(status === 'approved' ? 'Avance validée; elle figure désormais au solde à déduire de la paie.' : 'Demande refusée; aucune retenue salariale ne sera comptabilisée.');
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Impossible de valider cette avance.');
    } finally { setBusy(false); }
  };

  const recordDeduction = async (advance: SalaryAdvance) => {
    if (!canValidate) return;
    const amount = Number(deductionAmount);
    const remaining = Math.max(0, advance.amount - advance.deductions.reduce((sum, item) => sum + item.amount, 0));
    if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) { setNotice(`Saisissez une retenue comprise entre 0 et ${money(remaining)}.`); return; }
    setBusy(true);
    try {
      const updated: SalaryAdvance = {
        ...advance,
        deductions: [...advance.deductions, {
          id: crypto.randomUUID(), date: new Date().toISOString(), payrollPeriod,
          amount, recordedBy: user.username
        }]
      };
      await saveSalaryAdvance(updated);
      setDeductionAdvanceId(''); setDeductionAmount('');
      setNotice(`Retenue de ${money(amount)} enregistrée pour la paie ${payrollPeriod}.`);
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Impossible d’enregistrer la retenue.');
    } finally { setBusy(false); }
  };

  const reopenClosing = async (closing: WaitressClosing) => {
    if (!canValidate || !window.confirm(`Rouvrir la clôture de ${closing.waitressName} du ${closing.date} ?`)) return;
    setBusy(true);
    try {
      await deleteWaitressClosing(closing.id);
      setNotice('Clôture rouverte. Vous pouvez maintenant enregistrer un retour ou une sortie manquante.');
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Impossible de rouvrir cette clôture.');
    } finally { setBusy(false); }
  };

  const outstandingBalance = (advance: SalaryAdvance) => Math.max(0, advance.amount - advance.deductions.reduce((sum, item) => sum + item.amount, 0));

  if (loading) return <div className="min-h-[60vh] p-10 text-center text-espresso-600">Chargement des carnets…</div>;

  return <main className="min-h-screen bg-[#f7f5f0] px-3 pb-10 pt-5 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-[1500px]">
      <header className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-800"><BookOpen className="h-3.5 w-3.5"/> CARNETS DES SERVEUSES</div>
          <h1 className="text-3xl font-bold tracking-tight text-espresso-950 sm:text-4xl">Sorties, retours et point de caisse</h1>
          <p className="mt-2 max-w-3xl text-sm text-espresso-600">Les sorties diminuent le stock du bar dès la remise. Les retours revendables le réaugmentent; les ventes nettes sont calculées à la clôture.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <QuickVersementAction user={user} variant="espresso" />
          <div className="rounded-xl border border-espresso-900/10 bg-white px-4 py-2"><span className="block text-[10px] font-semibold uppercase tracking-wide text-espresso-500">Net du jour</span><strong className="text-sm text-espresso-900">{money(todaysNet)}</strong></div>
          <button className={secondaryClass} onClick={() => { setLoading(true); refresh().finally(() => setLoading(false)); }} disabled={busy}><RefreshCw className="h-4 w-4"/>Actualiser</button>
        </div>
      </header>

      {notice && <div className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"><span>{notice}</span><button aria-label="Fermer" onClick={() => setNotice('')}><X className="h-4 w-4"/></button></div>}

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Sorties aujourd’hui', value: todaysIssued, icon: ArrowUpFromLine },
          { label: 'Retours aujourd’hui', value: todaysReturned, icon: RotateCcw },
          { label: 'Ventes nettes estimées', value: money(todaysNet), icon: Wallet },
          { label: 'Serveuses actives', value: activeWaitresses.length, icon: UserRound }
        ].map(item => <div key={item.label} className="rounded-2xl border border-espresso-900/8 bg-white p-4 shadow-sm"><div className="flex items-center justify-between text-xs font-medium text-espresso-500"><span>{item.label}</span><item.icon className="h-4 w-4 text-clay-600"/></div><p className="mt-2 text-xl font-bold text-espresso-900">{item.value}</p></div>)}
      </div>

      <div className="mb-5 flex gap-2 overflow-x-auto rounded-2xl border border-espresso-900/8 bg-white p-2 shadow-sm">
        {TABS.map(item => <button key={item.id} onClick={() => setTab(item.id)} className={`whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold transition ${tab === item.id ? 'bg-espresso-900 text-white' : 'text-espresso-600 hover:bg-cream-100'}`}>{item.label}</button>)}
      </div>

      {tab === 'sorties' && <section className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,.65fr)]">
        <div className="rounded-2xl border border-espresso-900/8 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="text-lg font-bold text-espresso-900">Nouvelle sortie</h2><p className="text-xs text-espresso-500">Une validation par commande; le stock est contrôlé et débité immédiatement.</p></div><div className="w-full sm:w-64"><label className="mb-1 block text-xs font-semibold text-espresso-700">Serveuse</label><select value={selectedWaitressId} onChange={event => setSelectedWaitressId(event.target.value)} className="w-full rounded-xl border border-espresso-900/15 bg-white px-3 py-2.5 text-sm"><option value="">Choisir une serveuse</option>{activeWaitresses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div></div>
          {activeWaitresses.length === 0 ? <EmptyState text="Ajoutez d’abord les serveuses dans l’onglet Serveuses."/> : <>
            <div className="relative mb-4"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-400"/><input value={productSearch} onChange={event => setProductSearch(event.target.value)} placeholder="Rechercher une boisson ou un produit…" className="w-full rounded-xl border border-espresso-900/10 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-clay-500"/></div>
            {closings.some(item => item.id === closingKey(today, selectedWaitressId)) && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">La journée de cette serveuse est clôturée. Un responsable peut la rouvrir depuis le point journalier.</div>}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 2xl:grid-cols-3">{filteredProducts.map(product => {
              const quantity = quantities[product.id] || 0; const stock = Number(product.stockActuel) || 0;
              return <div key={product.id} className="flex items-center justify-between gap-2 rounded-xl border border-espresso-900/8 bg-[#fffdfa] p-3">
                <div className="min-w-0"><p className="truncate text-sm font-semibold text-espresso-900">{product.nom}</p><p className="text-[11px] text-espresso-500">{product.categorie} · {money(product.prixVente)} · stock {stock}</p></div>
                <div className="flex shrink-0 items-center gap-2"><button onClick={() => updateCartQuantity(product, -1)} disabled={quantity === 0} className="h-9 w-9 rounded-lg border border-espresso-900/10 text-lg font-bold text-espresso-800 disabled:opacity-30" aria-label={`Retirer ${product.nom}`}>−</button><span className="w-5 text-center text-sm font-bold">{quantity}</span><button onClick={() => updateCartQuantity(product, 1)} disabled={quantity >= stock || stock <= 0} className="h-9 w-9 rounded-lg bg-cream-200 text-lg font-bold text-espresso-900 disabled:opacity-30" aria-label={`Ajouter ${product.nom}`}>+</button></div>
              </div>;
            })}</div>
          </>}
        </div>
        <div className="flex flex-col gap-5">
          <div className="rounded-2xl border border-espresso-900/8 bg-white p-4 shadow-sm sm:p-5"><div className="mb-3 flex items-center justify-between"><h2 className="font-bold text-espresso-900">Commande à remettre</h2><span className="rounded-full bg-cream-100 px-2.5 py-1 text-xs font-semibold">{cartItems.reduce((sum, item) => sum + item.quantity, 0)} unités</span></div>
            {cartItems.length === 0 ? <p className="rounded-xl bg-cream-50 p-4 text-sm text-espresso-500">Touchez + sur les produits à remettre.</p> : <div className="mb-3 max-h-56 space-y-2 overflow-y-auto">{cartItems.map(line => <div key={line.productId} className="flex justify-between gap-3 text-sm"><span>{line.quantity} × {line.productName}</span><strong>{money(line.total)}</strong></div>)}</div>}
            <div className="mb-4 flex justify-between border-t border-espresso-900/10 pt-3 text-sm"><span className="font-semibold">Montant provisoire</span><strong className="text-lg">{money(cartTotal)}</strong></div>
            <button onClick={submitQuickSale} disabled={busy || !selectedWaitress || cartItems.length === 0 || closings.some(item => item.id === closingKey(today, selectedWaitressId))} className={`${buttonClass} w-full`}><ArrowDownToLine className="h-4 w-4"/>{busy ? 'Enregistrement…' : 'Valider la sortie'}</button>
          </div>
          <div className="rounded-2xl border border-espresso-900/8 bg-white p-4 shadow-sm"><h2 className="mb-3 font-bold text-espresso-900">Dernières sorties</h2>{sales.slice(0, 5).length === 0 ? <p className="text-sm text-espresso-500">Aucune sortie enregistrée.</p> : <div className="space-y-3">{sales.slice(0, 5).map(sale => <div key={sale.id} className="flex items-start justify-between gap-2 border-b border-espresso-900/5 pb-2 last:border-0"><div><p className="text-sm font-semibold">{sale.waitressName}</p><p className="text-[11px] text-espresso-500">{sale.items.map(line => `${line.quantity} × ${line.productName}`).join(' · ')}</p><p className="text-[10px] text-espresso-400">{new Date(sale.createdAt).toLocaleString('fr-FR')}</p></div><strong className="whitespace-nowrap text-sm">{money(sale.total)}</strong></div>)}</div>}</div>
        </div>
      </section>}

      {tab === 'retours' && <section className="grid gap-5 lg:grid-cols-[minmax(280px,.85fr)_minmax(0,1.15fr)]">
        <div className="rounded-2xl border border-espresso-900/8 bg-white p-4 shadow-sm sm:p-5"><h2 className="mb-1 text-lg font-bold text-espresso-900">Commandes du jour</h2><p className="mb-4 text-xs text-espresso-500">Choisissez le bon de sortie pour vérifier les quantités réellement remises.</p>
          {returnCandidates.length === 0 ? <EmptyState text="Aucune boisson à retourner sur les sorties du jour."/> : <div className="space-y-2">{returnCandidates.map(sale => <button key={sale.id} onClick={() => { setSelectedSaleId(sale.id); setReturnQuantities({}); }} className={`w-full rounded-xl border p-3 text-left transition ${selectedSaleId === sale.id ? 'border-clay-500 bg-orange-50' : 'border-espresso-900/8 hover:bg-cream-50'}`}><div className="flex justify-between gap-2"><span className="font-semibold">{sale.waitressName}</span><span className="text-xs text-espresso-500">{new Date(sale.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span></div><p className="mt-1 text-xs text-espresso-600">{sale.items.map(line => `${line.quantity} × ${line.productName}`).join(' · ')}</p><p className="mt-1 text-xs font-bold text-espresso-800">{money(sale.total)}</p></button>)}</div>}
        </div>
        <div className="rounded-2xl border border-espresso-900/8 bg-white p-4 shadow-sm sm:p-5"><h2 className="mb-1 text-lg font-bold text-espresso-900">Enregistrer un retour</h2><p className="mb-4 text-xs text-espresso-500">Le retour augmente immédiatement le stock du bar et diminue les ventes nettes de la serveuse.</p>
          {!selectedSale ? <EmptyState text="Sélectionnez un bon de sortie à gauche."/> : <><div className="mb-3 rounded-xl bg-cream-50 p-3 text-sm"><strong>{selectedSale.waitressName}</strong><span className="ml-2 text-xs text-espresso-500">Bon {selectedSale.id.slice(0, 8)} · {new Date(selectedSale.createdAt).toLocaleTimeString('fr-FR')}</span></div><div className="space-y-2">{selectedSale.items.map(line => { const remaining = remainingOnSale(selectedSale, line.productId); return <div key={line.productId} className="flex items-center justify-between gap-3 rounded-xl border border-espresso-900/8 p-3"><div><p className="text-sm font-semibold">{line.productName}</p><p className="text-xs text-espresso-500">Remis {line.quantity} · encore retournable {remaining} · {money(line.unitPrice)} l’unité</p></div><input type="number" min="0" max={remaining} step="1" value={returnQuantities[line.productId] ?? ''} onChange={event => setReturnQuantities(current => ({ ...current, [line.productId]: Math.max(0, Math.min(remaining, Number(event.target.value) || 0)) }))} className="w-24 rounded-lg border border-espresso-900/15 px-2 py-2 text-center" aria-label={`Quantité retournée de ${line.productName}`}/></div>; })}</div><button onClick={submitReturn} disabled={busy || Object.values(returnQuantities).every(value => !value)} className={`${buttonClass} mt-4 w-full sm:w-auto`}><RotateCcw className="h-4 w-4"/>{busy ? 'Enregistrement…' : 'Valider le retour'}</button></>}
        </div>
      </section>}

      {tab === 'cloture' && <section className="space-y-5">
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-espresso-900/8 bg-white p-4 shadow-sm sm:flex-row sm:items-end sm:p-5"><div><h2 className="text-lg font-bold text-espresso-900">Point journalier</h2><p className="text-xs text-espresso-500">Les ventes nettes sont calculées par serveuse; le surplus de caisse n’est pas imputé à son salaire.</p></div><label className="text-xs font-semibold text-espresso-700">Date du point<input type="date" value={closingDate} onChange={event => setClosingDate(event.target.value)} className="mt-1 block rounded-xl border border-espresso-900/15 px-3 py-2 text-sm"/></label></div>
        {(() => { const totals = closingWaitresses.reduce((sum, waitress) => { const row = summarizeWaitress(waitress, closingDate); return { issued: sum.issued + row.issuedQuantity, returned: sum.returned + row.returnedQuantity, sold: sum.sold + row.soldQuantity, amount: sum.amount + row.expectedAmount }; }, { issued: 0, returned: 0, sold: 0, amount: 0 }); return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[{label:'Sorties',value:totals.issued},{label:'Retours',value:totals.returned},{label:'Ventes nettes',value:totals.sold},{label:'Montant dû au bar',value:money(totals.amount)}].map(item => <div key={item.label} className="rounded-xl border border-espresso-900/8 bg-white p-4"><p className="text-xs text-espresso-500">{item.label}</p><p className="mt-1 text-xl font-bold text-espresso-900">{item.value}</p></div>)}</div>; })()}
        {closingWaitresses.length === 0 ? <EmptyState text="Aucune serveuse à afficher pour cette date."/> : <div className="grid gap-4 xl:grid-cols-2">{closingWaitresses.map(waitress => {
          const summary = summarizeWaitress(waitress, closingDate);
          const closing = closings.find(item => item.id === closingKey(closingDate, waitress.id));
          return <article key={waitress.id} className="overflow-hidden rounded-2xl border border-espresso-900/8 bg-white shadow-sm"><div className="flex items-center justify-between border-b border-espresso-900/8 bg-cream-50 px-4 py-3"><div><h3 className="font-bold text-espresso-900">{waitress.name}</h3><p className="text-xs text-espresso-500">{summary.issuedQuantity} sorties · {summary.returnedQuantity} retours · {summary.soldQuantity} vendues</p></div>{closing ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800"><BadgeCheck className="h-3.5 w-3.5"/>Clôturée</span> : <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800"><Clock3 className="h-3.5 w-3.5"/>À clôturer</span>}</div>
            <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="bg-white text-espresso-500"><tr><th className="px-4 py-2">Produit</th><th className="px-2 py-2 text-right">Sorties</th><th className="px-2 py-2 text-right">Retours</th><th className="px-2 py-2 text-right">Vendues</th><th className="px-4 py-2 text-right">Montant</th></tr></thead><tbody>{summary.lines.map((line, index) => <tr key={`${line.productId}-${line.unitPrice}-${index}`} className="border-t border-espresso-900/5"><td className="px-4 py-2 font-medium">{line.productName}</td><td className="px-2 py-2 text-right">{line.issuedQuantity}</td><td className="px-2 py-2 text-right">{line.returnedQuantity}</td><td className="px-2 py-2 text-right font-bold">{line.soldQuantity}</td><td className="px-4 py-2 text-right">{money(line.total)}</td></tr>)}</tbody></table></div>
            {closing ? <div className="border-t border-espresso-900/8 p-4"><div className="grid grid-cols-2 gap-2 text-sm"><span>Montant attendu</span><strong className="text-right">{money(closing.expectedAmount)}</strong><span>Fonds remis au bar</span><strong className="text-right">{money(closing.cashReceived)}</strong><span>Manquant</span><strong className={`text-right ${closing.shortageAmount ? 'text-rose-700' : 'text-emerald-700'}`}>{money(closing.shortageAmount)}</strong></div><p className="mt-2 text-[11px] text-espresso-500">Clôturé par {closing.closedBy} · {new Date(closing.closedAt).toLocaleString('fr-FR')}{closing.shortageAmount > 0 ? (closing.shortageValidated ? ' · Manquant validé pour retenue sur salaire.' : ' · Manquant en attente de validation.') : ''}</p>{canValidate && <button onClick={() => reopenClosing(closing)} disabled={busy} className="mt-3 text-xs font-semibold text-clay-700 underline">Rouvrir cette clôture</button>}</div> : <div className="border-t border-espresso-900/8 p-4"><label className="mb-2 block text-xs font-semibold text-espresso-700">Fonds remis au bar (FCFA)<input type="number" min="0" step="1" value={cashReceived[waitress.id] ?? ''} onChange={event => setCashReceived(current => ({ ...current, [waitress.id]: event.target.value }))} className="mt-1 w-full rounded-xl border border-espresso-900/15 px-3 py-2.5 text-sm" placeholder={`Attendu : ${summary.expectedAmount.toLocaleString('fr-FR')}`}/></label><p className="mb-3 text-xs text-espresso-500">Montant attendu : <strong>{money(summary.expectedAmount)}</strong>{Number(cashReceived[waitress.id]) > summary.expectedAmount ? ' · Le montant supérieur n’est pas enregistré comme dette ou retenue.' : ''}</p><button onClick={() => closeWaitressDay(waitress)} disabled={busy || summary.issuedQuantity === 0} className={`${buttonClass} w-full`}><Check className="h-4 w-4"/>Enregistrer le point de {waitress.name}</button></div>}
          </article>;
        })}</div>}
      </section>}

      {tab === 'serveuses' && <section className="grid gap-5 lg:grid-cols-[minmax(280px,.7fr)_minmax(0,1.3fr)]">
        <form onSubmit={addWaitress} className="rounded-2xl border border-espresso-900/8 bg-white p-5 shadow-sm"><h2 className="mb-1 text-lg font-bold text-espresso-900">Ajouter une serveuse</h2><p className="mb-4 text-xs text-espresso-500">Les serveuses inactives restent dans l’historique des carnets.</p><label className="mb-3 block text-xs font-semibold text-espresso-700">Nom ou identifiant<input value={newWaitressName} onChange={event => setNewWaitressName(event.target.value)} maxLength={60} placeholder="Ex. Aïcha" className="mt-1 w-full rounded-xl border border-espresso-900/15 px-3 py-2.5 text-sm"/></label><button className={buttonClass} disabled={busy || !newWaitressName.trim()}><Plus className="h-4 w-4"/>Ajouter</button></form>
        <div className="rounded-2xl border border-espresso-900/8 bg-white p-5 shadow-sm"><h2 className="mb-3 text-lg font-bold text-espresso-900">Équipe des serveuses</h2>{waitresses.length === 0 ? <EmptyState text="Aucune serveuse enregistrée."/> : <div className="space-y-2">{waitresses.map(waitress => <div key={waitress.id} className="flex items-center justify-between gap-3 rounded-xl border border-espresso-900/8 p-3"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-cream-100 text-espresso-700"><UserRound className="h-5 w-5"/></span><div><p className="font-semibold text-espresso-900">{waitress.name}</p><p className="text-xs text-espresso-500">{waitress.active ? 'Active' : 'Inactive'} · ajoutée le {new Date(waitress.createdAt).toLocaleDateString('fr-FR')}</p></div></div><button onClick={() => toggleWaitress(waitress)} disabled={busy} className={secondaryClass}>{waitress.active ? 'Désactiver' : 'Réactiver'}</button></div>)}</div>}</div>
      </section>}

      {tab === 'avances' && <section className="space-y-5">
        <div className="grid gap-5 lg:grid-cols-[minmax(280px,.75fr)_minmax(0,1.25fr)]">
          <form onSubmit={requestAdvance} className="rounded-2xl border border-espresso-900/8 bg-white p-5 shadow-sm"><h2 className="mb-1 text-lg font-bold text-espresso-900">Demande d’avance sur salaire</h2><p className="mb-4 text-xs text-espresso-500">La demande reste en attente jusqu’à validation par un responsable.</p><label className="mb-3 block text-xs font-semibold text-espresso-700">Serveuse<select value={advanceWaitressId} onChange={event => setAdvanceWaitressId(event.target.value)} className="mt-1 w-full rounded-xl border border-espresso-900/15 px-3 py-2.5 text-sm"><option value="">Choisir…</option>{waitresses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="mb-3 block text-xs font-semibold text-espresso-700">Montant (FCFA)<input type="number" min="1" step="1" value={advanceAmount} onChange={event => setAdvanceAmount(event.target.value)} className="mt-1 w-full rounded-xl border border-espresso-900/15 px-3 py-2.5 text-sm"/></label><label className="mb-4 block text-xs font-semibold text-espresso-700">Note facultative<textarea value={advanceNote} onChange={event => setAdvanceNote(event.target.value)} rows={2} maxLength={240} className="mt-1 w-full rounded-xl border border-espresso-900/15 px-3 py-2.5 text-sm"/></label><button className={buttonClass} disabled={busy || !advanceWaitressId || Number(advanceAmount) <= 0}><Wallet className="h-4 w-4"/>Enregistrer la demande</button></form>
          <div className="rounded-2xl border border-espresso-900/8 bg-white p-5 shadow-sm"><h2 className="mb-3 text-lg font-bold text-espresso-900">Avances à valider</h2>{advances.filter(item => item.status === 'pending').length === 0 ? <EmptyState text="Aucune demande ou aucun manquant en attente."/> : <div className="space-y-3">{advances.filter(item => item.status === 'pending').map(advance => <div key={advance.id} className="rounded-xl border border-amber-200 bg-amber-50 p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-bold text-espresso-900">{advance.waitressName} · {advance.kind === 'shortage' ? 'Manquant de clôture' : 'Avance demandée'}</p><p className="text-xs text-espresso-600">{new Date(advance.createdAt).toLocaleString('fr-FR')} · par {advance.createdBy}{advance.note ? ` · ${advance.note}` : ''}</p></div><strong>{money(advance.amount)}</strong></div>{advance.kind === 'shortage' && <p className="mt-2 text-xs text-amber-900">À valider avant inscription comme somme à déduire de la paie.</p>}{canValidate ? <div className="mt-3 flex gap-2"><button onClick={() => reviewAdvance(advance, 'approved')} disabled={busy} className={buttonClass}><Check className="h-4 w-4"/>Valider</button><button onClick={() => reviewAdvance(advance, 'rejected')} disabled={busy} className={secondaryClass}>Refuser</button></div> : <p className="mt-3 text-xs text-amber-900">Validation réservée au propriétaire ou au gestionnaire.</p>}</div>)}</div>}</div>
        </div>
        <div className="rounded-2xl border border-espresso-900/8 bg-white p-5 shadow-sm"><div className="mb-4"><h2 className="text-lg font-bold text-espresso-900">Soldes à déduire de la paie</h2><p className="text-xs text-espresso-500">Le solde diminue au fur et à mesure des retenues que vous enregistrez.</p></div>{advances.filter(item => item.status === 'approved').length === 0 ? <EmptyState text="Aucune avance validée à déduire."/> : <div className="space-y-3">{advances.filter(item => item.status === 'approved').map(advance => { const remaining = outstandingBalance(advance); return <div key={advance.id} className="rounded-xl border border-espresso-900/8 p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-bold text-espresso-900">{advance.waitressName} · {advance.kind === 'shortage' ? 'Manquant' : 'Avance sur salaire'}</p><p className="text-xs text-espresso-500">Validé par {advance.approvedBy} · {new Date(advance.approvedAt || advance.createdAt).toLocaleDateString('fr-FR')}</p></div><div className="text-right"><p className="text-xs text-espresso-500">Solde restant</p><strong className={remaining > 0 ? 'text-rose-700' : 'text-emerald-700'}>{money(remaining)}</strong></div></div><p className="mt-1 text-xs text-espresso-500">Montant initial : {money(advance.amount)} · déjà retenu : {money(advance.amount - remaining)}</p>{remaining > 0 && <div className="mt-3 flex flex-wrap items-end gap-2">{deductionAdvanceId === advance.id ? <><label className="text-xs font-semibold">Période de paie<input type="month" value={payrollPeriod} onChange={event => setPayrollPeriod(event.target.value)} className="mt-1 block rounded-lg border px-2 py-2"/></label><label className="text-xs font-semibold">Retenue (FCFA)<input type="number" min="1" max={remaining} value={deductionAmount} onChange={event => setDeductionAmount(event.target.value)} className="mt-1 block w-40 rounded-lg border px-2 py-2"/></label><button onClick={() => recordDeduction(advance)} disabled={busy} className={buttonClass}><Check className="h-4 w-4"/>Enregistrer</button><button onClick={() => { setDeductionAdvanceId(''); setDeductionAmount(''); }} className={secondaryClass}>Annuler</button></> : canValidate ? <button onClick={() => setDeductionAdvanceId(advance.id)} className={secondaryClass}>Enregistrer une retenue sur paie</button> : <p className="text-xs text-espresso-500">Retenue réservée au propriétaire ou au gestionnaire.</p>}</div>}{advance.deductions.length > 0 && <details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-espresso-700">Voir les retenues ({advance.deductions.length})</summary><div className="mt-2 space-y-1">{advance.deductions.map(item => <p key={item.id} className="text-xs text-espresso-600">{item.payrollPeriod} · {money(item.amount)} · {item.recordedBy}</p>)}</div></details>}</div>; })}</div>}</div>
      </section>}

      <p className="mt-5 flex items-start gap-2 text-[11px] leading-relaxed text-espresso-500"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0"/>Chaque bon de sortie et de retour est conservé dans le navigateur puis synchronisé avec les données de l’établissement. Les prix appliqués sont enregistrés sur chaque bon pour préserver l’historique.</p>
    </div>
  </main>;
};

const EmptyState: React.FC<{ text: string }> = ({ text }) => <div className="rounded-xl border border-dashed border-espresso-900/15 bg-cream-50 p-6 text-center text-sm text-espresso-500">{text}</div>;

export default WaitressSalesModule;
