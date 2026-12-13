import React, { useEffect } from 'react';
import { X, Scale, Building2, ExternalLink } from 'lucide-react';

export type LegalDocumentKind = 'mentions' | 'cgu';

interface LegalDocumentsProps {
  page: LegalDocumentKind;
  onChangePage: (page: LegalDocumentKind) => void;
  onClose: () => void;
}

const LegalDocuments: React.FC<LegalDocumentsProps> = ({ page, onChangePage, onClose }) => {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const isTerms = page === 'cgu';
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-espresso-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="legal-title" className="flex max-h-[96vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-cream-50 shadow-2xl sm:max-h-[90vh] sm:rounded-3xl">
        <div className="kente-strip h-1 shrink-0" />
        <header className="flex items-start justify-between gap-4 border-b border-espresso-900/10 px-5 py-4 sm:px-8 sm:py-5">
          <div>
            <p className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.18em] text-clay-600"><Scale className="h-3.5 w-3.5"/>Informations juridiques</p>
            <h2 id="legal-title" className="font-display text-2xl font-semibold text-espresso-900 sm:text-3xl">{isTerms ? 'Conditions générales d’utilisation' : 'Mentions légales'}</h2>
            <p className="mt-1 text-xs text-espresso-500">AHANDJO · Version du 13 décembre 2026</p>
          </div>
          <button onClick={onClose} aria-label="Fermer" className="rounded-xl p-2 text-espresso-500 transition hover:bg-espresso-900/5 hover:text-espresso-900"><X className="h-5 w-5"/></button>
        </header>
        <nav aria-label="Documents juridiques" className="flex gap-2 border-b border-espresso-900/10 px-5 py-3 sm:px-8">
          <button onClick={() => onChangePage('mentions')} className={`rounded-full px-4 py-2 text-xs font-bold transition ${!isTerms ? 'bg-espresso-900 text-cream-50' : 'bg-espresso-900/5 text-espresso-600 hover:bg-espresso-900/10'}`}>Mentions légales</button>
          <button onClick={() => onChangePage('cgu')} className={`rounded-full px-4 py-2 text-xs font-bold transition ${isTerms ? 'bg-espresso-900 text-cream-50' : 'bg-espresso-900/5 text-espresso-600 hover:bg-espresso-900/10'}`}>Conditions d’utilisation</button>
        </nav>
        <div className="overflow-y-auto px-5 py-6 text-sm leading-7 text-espresso-700 sm:px-8 sm:py-8">
          {!isTerms ? (
            <div className="space-y-7">
              <div className="rounded-2xl border border-gold-300/70 bg-gold-100/60 p-4 text-xs leading-5 text-espresso-700">
                <strong>Projet de mentions légales.</strong> Les informations de l’éditeur fournies par GOBEX sont reprises ci-dessous. Les éléments explicitement signalés comme à confirmer doivent être complétés avant publication définitive.
              </div>
              <section>
                <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-espresso-900"><Building2 className="h-4 w-4 text-clay-600"/>Éditeur et propriétaire du site</h3>
                <p><strong>Ets Godwin Business Expertise (GOBEX)</strong></p>
                <ul className="mt-2 space-y-1">
                  <li><strong>RCCM :</strong> RB/ABC/15 A 3265 du 13/11/2015</li>
                  <li><strong>IFU :</strong> 1201502844807</li>
                  <li><strong>Adresse :</strong> Rue Maria Gleta, Rond-Point Abomey-Calavi, Bénin</li>
                  <li><strong>Téléphone :</strong> <a className="font-semibold text-clay-700 underline underline-offset-2" href="tel:+22997739046">(00229) 97 739 046</a></li>
                  <li><strong>Courriel :</strong> <a className="font-semibold text-clay-700 underline underline-offset-2" href="mailto:godwinexpertise@gmail.com">godwinexpertise@gmail.com</a></li>
                  <li><strong>Site :</strong> {typeof window !== 'undefined' ? window.location.origin : 'AHANDJO'}</li>
                </ul>
                <p className="mt-3">GOBEX est propriétaire du site et en est également le concepteur.</p>
              </section>
              <section>
                <h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">Direction de la publication</h3>
                <p>La personne physique responsable de la publication n’a pas encore été communiquée par l’éditeur et doit être renseignée avant publication définitive.</p>
              </section>
              <section>
                <h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">Hébergement</h3>
                <p>Le site est déployé sur l’infrastructure Vercel. La dénomination légale complète, l’adresse et les coordonnées de l’hébergeur doivent être confirmées par GOBEX dans le cadre de la publication officielle de ces mentions.</p>
              </section>
              <section>
                <h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">Propriété intellectuelle</h3>
                <p>Les éléments du site et du logiciel AHANDJO (notamment leurs textes, interfaces, éléments graphiques et logiciels), lorsqu’ils sont la propriété de GOBEX, sont protégés par les règles applicables de propriété intellectuelle. Toute reproduction ou réutilisation non autorisée est interdite, sous réserve des exceptions prévues par la loi et des droits des tiers.</p>
              </section>
              <section>
                <h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">Données personnelles et traceurs</h3>
                <p>Le fonctionnement de certains services peut nécessiter le traitement de données de compte et de gestion. Les finalités, bases légales, destinataires, durées de conservation, droits des personnes et modalités de contact doivent être détaillés dans une politique de confidentialité dédiée. Les informations sur les traceurs et le stockage local du navigateur doivent également être précisées selon les outils effectivement utilisés.</p>
              </section>
              <section>
                <h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">Nous contacter</h3>
                <p>Pour toute question concernant le site, contactez GOBEX à <a className="font-semibold text-clay-700 underline underline-offset-2" href="mailto:godwinexpertise@gmail.com">godwinexpertise@gmail.com</a> ou au <a className="font-semibold text-clay-700 underline underline-offset-2" href="tel:+22997739046">(00229) 97 739 046</a>.</p>
              </section>
              <p className="border-t border-espresso-900/10 pt-4 text-xs text-espresso-500">Dernière mise à jour : 13 décembre 2026.</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="rounded-2xl border border-gold-300/70 bg-gold-100/60 p-4 text-xs leading-5 text-espresso-700"><strong>Projet de CGU à valider par GOBEX.</strong> Les modalités commerciales (prix, renouvellement, remboursement et résiliation) doivent correspondre exactement aux offres et pratiques réelles avant mise en vigueur.</div>
              <section><h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">1. Objet et acceptation</h3><p>Les présentes conditions régissent l’accès et l’utilisation du site AHANDJO et de ses fonctionnalités de gestion destinées notamment aux bars, maquis et établissements de restauration. En créant un compte ou en utilisant le service, l’utilisateur reconnaît en avoir pris connaissance. Si ces conditions ne lui conviennent pas, il doit s’abstenir d’utiliser le service.</p></section>
              <section><h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">2. Éditeur et contact</h3><p>Le service est édité et conçu par Ets Godwin Business Expertise (GOBEX), Rue Maria Gleta, Rond-Point Abomey-Calavi, Bénin. Contact : <a className="font-semibold text-clay-700 underline underline-offset-2" href="mailto:godwinexpertise@gmail.com">godwinexpertise@gmail.com</a> · <a className="font-semibold text-clay-700 underline underline-offset-2" href="tel:+22997739046">(00229) 97 739 046</a>.</p></section>
              <section><h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">3. Création et sécurité du compte</h3><p>L’utilisateur s’engage à fournir des informations exactes, à maintenir ses coordonnées à jour, à préserver la confidentialité de ses identifiants et à signaler sans délai tout accès non autorisé. Il est responsable des opérations effectuées depuis son compte, sauf disposition légale contraire ou faute imputable à GOBEX.</p></section>
              <section><h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">4. Utilisation du service</h3><p>L’utilisateur reste responsable de la licéité, de l’exactitude et de la sauvegarde des informations qu’il saisit ou importe, ainsi que des décisions commerciales, fiscales, sociales et comptables prises à partir des données ou rapports du logiciel. Les résultats et calculs doivent être vérifiés par l’utilisateur ou son conseil professionnel. Le service ne remplace pas un conseil comptable, fiscal ou juridique.</p><p className="mt-2">Il est interdit d’utiliser le service à des fins illicites, de tenter d’en compromettre la sécurité, d’en perturber le fonctionnement ou d’accéder aux données d’un autre utilisateur.</p></section>
              <section><h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">5. Essai, abonnements et paiements</h3><p>Le site propose actuellement une période d’essai annoncée de 7 jours ainsi que des licences ou offres payantes. Le prix, la durée, les fonctionnalités incluses et les modalités de paiement applicables sont ceux présentés à l’utilisateur avant sa commande. Le paiement peut être traité par le prestataire indiqué lors du parcours de paiement. Les conditions de renouvellement, de suspension, de résiliation et de remboursement doivent être vérifiées et complétées par GOBEX pour chaque offre avant publication définitive.</p></section>
              <section><h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">6. Documents et données de l’utilisateur</h3><p>L’utilisateur conserve ses droits sur les données et documents qu’il importe. Il lui appartient de disposer des droits et autorisations nécessaires pour leur utilisation. Les documents traités par le module documentaire sont conservés temporairement dans le navigateur utilisé, pour la durée annoncée dans l’interface, et peuvent être supprimés plus tôt par le navigateur ou l’utilisateur. Les règles complètes relatives aux données personnelles, à la synchronisation, aux sauvegardes et à la suppression des autres données doivent être décrites dans la politique de confidentialité du service.</p></section>
              <section><h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">7. Disponibilité et évolution</h3><p>GOBEX s’efforce de maintenir le service accessible et de corriger les anomalies signalées. Des interruptions peuvent survenir notamment pour maintenance, mise à jour, panne réseau ou événement échappant au contrôle raisonnable de GOBEX. Les fonctionnalités peuvent évoluer ; toute modification importante des présentes conditions devra être portée à la connaissance des utilisateurs.</p></section>
              <section><h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">8. Propriété intellectuelle</h3><p>Le site, le logiciel AHANDJO et leurs éléments sont protégés par les règles applicables de propriété intellectuelle. L’accès au service confère à l’utilisateur un droit d’utilisation personnel, non exclusif et limité à la durée de son accès. Il ne transfère aucun droit de propriété sur le logiciel ou les éléments de GOBEX.</p></section>
              <section><h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">9. Responsabilité</h3><p>L’utilisateur doit contrôler les informations saisies, importées ou extraites automatiquement, notamment par OCR. Dans les limites permises par la loi, GOBEX ne garantit pas l’absence d’erreurs dans les données fournies par l’utilisateur ou générées automatiquement, ni une disponibilité continue du service. Aucune stipulation des présentes ne limite les droits auxquels l’utilisateur ne peut renoncer en vertu de la loi applicable.</p></section>
              <section><h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">10. Suspension et fin d’utilisation</h3><p>L’utilisateur peut cesser d’utiliser le service. GOBEX peut restreindre ou suspendre l’accès en cas d’utilisation manifestement illicite, de risque de sécurité ou de non-respect des conditions, dans le respect des règles applicables et, lorsque cela est possible, après information de l’utilisateur. Les modalités de suppression ou d’export des données à la fin d’un abonnement doivent être précisées dans les conditions commerciales et la politique de confidentialité.</p></section>
              <section><h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">11. Droit applicable et règlement des différends</h3><p>Les présentes conditions sont soumises au droit applicable en République du Bénin, sous réserve des règles impératives applicables. En cas de difficulté, les parties sont invitées à rechercher une solution amiable avant de saisir les juridictions compétentes.</p></section>
              <section><h3 className="mb-2 font-display text-lg font-semibold text-espresso-900">12. Contact et mise à jour</h3><p>Les questions relatives aux présentes conditions peuvent être adressées à <a className="font-semibold text-clay-700 underline underline-offset-2" href="mailto:godwinexpertise@gmail.com">godwinexpertise@gmail.com</a>. Version du 13 décembre 2026.</p></section>
            </div>
          )}
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-espresso-900/10 bg-white px-5 py-3 text-[11px] text-espresso-500 sm:px-8">
          <span>Document informatif — à faire vérifier par un professionnel du droit avant publication définitive.</span>
          <a href="mailto:godwinexpertise@gmail.com" className="inline-flex items-center gap-1 font-semibold text-clay-700">Contacter GOBEX <ExternalLink className="h-3 w-3"/></a>
        </footer>
      </section>
    </div>
  );
};

export default LegalDocuments;
