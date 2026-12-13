import { storageService } from './storageService';
import { DocumentRecord } from '../types/document';

export const DOCUMENT_RETENTION_DAYS = 30;
const CACHE_BASE = 'ahandjo-document-archive-v1';
const RECORDS_KEY = 'business_documents_metadata';

class DocumentStorageService {
  private cleanupTimer: number | null = null;
  private get scope() { return storageService.getUserLotId() || 'owner'; }
  private get cacheName() { return `${CACHE_BASE}-${this.scope}`; }
  private requestFor(id: string) {
    const url = new URL(`/__ahandjo_local_documents__/${encodeURIComponent(id)}`, window.location.origin);
    return new Request(url.toString());
  }

  async loadRecords(): Promise<DocumentRecord[]> {
    const records = storageService.getJSON<DocumentRecord[]>(RECORDS_KEY, []);
    const valid = records.filter(record => new Date(record.expiresAt).getTime() > Date.now());
    if (valid.length !== records.length) {
      const keep = new Set(valid.map(record => record.id));
      await this.deleteFiles(records.filter(record => !keep.has(record.id)).map(record => record.id));
      this.saveRecords(valid);
    }
    return valid;
  }

  saveRecords(records: DocumentRecord[]): void {
    storageService.setJSON(RECORDS_KEY, records);
  }

  async saveFile(id: string, file: Blob): Promise<void> {
    if (!('caches' in window)) throw new Error('Le stockage temporaire des fichiers n’est pas pris en charge par ce navigateur.');
    const cache = await window.caches.open(this.cacheName);
    await cache.put(this.requestFor(id), new Response(file, { headers: { 'Content-Type': file.type || 'application/octet-stream' } }));
  }

  async loadFile(id: string): Promise<Blob | null> {
    if (!('caches' in window)) return null;
    const cache = await window.caches.open(this.cacheName);
    const response = await cache.match(this.requestFor(id));
    return response ? response.blob() : null;
  }

  async deleteFiles(ids: string[]): Promise<void> {
    if (!('caches' in window) || ids.length === 0) return;
    const cache = await window.caches.open(this.cacheName);
    await Promise.all(ids.map(id => cache.delete(this.requestFor(id))));
  }

  startCleanup(): void {
    if (this.cleanupTimer !== null || typeof window === 'undefined') return;
    void this.cleanupExpired();
    this.cleanupTimer = window.setInterval(() => { void this.cleanupExpired(); }, 60 * 60 * 1000);
  }

  async cleanupExpired(): Promise<void> {
    const records = storageService.getJSON<DocumentRecord[]>(RECORDS_KEY, []);
    const expired = records.filter(record => new Date(record.expiresAt).getTime() <= Date.now());
    if (expired.length) {
      await this.deleteFiles(expired.map(record => record.id));
      this.saveRecords(records.filter(record => !expired.some(item => item.id === record.id)));
    }
  }
}

export const documentStorageService = new DocumentStorageService();
