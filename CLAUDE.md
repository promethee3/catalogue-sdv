# Catalogue SDV — instructions pour Claude Code

## Le projet

Site web « Catalogue SDV » pour le chœur gospel SDV Souffle De Vie (Burkina Faso) :
un répertoire en ligne des chants liturgiques du groupe, et un générateur de feuillets de messe.

Le cahier des charges complet est dans `cahier-des-charges-catalogue-sdv.md`.
C'est la référence pour toutes les décisions : lis-le avant de commencer chaque étape.

## Le matériel dans ce dossier

- Le logo SDV.
- Deux feuilles de chants existantes (une en Word, une en PDF). Elles servent :
  - de modèle pour la mise en page du feuillet (livret de 4 pages) ;
  - de source pour les premiers chants à importer.
- Le texte de la prière et les contacts de la chorale.
- Des images de fête.

## Choix déjà faits (ne pas les remettre en question sans me demander)

- Site statique publié sur GitHub Pages, depuis un dépôt public.
- Base de données et comptes : Supabase, offre gratuite. Le projet est déjà créé
  (région Europe, Data API activée, accès API et RLS activés automatiquement sur les nouvelles tables).
- PDF généré directement dans le navigateur, déjà dans l'ordre d'impression du livret.
- Format papier A4 par défaut, Lettre US en option.
- Les modifications des contributeurs passent par ma validation avant d'être visibles.
- Au démarrage, je suis le seul compte (administrateur).

## Comment travailler avec moi

- Je ne suis pas développeur. Explique en français simple, sans jargon,
  ce que tu fais et ce que j'ai à faire de mon côté.
- Avance une étape à la fois, dans l'ordre du plan ci-dessous.
- Avant chaque étape : présente ce que tu vas faire et attends mon accord.
- À la fin de chaque étape : dis-moi comment tester, attends que je valide,
  puis enregistre une version (commit) avec un message clair.
- Si une décision n'est pas couverte par le cahier des charges, pose-moi la question
  au lieu de choisir à ma place.
- Le rendu visuel compte beaucoup : interface soignée, inspirée du logo (bleu profond et or),
  agréable sur téléphone comme sur ordinateur.

## Sécurité

- Ne mets jamais de mot de passe ni la clé secrète Supabase (« service_role ») dans le code
  ou sur GitHub. Le site n'utilise que l'adresse du projet et la clé publique (anon).
- Les informations secrètes vont dans un fichier `.env` local, exclu de Git (`.gitignore`).
  Quand il en faut une, demande-moi de la coller moi-même dans ce fichier.
- La protection des données passe par les règles RLS de Supabase :
  chaque table doit avoir des règles d'accès explicites.

## Plan de développement

1. **Fondations** : structure du projet, dépôt GitHub, schéma de la base Supabase,
   règles d'accès (RLS), connexion.
2. **Répertoire** : liste des chants, filtres par catégorie, recherche, fiche chant,
   trois versions d'affichage (fidèles, groupe, instrumentistes).
3. **Espace contributeurs et administration** : formulaire de chant, validation des
   contributions, gestion des comptes, réglages du groupe (logo, contacts, prière),
   import des chants des deux feuilles existantes.
4. **Préparation d'une célébration** : calendrier avec remplissage automatique depuis l'AELF
   (zone Afrique), moments de la messe, mentions, modèles de célébration, historique.
5. **Feuillet PDF** : livret de 4 pages dans l'ordre d'impression, aperçu en direct,
   niveaux d'affichage par chant, ajustement automatique, version texte pour WhatsApp.
   → Première version utilisable par le groupe.
6. **Personnalisation visuelle** : thèmes par temps liturgique, bordures,
   bibliothèque d'images de fête, aperçu en noir et blanc.
7. **Tests en conditions réelles et mise en ligne** : GitHub Pages, réglages Supabase
   (adresse du site), sauvegarde automatique régulière de la base.

Plus tard : export Word (.docx), puis éventuellement l'ouverture à d'autres groupes.
