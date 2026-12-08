# Sauvegardes du Catalogue SDV

## Comment ça marche

- Chaque **dimanche vers 2 h**, GitHub fait une copie complète de la base Supabase :
  chants, moments, célébrations, modèles, réglages du groupe, propositions,
  comptes, et toutes les images (logo, images de fête).
- La copie est **chiffrée** avec la phrase secrète `SAUVEGARDE_PHRASE` avant d'être rangée.
  Sans cette phrase, le fichier est illisible : il peut donc rester sur GitHub sans risque.
- Chaque sauvegarde est gardée **90 jours**, puis effacée automatiquement.

⚠️ **Notez la phrase secrète dans un endroit sûr** (carnet, gestionnaire de mots de passe).
Si elle est perdue, les sauvegardes ne pourront plus jamais être ouvertes.

## Vérifier que les sauvegardes se font

1. Sur GitHub, ouvrez le dépôt `catalogue-sdv`, onglet **Actions**.
2. À gauche, cliquez **Sauvegarde de la base**.
3. Chaque dimanche doit apparaître une ligne avec une coche verte ✅.
   Une croix rouge ❌ signale un problème : GitHub vous envoie aussi un courriel.

Pour lancer une sauvegarde tout de suite : même page, bouton **Run workflow**.

## Récupérer une sauvegarde

1. Onglet **Actions** → **Sauvegarde de la base** → cliquez sur la sauvegarde voulue.
2. En bas de la page, partie **Artifacts**, cliquez `sauvegarde-AAAA-MM-JJ` : un fichier `.zip` se télécharge.
3. Décompressez-le : il contient `sauvegarde-AAAA-MM-JJ.tar.gz.gpg`.
4. Ouvrez **Git Bash** dans ce dossier (clic droit → *Open Git Bash here*) et tapez :

   ```bash
   gpg --output sauvegarde.tar.gz --decrypt sauvegarde-AAAA-MM-JJ.tar.gz.gpg
   tar -xzf sauvegarde.tar.gz
   ```

   La phrase secrète est demandée. Vous obtenez un dossier `sauvegarde` avec :
   - `base.sql` : la structure et toutes les données du site ;
   - `comptes.sql` : les comptes (adresses et mots de passe chiffrés) ;
   - `images/` : le logo et les images de fête ;
   - `liste-images.txt` : la liste des images.

## Restaurer (en cas de gros problème)

La restauration remplace les données : ne la faites pas seul la première fois,
demandez de l'aide (ou à Claude Code) en ayant le dossier `sauvegarde` sous la main.
Les grandes étapes :

1. Dans Supabase, ouvrir un projet (l'actuel ou un nouveau, région Europe).
2. Recharger `base.sql` avec l'outil `psql` et la chaîne de connexion du projet.
3. Recharger `comptes.sql` si les comptes ont été perdus.
4. Remettre les fichiers du dossier `images/` dans le stockage `images` (mêmes noms de dossiers).
5. Si c'est un nouveau projet : mettre à jour l'adresse et la clé publique
   dans les variables du dépôt GitHub, puis relancer la publication du site.
