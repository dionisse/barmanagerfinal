export type DocKind = 'Facture de vente' | "Facture d'achat" | 'Dépense' | 'Note de frais' | 'Bon de livraison' | 'Avoir' | 'Reçu' | 'Autre document';
export type DocStatus = 'À vérifier' | 'Validé' | 'Rejeté';
export type DocumentLine = { description: string; quantity: string; unitPrice: string };
export type DocumentRecord = {
  id: string; name: string; mime: string; size: number; uploadedAt: string; expiresAt: string; uploader: string;
  kind: DocKind; status: DocStatus; supplier: string; number: string; date: string;
  subtotal: string; tax: string; total: string; currency: string; payment: string; paymentTerms: string;
  lineItems: DocumentLine[]; comments: string; confidence: number; ocrText: string; ocrError: string; recognizedFields: string[];
  audit: { action: string; by: string; at: string }[];
};
