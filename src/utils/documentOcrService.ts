import { createWorker, OEM, PSM } from 'tesseract.js';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import { DocKind } from '../types/document';

GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
const OCR_WORKER = `${import.meta.env.BASE_URL}ocr/worker.min.js`;
const OCR_CORE = `${import.meta.env.BASE_URL}ocr/tesseract-core-lstm.wasm.js`;
const OCR_LANG = `${import.meta.env.BASE_URL}ocr`;
const MAX_PDF_PAGES = 10;

export type OcrResult = {
  text: string;
  confidence: number;
  kind: DocKind;
  fields: { number: string; date: string; subtotal: string; tax: string; total: string; currency: string; payment: string; paymentTerms: string; supplier: string };
  truncated: boolean;
};

export const detectDocumentKind = (text: string, filename = ''): DocKind => {
  const value = `${text} ${filename}`.toLocaleLowerCase('fr-FR');
  if (/avoir|note de crédit|credit note/.test(value)) return 'Avoir';
  if (/bon de livraison|bordereau de livraison|delivery note/.test(value)) return 'Bon de livraison';
  if (/note de frais|frais professionnels|expense report/.test(value)) return 'Note de frais';
  if (/reçu|recu|ticket de caisse|receipt/.test(value)) return 'Reçu';
  if (/facture.{0,30}(client|vente)|invoice.{0,20}customer/.test(value)) return 'Facture de vente';
  if (/facture|invoice|fournisseur|supplier/.test(value)) return "Facture d'achat";
  if (/dépense|depense|expense|justificatif/.test(value)) return 'Dépense';
  return 'Autre document';
};

const parseMoney = (input: string): string => {
  let value = input.replace(/[\s\u00a0]/g, '').replace(/[^\d.,-]/g, '');
  const comma = value.lastIndexOf(',');
  const dot = value.lastIndexOf('.');
  if (comma >= 0 && dot >= 0) {
    const decimal = comma > dot ? ',' : '.';
    value = value.replace(/[.,]/g, (char, offset) => char === decimal && offset === Math.max(comma, dot) ? '.' : '');
  } else if (comma >= 0) {
    const decimals = value.length - comma - 1;
    value = decimals > 0 && decimals <= 2 ? value.replace(',', '.') : value.replace(/,/g, '');
  } else if (dot >= 0 && value.length - dot - 1 > 2) {
    value = value.replace(/\./g, '');
  }
  const number = Number(value);
  return Number.isFinite(number) ? String(number) : '';
};

const extractFields = (text: string) => {
  const normalized = text.replace(/\r/g, '\n');
  const numberMatch = normalized.match(/(?:facture|invoice|référence|reference|réf\.?|n[°ºo]|no\.?)[\s:#-]{0,12}([a-z0-9][a-z0-9\-/]{2,})/i);
  const dateMatch = normalized.match(/\b(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{4}[\/.\-]\d{1,2}[\/.\-]\d{1,2})\b/);
  let date = '';
  if (dateMatch) {
    const raw = dateMatch[1];
    const parts = raw.split(/[\/.\-]/).map(Number);
    if (parts[0] > 999) date = `${String(parts[0]).padStart(4,'0')}-${String(parts[1]).padStart(2,'0')}-${String(parts[2]).padStart(2,'0')}`;
    else date = `${String(parts[2] < 100 ? (parts[2] < 50 ? 2000 + parts[2] : 1900 + parts[2]) : parts[2]).padStart(4,'0')}-${String(parts[1]).padStart(2,'0')}-${String(parts[0]).padStart(2,'0')}`;
  }
  const findAmount = (patterns: RegExp[]) => {
    for (const pattern of patterns) {
      const match = normalized.match(pattern);
      if (match?.[1]) { const parsed = parseMoney(match[1]); if (parsed) return parsed; }
    }
    return '';
  };
  const total = findAmount([
    /(?:net\s+à\s+payer|montant\s+à\s+payer|à\s+payer|total\s*(?:ttc|t\.t\.c\.?))[^\d]{0,25}([\d][\d\s\u00a0.,]{0,18})/i,
    /(?:total\s+général|montant\s+total)[^\d]{0,25}([\d][\d\s\u00a0.,]{0,18})/i
  ]);
  const subtotal = findAmount([/(?:total\s*(?:ht|h\.t\.?))[^\d]{0,25}([\d][\d\s\u00a0.,]{0,18})/i]);
  const tax = findAmount([/(?:tva|taxe(?:s)?)\s*(?:\d{1,2}\s*%)?[^\d]{0,25}([\d][\d\s\u00a0.,]{0,18})/i]);
  const currency = /\b(?:FCFA|XOF|CFA)\b/i.test(normalized) ? 'XOF' : /\bEUR|€\b/.test(normalized) ? 'EUR' : /\bUSD|\$\b/.test(normalized) ? 'USD' : 'XOF';
  const supplierMatch = normalized.match(/(?:fournisseur|vendeur|client|émis par|emis par|seller|supplier)\s*[:\-]\s*([^\n]{2,60})/i);
  const payment = normalized.match(/(?:mode de paiement|payé par|paye par|payment method)\s*[:\-]\s*([^\n]{2,40})/i)?.[1]?.trim() || '';
  const paymentTerms = normalized.match(/(?:conditions? de paiement|échéance|echeance|payment terms)\s*[:\-]\s*([^\n]{2,60})/i)?.[1]?.trim() || '';
  return { number: numberMatch?.[1]?.trim() || '', date, subtotal, tax, total, currency, payment, paymentTerms, supplier: supplierMatch?.[1]?.trim() || '' };
};

const prepareImageVariants = async (source: Blob): Promise<HTMLCanvasElement[]> => {
  const bitmap = await createImageBitmap(source);
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const grayscale = document.createElement('canvas');
  grayscale.width = width; grayscale.height = height;
  const context = grayscale.getContext('2d');
  if (!context) throw new Error('Impossible de préparer l’image pour la reconnaissance.');
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  // Nettoyage léger du contraste et passage en niveaux de gris pour les photos prises au bar.
  const imageData = context.getImageData(0, 0, width, height);
  const histogram = new Uint32Array(256);
  const luminance = new Uint8Array(width * height);
  let min = 255; let max = 0;
  for (let i = 0, pixel = 0; i < imageData.data.length; i += 4, pixel += 1) {
    const value = Math.round(0.299 * imageData.data[i] + 0.587 * imageData.data[i + 1] + 0.114 * imageData.data[i + 2]);
    luminance[pixel] = value; histogram[value] += 1; min = Math.min(min, value); max = Math.max(max, value);
  }
  let sum = 0;
  for (let i = 0; i < 256; i += 1) sum += i * histogram[i];
  let sumBackground = 0; let weightBackground = 0; let threshold = 150; let bestVariance = 0;
  const total = width * height;
  for (let i = 0; i < 256; i += 1) {
    weightBackground += histogram[i];
    if (!weightBackground) continue;
    const weightForeground = total - weightBackground;
    if (!weightForeground) break;
    sumBackground += i * histogram[i];
    const meanBackground = sumBackground / weightBackground;
    const meanForeground = (sum - sumBackground) / weightForeground;
    const variance = weightBackground * weightForeground * (meanBackground - meanForeground) ** 2;
    if (variance > bestVariance) { bestVariance = variance; threshold = i; }
  }
  const contrast = Math.max(1, max - min);
  const thresholdCanvas = document.createElement('canvas');
  thresholdCanvas.width = width; thresholdCanvas.height = height;
  const thresholdContext = thresholdCanvas.getContext('2d');
  if (!thresholdContext) return [grayscale];
  const binary = thresholdContext.createImageData(width, height);
  for (let i = 0, pixel = 0; i < imageData.data.length; i += 4, pixel += 1) {
    const normalized = Math.max(0, Math.min(255, Math.round(((luminance[pixel] - min) / contrast) * 255)));
    imageData.data[i] = normalized; imageData.data[i + 1] = normalized; imageData.data[i + 2] = normalized;
    const color = luminance[pixel] > threshold ? 255 : 0;
    binary.data[i] = color; binary.data[i + 1] = color; binary.data[i + 2] = color; binary.data[i + 3] = 255;
  }
  context.putImageData(imageData, 0, 0);
  thresholdContext.putImageData(binary, 0, 0);
  return [grayscale, thresholdCanvas];
};

let workerPromise: ReturnType<typeof createWorker> | null = null;
let activeProgress: ((percent: number, label: string) => void) | undefined;

export async function recognizeDocument(file: File, onProgress?: (percent: number, label: string) => void): Promise<OcrResult> {
  activeProgress = onProgress;
  workerPromise ||= createWorker('fra', OEM.LSTM_ONLY, {
    workerPath: OCR_WORKER,
    corePath: OCR_CORE,
    langPath: OCR_LANG,
    gzip: true,
    workerBlobURL: false,
    logger: message => activeProgress?.(Math.round(message.progress * 100), message.status)
  });
  let worker: Awaited<ReturnType<typeof createWorker>>;
  try {
    worker = await workerPromise;
  } catch (error) {
    workerPromise = null;
    activeProgress = undefined;
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Le moteur OCR n’a pas pu démarrer. Vérifiez la connexion et rechargez la page. Détail : ${detail}`);
  }
  try {
    let text = '';
    let confidenceSum = 0;
    let confidenceCount = 0;
    let truncated = false;
    if (file.type === 'application/pdf') {
      const pdf = await getDocument({ data: await file.arrayBuffer() }).promise;
      const pageCount = Math.min(pdf.numPages, MAX_PDF_PAGES);
      truncated = pdf.numPages > MAX_PDF_PAGES;
      for (let pageNo = 1; pageNo <= pageCount; pageNo += 1) {
        onProgress?.(Math.round(((pageNo - 1) / pageCount) * 100), `Lecture de la page ${pageNo}/${pageCount}`);
        const page = await pdf.getPage(pageNo);
        const baseViewport = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(2, 2400 / Math.max(baseViewport.width, baseViewport.height)) });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext('2d');
        if (!context) continue;
        await page.render({ canvasContext: context, viewport }).promise;
        const result = await worker.recognize(canvas);
        text += `\n--- Page ${pageNo} ---\n${result.data.text}`;
        confidenceSum += result.data.confidence;
        confidenceCount += 1;
        page.cleanup();
        canvas.width = 0; canvas.height = 0;
      }
      await pdf.destroy();
    } else {
      // PSM 11 traite mieux les notes/formulaires où le texte est dispersé.
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
      const variants = await prepareImageVariants(file);
      let best: { text: string; confidence: number } | null = null;
      for (let index = 0; index < variants.length; index += 1) {
        onProgress?.(Math.round((index / variants.length) * 100), index === 0 ? 'Lecture image et renforcement du contraste' : 'Nouvel essai sur image noir et blanc');
        const result = await worker.recognize(variants[index]);
        const candidate = { text: result.data.text, confidence: result.data.confidence };
        if (!best || candidate.confidence > best.confidence || (candidate.confidence === best.confidence && candidate.text.length > best.text.length)) best = candidate;
        variants[index].width = 0; variants[index].height = 0;
      }
      text = best?.text || '';
      confidenceSum = best?.confidence || 0;
      confidenceCount = best ? 1 : 0;
    }
    return {
      text: text.trim(),
      confidence: confidenceCount ? Math.round(confidenceSum / confidenceCount) : 0,
      kind: detectDocumentKind(text, file.name),
      fields: extractFields(text),
      truncated
    };
  } catch (error) {
    await worker.terminate().catch(() => undefined);
    workerPromise = null;
    throw error;
  } finally {
    activeProgress = undefined;
  }
}
