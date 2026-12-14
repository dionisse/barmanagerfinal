import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive, ArrowDownToLine, ArrowLeft, ArrowRight, BadgeCheck, Check, CheckCircle2,
  CircleAlert, Clock3, FileCheck2, FileImage, FilePlus2, FileText, Filter, FolderOpen,
  LoaderCircle, MessageSquareText, RotateCw, Search, ShieldCheck, Sparkles, Trash2,
  UploadCloud, X, ZoomIn, ZoomOut
} from 'lucide-react';
import { User } from '../types';
import { addExpense, addPurchase, addSale } from '../utils/dataService';
import { DocKind, DocStatus, DocumentLine, DocumentRecord } from '../types/document';
import { documentStorageService, DOCUMENT_RETENTION_DAYS } from '../utils/documentStorageService';
import { detectDocumentKind, recognizeDocument } from '../utils/documentOcrService';
const KINDS: DocKind[] = ['Facture de vente', "Facture d'achat", 'Dépense', 'Note de frais', 'Bon de livraison', 'Avoir', 'Reçu', 'Autre document'];
const accepted = '.pdf,.jpg,.jpeg,.png,.webp';
const currencyLabel = (currency: string) => currency || 'XOF';

const DocumentsModule: React.FC<{ user: User }> = ({ user }) => {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'Tous' | DocStatus>('Tous');
  const [query, setQuery] = useState('');
  const [uploadProgress, setUploadProgress] = useState<{name:string; value:number; label:string} | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileUrl, setFileUrl] = useState('');
  const fileUrlRef = useRef('');

  const selected = documents.find((doc) => doc.id === selectedId) || null;
  const pending = documents.filter((d) => d.status === 'À vérifier').length;
  const reviewed = documents.filter((d) => d.status === 'Validé').length;
  const rejected = documents.filter((d) => d.status === 'Rejeté').length;
  const ocrDocs = documents.filter(d => d.ocrText);
  const averageOcrConfidence = ocrDocs.length ? `${Math.round(ocrDocs.reduce((sum, doc) => sum + doc.confidence, 0) / ocrDocs.length)}%` : '—';
  const totalsByCurrency = (kinds: DocKind[]) => {
    const groups = documents.filter(d => d.status === 'Validé' && kinds.includes(d.kind)).reduce<Record<string, number>>((totals, doc) => {
      const currency = currencyLabel(doc.currency);
      totals[currency] = (totals[currency] || 0) + Number(doc.total || 0);
      return totals;
    }, {});
    return Object.entries(groups).map(([currency, amount]) => `${amount.toLocaleString('fr-FR')} ${currency}`).join(' · ') || '0 XOF';
  };
  const visibleDocuments = useMemo(() => documents.filter(d => (filter === 'Tous' || d.status === filter) && `${d.name} ${d.supplier} ${d.number}`.toLowerCase().includes(query.toLowerCase())).sort((a,b) => b.uploadedAt.localeCompare(a.uploadedAt)), [documents, filter, query]);

  useEffect(() => {
    documentStorageService.cleanupExpired()
      .then(() => documentStorageService.loadRecords())
      .then(setDocuments)
      .catch(() => setNotice('Le stockage temporaire du navigateur n’est pas accessible.'));
  }, []);
  useEffect(() => {
    if (!selected) { setFileUrl(''); return; }
    documentStorageService.loadFile(selected.id).then((blob) => {
      if (!blob) { setFileUrl(''); setNotice('Le fichier local n’est plus disponible ou a été supprimé du cache du navigateur.'); return; }
      const url = URL.createObjectURL(blob);
      fileUrlRef.current = url;
      setFileUrl(url);
    }).catch(() => setFileUrl(''));
    return () => {
      if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
      fileUrlRef.current = '';
    };
  // fileUrl is deliberately excluded: each selection gets a fresh object URL.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const persist = (items: DocumentRecord[]) => {
    setDocuments(items);
    documentStorageService.saveRecords(items);
  };
  const upsertRecord = (record: DocumentRecord) => {
    setDocuments(current => {
      const next = current.some(item => item.id === record.id)
        ? current.map(item => item.id === record.id ? record : item)
        : [record, ...current];
      documentStorageService.saveRecords(next);
      return next;
    });
  };
  const patchSelected = (patch: Partial<DocumentRecord>) => {
    if (!selected) return;
    const next = { ...selected, ...patch };
    next.recognizedFields = selected.recognizedFields.filter(key => !Object.keys(patch).includes(key));
    if (selected.status !== 'Validé') {
      const now = Date.now();
      const recent = selected.audit.filter(event => event.action !== 'Modification manuelle des données' || now - new Date(event.at).getTime() > 5000);
      next.audit = [...recent, makeAudit('Modification manuelle des données')].slice(-80);
    }
    persist(documents.map(d => d.id === selected.id ? next : d));
  };
  const updateLine = (index: number, patch: Partial<DocumentLine>) => {
    if (!selected) return;
    const lineItems = selected.lineItems.map((line, lineIndex) => lineIndex === index ? { ...line, ...patch } : line);
    patchSelected({ lineItems });
  };
  const addLine = () => {
    if (!selected) return;
    patchSelected({ lineItems: [...selected.lineItems, { description: '', quantity: '1', unitPrice: '' }] });
  };
  const removeLine = (index: number) => {
    if (!selected) return;
    patchSelected({ lineItems: selected.lineItems.filter((_, lineIndex) => lineIndex !== index) });
  };
  const makeAudit = (action: string) => ({ action, by: user.username, at: new Date().toISOString() });

  const processDocumentOcr = async (record: DocumentRecord, file: File) => {
    setUploadProgress({ name: record.name, value: 5, label: 'Démarrage du moteur OCR français…' });
    try {
      const result = await recognizeDocument(file, (percent, label) => {
        setUploadProgress({ name: record.name, value: Math.max(5, Math.round(percent)), label });
      });
      const updated: DocumentRecord = {
        ...record,
        kind: record.ocrText ? record.kind : result.kind,
        ocrText: result.text,
        ocrError: '',
        confidence: result.confidence,
        recognizedFields: Object.entries(result.fields).filter(([, value]) => Boolean(value)).map(([key]) => key),
        number: record.recognizedFields.includes('number') || !record.number ? result.fields.number || record.number : record.number,
        date: record.recognizedFields.includes('date') || !record.date ? result.fields.date || record.date : record.date,
        subtotal: record.recognizedFields.includes('subtotal') || !record.subtotal ? result.fields.subtotal || record.subtotal : record.subtotal,
        tax: record.recognizedFields.includes('tax') || !record.tax ? result.fields.tax || record.tax : record.tax,
        total: record.recognizedFields.includes('total') || !record.total ? result.fields.total || record.total : record.total,
        currency: record.recognizedFields.includes('currency') || !record.currency ? result.fields.currency || record.currency : record.currency,
        supplier: record.recognizedFields.includes('supplier') || !record.supplier ? result.fields.supplier || record.supplier : record.supplier,
        payment: record.recognizedFields.includes('payment') || !record.payment ? result.fields.payment || record.payment : record.payment,
        paymentTerms: record.recognizedFields.includes('paymentTerms') || !record.paymentTerms ? result.fields.paymentTerms || record.paymentTerms : record.paymentTerms,
        audit: [...record.audit, makeAudit('Texte reconnu localement par OCR')]
      };
      upsertRecord(updated);
      setNotice(result.truncated
        ? `Texte reconnu à ${result.confidence}% de confiance. Le PDF dépasse 10 pages : seules les 10 premières ont été analysées. Vérifiez les champs.`
        : result.text
          ? `Texte reconnu à ${result.confidence}% de confiance. Vérifiez les champs avant validation.`
          : 'Le moteur a terminé, mais aucun texte lisible n’a été détecté. Essayez une image plus nette ou complétez les champs manuellement.');
      setUploadProgress({ name: record.name, value: 100, label: 'Analyse terminée' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erreur OCR inconnue.';
      upsertRecord({ ...record, ocrError: message, audit: [...record.audit, makeAudit('Échec de la reconnaissance OCR')] });
      setNotice(`${record.name} : ${message}`);
      setUploadProgress({ name: record.name, value: 100, label: 'Import conservé — OCR en échec' });
    }
  };

  const addFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    setBusy(true);
    try {
      for (const file of files) {
        if (!/^(application\/pdf|image\/(jpeg|png|webp))$/i.test(file.type)) { setNotice(`${file.name} : format non pris en charge.`); continue; }
        if (file.size > 20 * 1024 * 1024) { setNotice(`${file.name} dépasse la limite de 20 Mo.`); continue; }
        const id = crypto.randomUUID();
        const uploadedAt = new Date().toISOString();
        const record: DocumentRecord = {
          id, name: file.name, mime: file.type, size: file.size, uploadedAt,
          expiresAt: new Date(Date.now() + DOCUMENT_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString(),
          uploader: user.username, kind: detectDocumentKind('', file.name), status: 'À vérifier', supplier: '', number: '',
          date: '', subtotal: '', tax: '', total: '', currency: 'XOF', payment: '', paymentTerms: '',
          lineItems: [], comments: '', confidence: 0, ocrText: '', ocrError: '', recognizedFields: [], audit: [makeAudit('Document ajouté au cache temporaire du navigateur')]
        };
        setUploadProgress({ name: file.name, value: 3, label: 'Archivage temporaire dans ce navigateur…' });
        try {
          await documentStorageService.saveFile(id, file);
          upsertRecord(record);
          setSelectedId(id);
          setNotice(`Analyse OCR en cours pour « ${file.name} ». Le fichier sera supprimé automatiquement après ${DOCUMENT_RETENTION_DAYS} jours.`);
          await processDocumentOcr(record, file);
        } catch (error) {
          setNotice(error instanceof Error ? `${file.name} : ${error.message}` : `L’analyse OCR de ${file.name} a échoué.`);
          setUploadProgress({ name: file.name, value: 100, label: 'Import conservé — OCR à compléter manuellement' });
        }
      }
    } finally {
      window.setTimeout(() => setUploadProgress(null), 1800);
      setBusy(false);
    }
  };

  const retryOcr = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const blob = await documentStorageService.loadFile(selected.id);
      if (!blob) throw new Error('Le fichier source n’est plus disponible dans le cache du navigateur.');
      const file = new File([blob], selected.name, { type: selected.mime });
      await processDocumentOcr(selected, file);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Impossible de relancer l’OCR.');
    } finally {
      window.setTimeout(() => setUploadProgress(null), 1800);
      setBusy(false);
    }
  };

  const validate = async () => {
    if (!selected) return;
    const total = Number(selected.total);
    if (!selected.date || !Number.isFinite(total) || total <= 0) { setNotice('Renseignez une date et un montant TTC valide avant de valider.'); return; }
    if (selected.lineItems.some(line => !line.description.trim() || !Number(line.quantity) || Number(line.quantity) <= 0 || line.unitPrice.trim() === '' || !Number.isFinite(Number(line.unitPrice)) || Number(line.unitPrice) < 0)) {
      setNotice('Complétez chaque ligne avec un libellé, une quantité positive et un prix unitaire valide.');
      return;
    }
    setBusy(true);
    try {
      const ref = selected.number || selected.id.slice(0,8).toUpperCase();
      if (selected.kind === 'Dépense' || selected.kind === 'Note de frais' || selected.kind === 'Reçu') {
        await addExpense({ id: `doc-${selected.id}`, date: selected.date, description: `${selected.kind} — ${selected.supplier || selected.name}`, montant: total, categorie: selected.kind === 'Note de frais' ? 'Frais professionnels' : 'Autres', destinataire: selected.supplier, type: 'Dépense' });
      } else if (selected.kind === 'Facture de vente') {
        const lines = selected.lineItems.length ? selected.lineItems : [{ description: 'Ligne issue du document', quantity: '1', unitPrice: String(total) }];
        await Promise.all(lines.map((line, index) => {
          const quantity = Number(line.quantity) || 1;
          const unitPrice = Number(line.unitPrice) || 0;
          return addSale({ id: `doc-${selected.id}-${index}`, dateVente: selected.date, client: selected.supplier || 'Client à renseigner', produitId: `doc-${selected.id}-${index}`, produitNom: line.description || 'Ligne issue du document', quantite: quantity, prixUnitaire: unitPrice, total: quantity * unitPrice, numeroFacture: ref });
        }));
      } else if (selected.kind === "Facture d'achat") {
        const lines = selected.lineItems.length ? selected.lineItems : [{ description: 'Ligne issue du document', quantity: '1', unitPrice: String(total) }];
        await Promise.all(lines.map((line, index) => {
          const quantity = Number(line.quantity) || 1;
          const unitPrice = Number(line.unitPrice) || 0;
          return addPurchase({ id: `doc-${selected.id}-${index}`, dateAchat: selected.date, fournisseur: selected.supplier || 'Fournisseur à renseigner', produitId: `doc-${selected.id}-${index}`, produitNom: line.description || 'Ligne issue du document', quantite: quantity, prixUnitaire: unitPrice, total: quantity * unitPrice });
        }));
      }
      const updated = { ...selected, status: 'Validé' as const, audit: [...selected.audit, makeAudit('Données vérifiées et document validé')] };
      await persist(documents.map(d => d.id === selected.id ? updated : d));
      setNotice(['Facture de vente', "Facture d'achat", 'Dépense', 'Note de frais', 'Reçu'].includes(selected.kind) ? 'Document validé et opération ajoutée au module métier correspondant.' : 'Document archivé et validé. Aucun mouvement comptable n’est créé pour cette catégorie.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'La validation a échoué. Réessayez.');
    } finally { setBusy(false); }
  };
  const reject = async () => {
    if (!selected) return;
    const updated = { ...selected, status: 'Rejeté' as const, audit: [...selected.audit, makeAudit('Document rejeté')] };
    await persist(documents.map(d => d.id === selected.id ? updated : d));
    setNotice('Document rejeté et conservé dans l’historique.');
  };
  const deleteDocument = async (doc: DocumentRecord) => {
    if (!window.confirm(`Supprimer définitivement « ${doc.name} » ?`)) return;
    await documentStorageService.deleteFiles([doc.id]);
    persist(documents.filter(d => d.id !== doc.id));
    if (selectedId === doc.id) setSelectedId(null);
    setNotice('Document supprimé.');
  };

  const field = (label: string, key: keyof DocumentRecord, type = 'text', placeholder = '') => {
    const recognized = selected?.recognizedFields?.includes(String(key)) || false;
    return <label className="block"><span className="mb-1.5 flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide text-stone-500"><span>{label}</span>{selected?.ocrText && <span className={`normal-case tracking-normal ${recognized ? selected.confidence >= 75 ? 'text-emerald-700' : 'text-amber-700' : 'text-stone-400'}`}>{recognized ? `Reconnu · ${selected.confidence}%` : 'À vérifier'}</span>}</span>
      <input type={type} disabled={busy || selected?.status === 'Validé'} value={String(selected?.[key] ?? '')} placeholder={placeholder} onChange={e => patchSelected({ [key]: e.target.value } as Partial<DocumentRecord>)} className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-800 outline-none transition focus:border-orange-500 focus:ring-4 focus:ring-orange-100" />
    </label>;
  };

  return <main className={`crm-root ${selected ? 'fixed inset-0 z-[60] h-[100dvh] overflow-hidden bg-[#f7f5f0] p-3 sm:p-5' : 'min-h-screen bg-[#f7f5f0] px-4 pb-10 pt-5 sm:px-6 lg:px-8'}`}>
    <div className={selected ? 'mx-auto flex h-full w-full max-w-[1600px] min-h-0 flex-col' : 'mx-auto max-w-[1500px]'}>
      <div className={`mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end ${selected ? 'hidden' : ''}`}>
        <div><div className="mb-2 inline-flex items-center gap-2 rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-800"><Sparkles className="h-3.5 w-3.5"/> DOCUMENTS & AUTOMATISATION</div>
          <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">Gestion documentaire</h1>
          <p className="mt-2 max-w-2xl text-sm text-stone-500">Centralisez vos justificatifs, contrôlez les informations, puis validez les opérations à enregistrer.</p></div>
        <button onClick={() => inputRef.current?.click()} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a64b1b] px-5 py-3 text-sm font-bold text-white shadow-md shadow-orange-900/10 transition hover:bg-[#863b16] disabled:opacity-50"><FilePlus2 className="h-4 w-4"/> Ajouter des documents</button>
        <input ref={inputRef} type="file" multiple accept={accepted} className="hidden" onChange={e => e.target.files && addFiles(e.target.files)} />
      </div>

      <section className={`mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4 ${selected ? 'hidden' : ''}`}>
        {[
          {label:'À vérifier', value:pending, icon:Clock3, tint:'amber'}, {label:'Validés',value:reviewed,icon:BadgeCheck,tint:'emerald'}, {label:'Rejetés',value:rejected,icon:CircleAlert,tint:'rose'},
          {label:'Confiance OCR moyenne',value:averageOcrConfidence,icon:Sparkles,tint:'violet'},
          {label:'Ventes détectées',value:totalsByCurrency(['Facture de vente']),icon:ArrowRight,tint:'blue'},
          {label:'Achats détectés',value:totalsByCurrency(["Facture d'achat"]),icon:Archive,tint:'amber'},
          {label:'Dépenses détectées',value:totalsByCurrency(['Dépense','Note de frais','Reçu']),icon:Archive,tint:'violet'}
        ].map(card => {const Icon=card.icon; const styles:Record<string,string>={amber:'bg-amber-50 text-amber-700',emerald:'bg-emerald-50 text-emerald-700',rose:'bg-rose-50 text-rose-700',blue:'bg-blue-50 text-blue-700',violet:'bg-violet-50 text-violet-700'}; return <div key={card.label} className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm"><div className="flex items-center justify-between"><span className="text-xs font-semibold text-stone-500">{card.label}</span><span className={`rounded-lg p-2 ${styles[card.tint]}`}><Icon className="h-4 w-4"/></span></div><p className="mt-3 text-xl font-bold text-stone-900">{card.value}</p></div>;})}
      </section>

      {notice && <div className={`${selected ? 'fixed left-1/2 top-[4.5rem] z-[80] w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2' : 'mb-4'} flex items-start justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm text-stone-700 shadow-lg`}><span>{notice}</span><button aria-label="Fermer" onClick={() => setNotice('')}><X className="h-4 w-4"/></button></div>}
      {uploadProgress && <div className={`${selected ? 'fixed left-1/2 top-3 z-[80] w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2' : 'mb-4'} rounded-xl border border-orange-200 bg-orange-50 p-3 shadow-lg`}><div className="mb-2 flex justify-between gap-3 text-xs font-semibold text-orange-900"><span className="truncate">{uploadProgress.label} · {uploadProgress.name}</span><span>{uploadProgress.value}%</span></div><div className="h-2 overflow-hidden rounded-full bg-orange-200"><div className="h-full rounded-full bg-orange-600 transition-all" style={{width:`${uploadProgress.value}%`}}/></div></div>}

      {!selected && <section onDragOver={e => e.preventDefault()} onDrop={e => {e.preventDefault(); addFiles(e.dataTransfer.files);}} onClick={() => inputRef.current?.click()} className="mb-6 cursor-pointer rounded-2xl border-2 border-dashed border-stone-300 bg-white px-5 py-8 text-center transition hover:border-orange-400 hover:bg-orange-50/40 sm:py-10"><div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-700"><UploadCloud className="h-6 w-6"/></div><p className="font-bold text-stone-800">Glissez-déposez vos documents ici</p><p className="mt-1 text-sm text-stone-500">PDF, JPG, JPEG, PNG ou WebP, y compris photos et pages manuscrites · import multiple · 20 Mo maximum par fichier</p></section>}

      <div className={selected ? 'flex min-h-0 flex-1 flex-col' : 'grid grid-cols-1 gap-5'}>
        {!selected && <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-stone-100 p-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-bold text-stone-900">Documents récents</h2><p className="mt-0.5 text-xs text-stone-500">{documents.length} document{documents.length !== 1 ? 's' : ''} · zone d’attente et archives</p></div>
            <div className="flex gap-2"><div className="relative flex-1 sm:w-44"><Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400"/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher" className="w-full rounded-lg border border-stone-200 py-2 pl-9 pr-2 text-xs outline-none focus:border-orange-400"/></div><div className="relative"><Filter className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-stone-500"/><select value={filter} onChange={e => setFilter(e.target.value as any)} className="rounded-lg border border-stone-200 bg-white py-2 pl-8 pr-2 text-xs"><option>Tous</option><option>À vérifier</option><option>Validé</option><option>Rejeté</option></select></div></div>
          </div>
          {visibleDocuments.length === 0 ? <div className="px-5 py-12 text-center"><FolderOpen className="mx-auto h-8 w-8 text-stone-300"/><p className="mt-3 text-sm font-semibold text-stone-600">Aucun document pour le moment</p><p className="mt-1 text-xs text-stone-400">Importez une facture ou un justificatif pour commencer.</p></div> : <div className="divide-y divide-stone-100">
            {visibleDocuments.map(doc => <button key={doc.id} onClick={() => {setSelectedId(doc.id); setZoom(1); setRotation(0);}} className={`flex w-full items-center gap-3 p-4 text-left transition hover:bg-stone-50 ${selectedId === doc.id ? 'bg-orange-50/70' : ''}`}>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-500">{doc.mime.startsWith('image/') ? <FileImage className="h-5 w-5"/> : <FileText className="h-5 w-5"/>}</div>
              <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold text-stone-800">{doc.name}</div><div className="mt-1 flex items-center gap-2 text-xs text-stone-500"><span>{doc.kind}</span><span>·</span><span>{new Date(doc.uploadedAt).toLocaleDateString('fr-FR')}</span></div></div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${doc.status==='Validé'?'bg-emerald-100 text-emerald-800':doc.status==='Rejeté'?'bg-rose-100 text-rose-800':'bg-amber-100 text-amber-800'}`}>{doc.status}</span>
            </button>)}
          </div>}
        </section>}

        {selected && <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-stone-100 p-4"><div className="flex min-w-0 items-center gap-2"><button onClick={() => setSelectedId(null)} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100" aria-label="Retour à la liste des documents" title="Retour à la liste"><ArrowLeft className="h-4 w-4"/></button><div className="min-w-0"><h2 className="truncate font-bold text-stone-900">Contrôle du document</h2><p className="truncate text-xs text-stone-500">ID {selected.id.slice(0,13)}… · importé par {selected.uploader}</p></div></div><button onClick={() => deleteDocument(selected)} className="rounded-lg p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600" title="Supprimer"><Trash2 className="h-4 w-4"/></button></div>
          <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(180px,38dvh)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-1">
            <div className="flex min-h-0 flex-col border-b border-stone-100 bg-[#f2f0eb] p-3 lg:border-b-0 lg:border-r"><div className="mb-3 flex shrink-0 items-center justify-between gap-2"><div className="min-w-0 truncate text-xs font-semibold text-stone-600">{selected.name}</div><div className="flex shrink-0 items-center gap-1"><button onClick={() => setZoom(z=>Math.max(.6,z-.2))} className="rounded-md bg-white p-1.5 text-stone-600 shadow-sm" title="Dézoomer"><ZoomOut className="h-4 w-4"/></button><span className="w-9 text-center text-[10px] text-stone-500">{Math.round(zoom*100)}%</span><button onClick={() => setZoom(z=>Math.min(2,z+.2))} className="rounded-md bg-white p-1.5 text-stone-600 shadow-sm" title="Zoomer"><ZoomIn className="h-4 w-4"/></button><button onClick={() => setRotation(r=>r+90)} className="rounded-md bg-white p-1.5 text-stone-600 shadow-sm" title="Rotation"><RotateCw className="h-4 w-4"/></button></div></div>
              <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-xl border border-stone-200 bg-white">{fileUrl ? selected.mime === 'application/pdf' ? <iframe title={`Aperçu ${selected.name}`} src={fileUrl} className="h-full w-full"/> : <img src={fileUrl} alt={`Aperçu ${selected.name}`} className="max-h-full max-w-full object-contain transition-transform" style={{transform:`scale(${zoom}) rotate(${rotation}deg)`}}/> : <div className="px-5 text-center text-sm text-stone-500"><FileText className="mx-auto mb-2 h-8 w-8 text-stone-300"/>Aperçu indisponible pour ce document.</div>}</div>
              <div className="mt-3 flex items-center justify-between text-[11px] text-stone-500"><span>{(selected.size/1024/1024).toFixed(2)} Mo · {selected.mime.split('/')[1]?.toUpperCase()}</span>{fileUrl && <a href={fileUrl} download={selected.name} className="inline-flex items-center gap-1 font-semibold text-orange-800"><ArrowDownToLine className="h-3.5 w-3.5"/> Télécharger</a>}</div>
            </div>
            <div className="min-h-0 overflow-y-auto p-4 sm:p-5">
              {selected.ocrError && <div className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3"><div><p className="text-xs font-bold text-rose-900">La reconnaissance OCR a échoué</p><p className="mt-1 break-words text-[11px] text-rose-800">{selected.ocrError}</p></div><button onClick={retryOcr} disabled={busy} className="shrink-0 rounded-lg bg-rose-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Relancer</button></div>}
              {!selected.ocrError && !selected.ocrText && <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3"><p className="text-[11px] text-amber-900">Aucun texte OCR disponible. Contrôlez la netteté du fichier ou relancez l’analyse.</p><button onClick={retryOcr} disabled={busy} className="shrink-0 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-amber-900 disabled:opacity-50">Relancer OCR</button></div>}
              <div className="mb-4 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"/><div><p className="text-xs font-bold text-emerald-900">OCR français exécuté sur cet appareil</p><p className="mt-1 text-[11px] leading-relaxed text-emerald-800">Tesseract open source analyse les PDF et les images dans votre navigateur, avec deux traitements d’image pour améliorer les notes manuscrites. Rien n’est envoyé à un service externe. L’écriture cursive, floue ou peu contrastée peut rester difficile à lire : vérifiez le texte et les champs.</p></div></div>
              <div className="mb-4 flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2.5"><div className="flex items-center gap-2 text-xs font-semibold text-stone-700"><ShieldCheck className="h-4 w-4 text-stone-500"/>Confiance OCR moyenne</div><span className={`rounded-md px-2 py-1 text-[10px] font-bold ${selected.confidence >= 80 ? 'bg-emerald-100 text-emerald-800' : selected.confidence >= 50 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'}`}>{selected.ocrText ? `${selected.confidence}% · ${selected.confidence >= 80 ? 'élevée' : selected.confidence >= 50 ? 'à vérifier' : 'faible'}` : 'En attente'}</span></div>
              {selected.ocrText && <details className="mb-4 rounded-xl border border-stone-200 bg-white p-3"><summary className="cursor-pointer text-xs font-semibold text-stone-700">Voir le texte intégral reconnu</summary><pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap text-[11px] leading-relaxed text-stone-600">{selected.ocrText}</pre></details>}
              <div className="space-y-4"><label className="block"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-500">Type de document</span><select disabled={busy || selected.status==='Validé'} value={selected.kind} onChange={e => patchSelected({kind:e.target.value as DocKind})} className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-orange-500">{KINDS.map(kind => <option key={kind}>{kind}</option>)}</select></label>
                <div className="grid grid-cols-2 gap-3">{field('Fournisseur / client','supplier','text','Nom de l’entité')}{field('N° de facture','number','text','Référence')}</div>
                <div className="grid grid-cols-2 gap-3">{field('Date du document','date','date')}{field('Montant HT','subtotal','number','0')}</div>
                <div className="grid grid-cols-2 gap-3">{field('TVA','tax','number','0')}{field('Montant TTC','total','number','0')}</div>
                <div className="grid grid-cols-2 gap-3"><label className="block"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-500">Devise</span><select disabled={busy || selected.status==='Validé'} value={selected.currency} onChange={e=>patchSelected({currency:e.target.value})} className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm"><option>XOF</option><option>EUR</option><option>USD</option></select></label>{field('Mode de paiement','payment','text','Espèces, virement…')}</div>
                {field('Conditions de paiement','paymentTerms','text','À réception, échéance…')}
                <div className="rounded-xl border border-stone-200 p-3"><div className="mb-3 flex items-center justify-between"><div><p className="text-xs font-bold text-stone-700">Articles / services</p><p className="mt-0.5 text-[10px] text-stone-500">Ajoutez les lignes reconnues ou manquantes.</p></div><button type="button" disabled={busy || selected.status==='Validé'} onClick={addLine} className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-[11px] font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50">+ Ajouter</button></div>
                  {selected.lineItems.length === 0 ? <p className="rounded-lg bg-stone-50 px-3 py-2 text-[11px] text-stone-500">Aucune ligne saisie. Ajoutez les produits/services avant validation pour détailler l’opération.</p> : <div className="space-y-2">{selected.lineItems.map((line,index)=><div key={index} className="grid grid-cols-[minmax(0,1fr)_58px_88px_28px] gap-1.5"><input disabled={busy || selected.status==='Validé'} value={line.description} onChange={e=>updateLine(index,{description:e.target.value})} placeholder="Produit / service" aria-label="Produit ou service" className="min-w-0 rounded-lg border border-stone-200 px-2 py-2 text-xs disabled:bg-stone-50"/><input disabled={busy || selected.status==='Validé'} type="number" min="0" step="any" value={line.quantity} onChange={e=>updateLine(index,{quantity:e.target.value})} placeholder="Qté" aria-label="Quantité" className="w-full rounded-lg border border-stone-200 px-2 py-2 text-xs disabled:bg-stone-50"/><input disabled={busy || selected.status==='Validé'} type="number" min="0" step="any" value={line.unitPrice} onChange={e=>updateLine(index,{unitPrice:e.target.value})} placeholder="PU" aria-label="Prix unitaire" className="w-full rounded-lg border border-stone-200 px-2 py-2 text-xs disabled:bg-stone-50"/><button type="button" disabled={busy || selected.status==='Validé'} onClick={()=>removeLine(index)} className="flex items-center justify-center rounded-lg text-stone-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40" aria-label="Supprimer la ligne"><X className="h-4 w-4"/></button></div>)}</div>}
                </div>
                <label className="block"><span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-stone-500"><MessageSquareText className="h-3.5 w-3.5"/>Commentaires</span><textarea disabled={busy || selected.status==='Validé'} rows={2} value={selected.comments} onChange={e=>patchSelected({comments:e.target.value})} placeholder="Ajouter un commentaire ou une note de contrôle…" className="w-full resize-y rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"/></label>
              </div>
              {selected.audit.length>0 && <div className="mt-5 border-t border-stone-100 pt-4"><p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-stone-400">Historique d’audit</p>{selected.audit.slice().reverse().map((event,i)=><div key={i} className="mb-1 flex justify-between gap-2 text-[10px] text-stone-500"><span>{event.action} · {event.by}</span><time>{new Date(event.at).toLocaleString('fr-FR')}</time></div>)}</div>}
              {selected.status !== 'Validé' && <div className="mt-5 flex flex-col gap-2 border-t border-stone-100 pt-4 sm:flex-row"><button onClick={reject} disabled={busy} className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-50">Rejeter</button><button onClick={validate} disabled={busy} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#a64b1b] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#863b16] disabled:opacity-50">{busy?<LoaderCircle className="h-4 w-4 animate-spin"/>:<Check className="h-4 w-4"/>} Valider et enregistrer</button></div>}
              {selected.status==='Validé' && <div className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800"><CheckCircle2 className="h-5 w-5"/>Document validé et archivé</div>}
            </div>
          </div>
        </section>}
      </div>
      {!selected && documents.length>0 && <div className="mt-4 flex items-start gap-2 rounded-xl border border-stone-200 bg-white p-3 text-xs leading-relaxed text-stone-500"><FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-stone-400"/>Les pièces sont conservées dans le cache temporaire de ce navigateur pendant {DOCUMENT_RETENTION_DAYS} jours, puis supprimées automatiquement. Rien n’est envoyé ni sauvegardé dans la base de données de l’application.</div>}
    </div>
  </main>;
};
export default DocumentsModule;
