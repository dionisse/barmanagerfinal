import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BriefcaseBusiness, CircleDollarSign, FileCheck2, Plus, UserRound, X } from 'lucide-react';
import { Employee, EmployeePayrollEntry, SalaryAdvance, User, Waitress } from '../types';
import { getEmployeePayrollEntries, getEmployees, getSalaryAdvances, getWaitresses, saveEmployee, saveEmployeePayrollEntry } from '../utils/dataService';

interface EmployeePayrollModuleProps {
  user: User;
  onBack: () => void;
}

type MovementKind = EmployeePayrollEntry['kind'];
const todayKey = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
};
const monthKey = (date = todayKey()) => date.slice(0, 7);
const money = (amount: number) => `${Math.round(amount || 0).toLocaleString('fr-FR')} FCFA`;
const kindLabels: Record<MovementKind, string> = {
  advance: 'Avance sur salaire',
  debt: 'Dette',
  shortage: 'Manquant validé',
  sanction: 'Sanction retenue',
  bonus: 'Prime / complément'
};
const deductionKinds: MovementKind[] = ['advance', 'debt', 'shortage', 'sanction'];
const blankEmployee = (): Employee => ({
  id: '', firstName: '', lastName: '', position: '', idNumber: '', contractStart: todayKey(),
  contractEnd: '', monthlySalary: 0, active: true, waitressId: '', createdAt: new Date().toISOString()
});

const EmployeePayrollModule: React.FC<EmployeePayrollModuleProps> = ({ user, onBack }) => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [entries, setEntries] = useState<EmployeePayrollEntry[]>([]);
  const [waitresses, setWaitresses] = useState<Waitress[]>([]);
  const [legacyAdvances, setLegacyAdvances] = useState<SalaryAdvance[]>([]);
  const [period, setPeriod] = useState(monthKey());
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [movementEmployee, setMovementEmployee] = useState<Employee | null>(null);
  const [employeeForm, setEmployeeForm] = useState<Employee | null>(null);
  const [movementForm, setMovementForm] = useState({ kind: 'advance' as MovementKind, date: todayKey(), payrollPeriod: monthKey(), amount: '', description: '', validated: false });
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const canManage = user.type === 'Propriétaire' || user.type === 'Gestionnaire';

  const refresh = async () => {
    const [employeeData, entryData, waitressData, advanceData] = await Promise.all([
      getEmployees(), getEmployeePayrollEntries(), getWaitresses(), getSalaryAdvances()
    ]);
    setEmployees(employeeData.sort((a, b) => `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, 'fr')));
    setEntries(entryData.sort((a, b) => b.date.localeCompare(a.date)));
    setWaitresses(waitressData);
    setLegacyAdvances(advanceData);
  };

  useEffect(() => {
    if (!canManage) return;
    void refresh().catch(error => setNotice(error instanceof Error ? error.message : 'Impossible de charger le personnel.'));
    const onRestore = () => { void refresh(); };
    window.addEventListener('dataRestored', onRestore);
    return () => window.removeEventListener('dataRestored', onRestore);
  }, [canManage]);

  const activeEmployees = employees.filter(employee => employee.active);
  const payrollRows = useMemo(() => activeEmployees.map(employee => {
    const currentEntries = entries.filter(entry => entry.employeeId === employee.id && entry.payrollPeriod === period && entry.validated);
    const bonus = currentEntries.filter(entry => entry.kind === 'bonus').reduce((sum, entry) => sum + entry.amount, 0);
    const directDeductions = currentEntries.filter(entry => deductionKinds.includes(entry.kind)).reduce((sum, entry) => sum + entry.amount, 0);
    const linkedLegacyDeductions = employee.waitressId
      ? legacyAdvances.filter(advance => advance.waitressId === employee.waitressId && advance.status === 'approved')
        .flatMap(advance => advance.deductions || [])
        .filter(deduction => deduction.payrollPeriod === period)
        .reduce((sum, deduction) => sum + deduction.amount, 0)
      : 0;
    const gross = Math.max(0, Number(employee.monthlySalary) || 0) + bonus;
    const deductions = directDeductions + linkedLegacyDeductions;
    return { employee, currentEntries, gross, bonus, deductions, net: Math.max(0, gross - deductions), overDeduction: Math.max(0, deductions - gross) };
  }), [activeEmployees, entries, legacyAdvances, period]);
  const payrollTotals = payrollRows.reduce((totals, row) => ({
    gross: totals.gross + row.gross,
    deductions: totals.deductions + row.deductions,
    net: totals.net + row.net,
    overDeduction: totals.overDeduction + row.overDeduction
  }), { gross: 0, deductions: 0, net: 0, overDeduction: 0 });

  const startNewEmployee = () => {
    setEditingEmployee(null);
    setEmployeeForm(blankEmployee());
  };

  const saveEmployeeForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canManage || !employeeForm) return;
    const firstName = employeeForm.firstName.trim();
    const lastName = employeeForm.lastName.trim();
    const salary = Number(employeeForm.monthlySalary);
    if (!firstName || !lastName || !employeeForm.position.trim() || !employeeForm.contractStart || !Number.isFinite(salary) || salary < 0) {
      setNotice('Renseignez au minimum le nom, les prénoms, le poste, la date de début et un salaire valide.');
      return;
    }
    if (employeeForm.contractEnd && employeeForm.contractEnd < employeeForm.contractStart) {
      setNotice('La fin du contrat ne peut pas précéder son début.');
      return;
    }
    setBusy(true);
    try {
      const saved: Employee = {
        ...employeeForm,
        id: employeeForm.id || `emp-${Date.now()}`,
        firstName, lastName, position: employeeForm.position.trim(), idNumber: employeeForm.idNumber?.trim() || '',
        monthlySalary: salary, contractEnd: employeeForm.contractEnd || undefined,
        waitressId: employeeForm.waitressId || undefined,
        createdAt: employeeForm.createdAt || new Date().toISOString()
      };
      await saveEmployee(saved);
      await refresh();
      setEmployeeForm(null);
      setNotice('Fiche du personnel enregistrée.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Impossible d’enregistrer cette fiche.');
    } finally {
      setBusy(false);
    }
  };

  const openMovementForm = (employee: Employee) => {
    setMovementEmployee(employee);
    setMovementForm({ kind: 'advance', date: todayKey(), payrollPeriod: period, amount: '', description: '', validated: false });
  };

  const saveMovement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canManage || !movementEmployee) return;
    const amount = Number(movementForm.amount);
    if (!Number.isFinite(amount) || amount <= 0 || !movementForm.date || !movementForm.payrollPeriod || !movementForm.description.trim()) {
      setNotice('Renseignez une date, une période, un motif et un montant supérieur à zéro.');
      return;
    }
    if (!movementForm.validated) {
      setNotice('Confirmez que le montant est vérifié avant de l’imputer à la paie.');
      return;
    }
    setBusy(true);
    try {
      const entry: EmployeePayrollEntry = {
        id: `pay-${Date.now()}`,
        employeeId: movementEmployee.id,
        employeeName: `${movementEmployee.firstName} ${movementEmployee.lastName}`,
        kind: movementForm.kind,
        date: movementForm.date,
        payrollPeriod: movementForm.payrollPeriod,
        amount,
        description: movementForm.description.trim(),
        createdBy: user.username,
        validated: true
      };
      await saveEmployeePayrollEntry(entry);
      await refresh();
      setMovementEmployee(null);
      setNotice(`${kindLabels[entry.kind]} enregistré(e) pour ${entry.payrollPeriod}.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Impossible d’enregistrer ce mouvement.');
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (employee: Employee) => {
    if (!canManage) return;
    try {
      await saveEmployee({ ...employee, active: !employee.active });
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Impossible de mettre à jour le statut.');
    }
  };

  if (!canManage) return <main className="min-h-screen bg-gray-50 px-4 py-10"><div className="mx-auto max-w-lg rounded-xl border border-amber-200 bg-white p-6 text-center"><h1 className="text-xl font-bold text-gray-900">Accès réservé</h1><p className="mt-2 text-sm text-gray-600">Les dossiers du personnel et les informations de paie sont réservés au propriétaire et au gestionnaire.</p><button onClick={onBack} className="mt-5 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white">Retour aux dépenses</button></div></main>;

  return <main className="min-h-screen bg-gray-50 px-4 py-6 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-7xl">
      <header className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <button onClick={onBack} aria-label="Retour aux dépenses" className="mt-1 rounded-lg border border-gray-200 bg-white p-2 text-gray-700 hover:bg-gray-100"><ArrowLeft className="h-5 w-5" /></button>
          <div><p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">Dépenses · Personnel</p><h1 className="mt-1 text-3xl font-bold text-gray-900">Personnel et paie</h1><p className="mt-1 text-sm text-gray-600">Fiches simples, retenues vérifiées et net à verser pour chaque employé.</p></div>
        </div>
        {canManage && <button onClick={startNewEmployee} className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800"><Plus className="h-5 w-5"/>Ajouter un employé</button>}
      </header>

      {notice && <div role="status" className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Fermer le message"><X className="h-4 w-4"/></button></div>}

      <section className="mb-5 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div><label htmlFor="payroll-period" className="mb-1 block text-sm font-semibold text-gray-800">Période de paie</label><input id="payroll-period" type="month" value={period} onChange={event => setPeriod(event.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm"/></div>
          <p className="max-w-2xl text-xs leading-relaxed text-gray-500">Les avances, dettes, manquants et sanctions réduisent le net uniquement lorsqu’ils sont validés et affectés à cette période. Les avances des Carnets sont reprises selon leurs retenues enregistrées dans l’onglet Avances.</p>
        </div>
      </section>

      <section className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: 'Salaire brut estimé', value: payrollTotals.gross, icon: BriefcaseBusiness },
          { label: 'Avances et retenues', value: payrollTotals.deductions, icon: CircleDollarSign },
          { label: 'Net total à verser', value: payrollTotals.net, icon: FileCheck2 }
        ].map(item => <article key={item.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between text-sm text-gray-600"><span>{item.label}</span><item.icon className="h-5 w-5 text-emerald-700"/></div><p className="mt-2 text-2xl font-bold text-gray-900">{money(item.value)}</p></article>)}
      </section>
      {payrollTotals.overDeduction > 0 && <p className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Attention : les retenues dépassent le salaire de {money(payrollTotals.overDeduction)}. Le net à verser est ramené à zéro; vérifiez le report des sommes restantes.</p>}

      <section className="space-y-4">
        {employees.length === 0 ? <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center"><UserRound className="mx-auto h-8 w-8 text-gray-400"/><h2 className="mt-3 font-semibold text-gray-900">Aucun employé enregistré</h2><p className="mt-1 text-sm text-gray-500">Ajoutez votre premier membre du personnel pour commencer le suivi.</p></div> : payrollRows.length === 0 ? <p className="rounded-xl bg-white p-8 text-center text-sm text-gray-500">Aucun employé actif. Les fiches inactives restent conservées dans l’historique.</p> : payrollRows.map(row => <article key={row.employee.id} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold text-gray-900">{row.employee.firstName} {row.employee.lastName}</h2><span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">{row.employee.position}</span></div>
              <div className="mt-2 grid gap-x-5 gap-y-1 text-xs text-gray-600 sm:grid-cols-2 xl:grid-cols-3">
                <p>Pièce : <span className="font-medium">{row.employee.idNumber || 'Non renseignée'}</span></p>
                <p>Début : <span className="font-medium">{row.employee.contractStart || '—'}</span></p>
                <p>Fin : <span className="font-medium">{row.employee.contractEnd || 'En cours / non renseignée'}</span></p>
                {row.employee.waitressId && <p>Carnet serveuse : <span className="font-medium">{waitresses.find(item => item.id === row.employee.waitressId)?.name || 'Lien non trouvé'}</span></p>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[560px]">
              {[{ label: 'Salaire de base', value: money(row.employee.monthlySalary) }, { label: 'Prime', value: money(row.bonus) }, { label: 'Retenues', value: money(row.deductions) }, { label: 'Net à verser', value: money(row.net) }].map(metric => <div key={metric.label} className="rounded-lg bg-gray-50 px-3 py-2"><p className="text-[11px] text-gray-500">{metric.label}</p><p className="mt-1 text-sm font-bold text-gray-900">{metric.value}</p></div>)}
            </div>
          </div>
          {row.overDeduction > 0 && <p className="mt-3 text-xs font-medium text-amber-800">Retenues supérieures au salaire : {money(row.overDeduction)} à examiner ou reporter.</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {canManage && <><button onClick={() => { setEditingEmployee(row.employee); setEmployeeForm({ ...row.employee }); }} className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">Modifier la fiche</button><button onClick={() => openMovementForm(row.employee)} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800">Ajouter avance / dette / manquant</button><button onClick={() => void toggleActive(row.employee)} className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">{row.employee.active ? 'Désactiver' : 'Réactiver'}</button></>}
          </div>
          {row.currentEntries.length > 0 && <details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-gray-700">Voir les mouvements de {period} ({row.currentEntries.length})</summary><ul className="mt-2 divide-y divide-gray-100 rounded-lg border border-gray-100">{row.currentEntries.map(entry => <li key={entry.id} className="flex flex-col justify-between gap-1 px-3 py-2 text-xs sm:flex-row"><span><strong>{kindLabels[entry.kind]}</strong> · {entry.date} · {entry.description}</span><span className="font-semibold">{entry.kind === 'bonus' ? '+' : '−'}{money(entry.amount)}</span></li>)}</ul></details>}
        </article>)}
      </section>

      {employeeForm && <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/50 p-4" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setEmployeeForm(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="employee-form-title" className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
          <header className="flex items-center justify-between border-b border-gray-100 px-5 py-4"><div><h2 id="employee-form-title" className="text-lg font-bold text-gray-900">{editingEmployee ? 'Modifier la fiche' : 'Nouvel employé'}</h2><p className="mt-1 text-xs text-gray-500">Les champs marqués sont nécessaires pour calculer la paie.</p></div><button onClick={() => setEmployeeForm(null)} disabled={busy} aria-label="Fermer" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><X className="h-5 w-5"/></button></header>
          <form onSubmit={saveEmployeeForm} className="grid gap-4 p-5 sm:grid-cols-2">
            <label className="text-sm font-medium text-gray-700">Nom<input required value={employeeForm.lastName} onChange={event => setEmployeeForm({ ...employeeForm, lastName: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5"/></label>
            <label className="text-sm font-medium text-gray-700">Prénoms<input required value={employeeForm.firstName} onChange={event => setEmployeeForm({ ...employeeForm, firstName: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5"/></label>
            <label className="text-sm font-medium text-gray-700">Poste / fonction<input required placeholder="Ex. serveuse, caissier" value={employeeForm.position} onChange={event => setEmployeeForm({ ...employeeForm, position: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5"/></label>
            <label className="text-sm font-medium text-gray-700">N° de pièce d’identité<input value={employeeForm.idNumber || ''} onChange={event => setEmployeeForm({ ...employeeForm, idNumber: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5"/></label>
            <label className="text-sm font-medium text-gray-700">Début du contrat<input type="date" required value={employeeForm.contractStart} onChange={event => setEmployeeForm({ ...employeeForm, contractStart: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5"/></label>
            <label className="text-sm font-medium text-gray-700">Fin du contrat (facultatif)<input type="date" value={employeeForm.contractEnd || ''} onChange={event => setEmployeeForm({ ...employeeForm, contractEnd: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5"/></label>
            <label className="text-sm font-medium text-gray-700">Salaire mensuel de base (FCFA)<input type="number" min="0" step="1" required value={employeeForm.monthlySalary || ''} onChange={event => setEmployeeForm({ ...employeeForm, monthlySalary: Number(event.target.value) })} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5"/></label>
            <label className="text-sm font-medium text-gray-700">Relier au carnet d’une serveuse (facultatif)<select value={employeeForm.waitressId || ''} onChange={event => setEmployeeForm({ ...employeeForm, waitressId: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5"><option value="">Aucun carnet associé</option>{waitresses.map(waitress => <option key={waitress.id} value={waitress.id}>{waitress.name}</option>)}</select></label>
            <label className="flex items-center gap-2 text-sm text-gray-700 sm:col-span-2"><input type="checkbox" checked={employeeForm.active} onChange={event => setEmployeeForm({ ...employeeForm, active: event.target.checked })} className="h-4 w-4 rounded border-gray-300"/>Employé actif</label>
            <footer className="flex flex-col-reverse gap-2 pt-2 sm:col-span-2 sm:flex-row sm:justify-end"><button type="button" onClick={() => setEmployeeForm(null)} disabled={busy} className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700">Annuler</button><button type="submit" disabled={busy} className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Enregistrement…' : 'Enregistrer la fiche'}</button></footer>
          </form>
        </section>
      </div>}

      {movementEmployee && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setMovementEmployee(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="movement-form-title" className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
          <header className="flex items-center justify-between border-b border-gray-100 px-5 py-4"><div><h2 id="movement-form-title" className="text-lg font-bold text-gray-900">Nouveau mouvement de paie</h2><p className="mt-1 text-xs text-gray-500">{movementEmployee.firstName} {movementEmployee.lastName}</p></div><button onClick={() => setMovementEmployee(null)} disabled={busy} aria-label="Fermer" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><X className="h-5 w-5"/></button></header>
          <form onSubmit={saveMovement} className="space-y-4 p-5">
            <label className="block text-sm font-medium text-gray-700">Type<select value={movementForm.kind} onChange={event => setMovementForm({ ...movementForm, kind: event.target.value as MovementKind })} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5">{Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium text-gray-700">Date<input required type="date" value={movementForm.date} onChange={event => setMovementForm({ ...movementForm, date: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5"/></label><label className="block text-sm font-medium text-gray-700">Mois de paie<input required type="month" value={movementForm.payrollPeriod} onChange={event => setMovementForm({ ...movementForm, payrollPeriod: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5"/></label></div>
            <label className="block text-sm font-medium text-gray-700">Montant (FCFA)<input required type="number" min="1" step="1" value={movementForm.amount} onChange={event => setMovementForm({ ...movementForm, amount: event.target.value })} placeholder="Ex. 10000" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5"/></label>
            <label className="block text-sm font-medium text-gray-700">Motif<textarea required rows={2} value={movementForm.description} onChange={event => setMovementForm({ ...movementForm, description: event.target.value })} placeholder="Expliquez brièvement le mouvement" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5"/></label>
            <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950"><input type="checkbox" checked={movementForm.validated} onChange={event => setMovementForm({ ...movementForm, validated: event.target.checked })} className="mt-0.5 h-4 w-4 rounded border-gray-300"/><span>Je confirme que ce montant est vérifié et peut être imputé à la paie choisie.</span></label>
            <p className="text-xs text-gray-500">Une avance, une dette, un manquant ou une sanction réduit le net. Une prime l’augmente.</p>
            <footer className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end"><button type="button" onClick={() => setMovementEmployee(null)} disabled={busy} className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700">Annuler</button><button type="submit" disabled={busy} className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Enregistrement…' : 'Valider le mouvement'}</button></footer>
          </form>
        </section>
      </div>}
    </div>
  </main>;
};

export default EmployeePayrollModule;
