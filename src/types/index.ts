export type UserType = 'Gestionnaire' | 'Employé' | 'Propriétaire';

export interface UserLot {
  id: string;
  gestionnaire: {
    username: string;
    password: string;
  };
  employe: {
    username: string;
    password: string;
  };
  dateCreation: string;
  status: 'active' | 'suspended';
  // Informations du bar (nouveau système d'inscription)
  barName?: string;
  barAddress?: string;
  managerFullName?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  isTrial?: boolean;
  trialEndsAt?: string;
  registrationStatus?: 'pending' | 'verified' | 'active' | 'suspended';
}

export interface BarProfile {
  id: string;
  userLotId: string;
  barName: string;
  barAddress: string;
  managerFullName: string;
  phone: string;
  whatsapp: string;
  email: string;
  username: string;
  dateCreation: string;
  isTrial: boolean;
  trialEndsAt: string;
  registrationStatus: 'pending' | 'verified' | 'active' | 'suspended';
  verifiedAt?: string;
}

export interface License {
  id: string;
  type: 'Kpêvi' | 'Kléoun' | 'Agbon' | 'Baba' | 'Essai';
  duree: number;
  prix: number;
  dateDebut: string;
  dateFin: string;
  cle: string;
  active: boolean;
  userLotId?: string;
  userLot?: UserLot;
  isTrial?: boolean;
}

export interface RegistrationData {
  barName: string;
  barAddress: string;
  managerFullName: string;
  phone: string;
  whatsapp: string;
  email: string;
  username: string;
  password: string;
  confirmPassword: string;
}

export interface VerificationCode {
  id: string;
  identifier: string; // phone, whatsapp or email
  code: string;
  type: 'whatsapp' | 'email' | 'phone';
  expiresAt: string;
  attempts: number;
  verified: boolean;
  createdAt: string;
}

export interface LoginAttempt {
  id?: string;
  username: string;
  attempts: number;
  lastAttempt: string;
  lockedUntil?: string;
  lockCount: number;
}

export interface PasswordResetToken {
  id: string;
  identifier: string; // username, email, phone, whatsapp
  token: string;
  code: string;
  expiresAt: string;
  used: boolean;
  createdAt: string;
}

/** Offre commerciale d'abonnement AHANDJO (source unique de vérité des tarifs) */
export interface LicensePlan {
  key: 'Kpêvi' | 'Kléoun' | 'Agbon' | 'Baba';
  libelle: string;
  duree: number; // en mois
  prix: number;  // en FCFA
  description: string;
  couleur: string; // classes tailwind pour l'accent de la carte
  economie?: string; // badge d'économie vs mensuel
}

/** Statut calculé d'une licence (centralisé pour UI, notifications et accès) */
export interface LicenseStatusInfo {
  status: 'active' | 'warning' | 'expired';
  daysRemaining: number;
  /** Jalon de notification atteint : 7, 3 ou 0 (jour d'expiration) */
  milestone: 7 | 3 | 0 | null;
}

/** Paiement FEDAPAY d'une licence (audit + idempotence du renouvellement automatique) */
export interface LicensePayment {
  id?: string;
  fedapayTransactionId: string;
  userLotId: string;
  licenseType: LicensePlan['key'];
  duree: number;
  montant: number;
  status: 'pending' | 'completed' | 'failed' | 'canceled';
  payerUsername: string;
  createdAt: string;
  completedAt?: string;
}

/** Offre commerciale d'abonnement AHANDJO (source unique de vérité des tarifs) */
export interface LicensePlan {
  key: 'Kpêvi' | 'Kléoun' | 'Agbon' | 'Baba';
  libelle: string;
  duree: number; // en mois
  prix: number;  // en FCFA
  description: string;
  couleur: string; // classes tailwind pour l'accent de la carte
  economie?: string; // badge d'économie vs mensuel
}

/** Statut calculé d'une licence (centralisé pour UI, notifications et accès) */
export interface LicenseStatusInfo {
  status: 'active' | 'warning' | 'expired';
  daysRemaining: number;
  /** Jalon de notification atteint : 7, 3 ou 0 (jour d'expiration) */
  milestone: 7 | 3 | 0 | null;
}

/** Paiement FEDAPAY d'une licence (audit + idempotence du renouvellement automatique) */
export interface LicensePayment {
  id?: string;
  fedapayTransactionId: string;
  userLotId: string;
  licenseType: LicensePlan['key'];
  duree: number;
  montant: number;
  status: 'pending' | 'completed' | 'failed' | 'canceled';
  payerUsername: string;
  createdAt: string;
  completedAt?: string;
}

export interface User {
  id: string;
  username: string;
  type: UserType;
  dateCreation: string;
  license?: License;
  userLotId?: string;
}

export interface Product {
  id: string;
  nom: string;
  prixAchat: number;
  prixVente: number;
  categorie: string;
  stockActuel: number;
  seuilAlerte?: number;
}

export interface Purchase {
  id: string;
  dateAchat: string;
  fournisseur: string;
  produitId: string;
  produitNom: string;
  quantite: number;
  prixUnitaire: number;
  total: number;
}

export interface MultiPurchase {
  id: string;
  dateAchat: string;
  fournisseur: string;
  items: PurchaseItem[];
  totalGeneral: number;
  numeroCommande: string;
}

export interface PurchaseItem {
  produitId: string;
  produitNom: string;
  quantite: number;
  prixUnitaire: number;
  total: number;
}

export interface Sale {
  id: string;
  dateVente: string;
  client: string;
  produitId: string;
  produitNom: string;
  quantite: number;
  prixUnitaire: number;
  total: number;
  numeroFacture: string;
  emecefCode?: string;
  emecefStatus?: 'pending' | 'success' | 'error';
  emecefError?: string;
}

export interface Waitress {
  id: string;
  name: string;
  active: boolean;
  createdAt: string;
}

export interface QuickSaleLine {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

/** One quick hand-off order. The cashier records it; stock is decremented immediately. */
export interface QuickSale {
  id: string;
  waitressId: string;
  waitressName: string;
  date: string;
  createdAt: string;
  cashier: string;
  items: QuickSaleLine[];
  total: number;
  note?: string;
}

export interface QuickReturn {
  id: string;
  saleId: string;
  waitressId: string;
  waitressName: string;
  date: string;
  createdAt: string;
  cashier: string;
  items: QuickSaleLine[];
  total: number;
  note?: string;
}

export interface WaitressClosingLine {
  productId: string;
  productName: string;
  issuedQuantity: number;
  returnedQuantity: number;
  soldQuantity: number;
  unitPrice: number;
  total: number;
}

export interface WaitressClosing {
  id: string;
  waitressId: string;
  waitressName: string;
  date: string;
  closedAt: string;
  closedBy: string;
  lines: WaitressClosingLine[];
  issuedQuantity: number;
  returnedQuantity: number;
  soldQuantity: number;
  expectedAmount: number;
  cashReceived: number;
  shortageAmount: number;
  shortageValidated: boolean;
  notes?: string;
}

export interface SalaryAdvanceDeduction {
  id: string;
  date: string;
  payrollPeriod: string;
  amount: number;
  recordedBy: string;
  note?: string;
}

export interface SalaryAdvance {
  id: string;
  waitressId: string;
  waitressName: string;
  kind: 'shortage' | 'salary_advance';
  amount: number;
  createdAt: string;
  createdBy: string;
  status: 'pending' | 'approved' | 'rejected';
  approvedAt?: string;
  approvedBy?: string;
  closingId?: string;
  note?: string;
  deductions: SalaryAdvanceDeduction[];
}

/** Staff member used for simple employee and payroll tracking. */
export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  position: string;
  idNumber?: string;
  contractStart: string;
  contractEnd?: string;
  monthlySalary: number;
  active: boolean;
  waitressId?: string;
  createdAt: string;
}

/** Validated employee adjustment allocated to a payroll period. */
export interface EmployeePayrollEntry {
  id: string;
  employeeId: string;
  employeeName: string;
  kind: 'advance' | 'debt' | 'shortage' | 'sanction' | 'bonus';
  date: string;
  payrollPeriod: string;
  amount: number;
  description: string;
  createdBy: string;
  validated: true;
}

export interface Packaging {
  id: string;
  nom: string;
  type: string;
  stockActuel: number;
  prixUnitaire: number;
  seuilAlerte?: number;
}

export interface PackagingPurchase {
  id: string;
  dateAchat: string;
  fournisseur: string;
  packagingId: string;
  packagingNom: string;
  quantite: number;
  prixUnitaire: number;
  total: number;
}

export interface Expense {
  id: string;
  date: string;
  description: string;
  montant: number;
  categorie: string;
  destinataire: string;
  type: 'Dépense' | 'Charge';
}

export interface Versement {
  id: string;
  date: string;
  nomCaissier: string;
  montant: number;
}

export interface LicenseSettings {
  Kpêvi: { duree: 1; prix: 15000 };
  Kléoun: { duree: 3; prix: 40000 };
  Agbon: { duree: 6; prix: 70000 };
  Baba: { duree: 12; prix: 120000 };
}

export interface DashboardStats {
  ventesJour: number;
  stockTotal: number;
  beneficeNet: number;
  roi: number;
}

export interface InventoryRecord {
  id: string;
  date: string;
  produitId: string;
  produitNom: string;
  stockTheorique: number;
  stockReel: number;
  avaries: number;
  stockVendu: number; // Peut être calculé ou saisi manuellement
  coutVente: number;
  observations: string;
}

export interface Settings {
  entreprise: {
    nom: string;
    adresse: string;
    telephone: string;
    email: string;
  };
  fiscalite: {
    nif: string;
    rccm: string;
    adresseFiscale: string;
    activitePrincipale: string;
    regimeFiscal: string;
    centreImpot: string;
    emecefApiUrl: string;
    emecefEnabled: boolean;
  };
  facturation: {
    prefixeFacture: string;
    tva: number;
    mentionsLegales: string;
  };
  notifications: {
    stockFaible: boolean;
    licenceExpiration: boolean;
    rapportsAutomatiques: boolean;
  };
  sauvegarde: {
    automatique: boolean;
    frequence: string;
  };
}

export interface StockSalesCalculation {
  id: string;
  date: string;
  periodStart: string;
  periodEnd: string;
  productId: string;
  productName: string;
  initialStock: number;
  finalStock: number;
  stockEntry: number;
  damaged: number;
  broken: number;
  leaking: number;
  quantitySold: number;
  notes: string;
  createdAt: string;
  createdBy: string;
}

export interface Client {
  id: string;
  nom: string;
  telephone: string;
  adresse: string;
  soldeDette: number;
  notes: string;
  dateCreation: string;
}

export interface Supplier {
  id: string;
  nom: string;
  telephone: string;
  adresse: string;
  contactPersonne: string;
  notes: string;
  dateCreation: string;
}