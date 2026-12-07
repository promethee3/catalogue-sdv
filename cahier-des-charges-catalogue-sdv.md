# Cahier des charges — Plateforme de répertoire de chants liturgiques

*Document de travail, à adapter librement au fil du projet.*

## 1. Contexte et objectifs

Le groupe catholique souhaite disposer d'un répertoire en ligne de chants (paroles, et informations techniques associées), consultable facilement, avec la possibilité de sélectionner des chants pour une messe ou une animation et d'en générer automatiquement un feuillet.

Objectifs principaux :

- Centraliser le répertoire existant (plus de 100 chants à terme) dans une base unique.
- Permettre une recherche rapide par catégorie liturgique ou par nom.
- Permettre à plusieurs personnes (3 à 5, non technophiles) de contribuer au répertoire sans compétence technique.
- Générer un feuillet de chants pour une célébration à partir d'une sélection.
- Proposer trois niveaux d'affichage selon le public (fidèles, groupe, instrumentistes).

Hors périmètre pour l'instant : commercialisation à d'autres paroisses (voir section 8, à garder en tête sans développer).

**Nom du site :** Catalogue SDV.

**Identité visuelle :** interface soignée et agréable, inspirée du logo Souffle De Vie (bleu profond et or), aussi confortable sur téléphone que sur ordinateur.

## 2. Utilisateurs et profils d'accès

| Profil | Accès | Besoins |
| --- | --- | --- |
| Fidèles | Lecture seule, feuillet distribué (PDF/impression) | Paroles seules, mise en page claire |
| Membres du groupe | Lecture du répertoire complet | Paroles + liens médias (partition, audio, vidéo) |
| Instrumentistes | Lecture du répertoire complet | Paroles + gamme/tonalité + rythme/tempo + liens médias |
| Contributeurs (3 à 5 personnes) | Connexion requise, ajout/édition de chants | Formulaire simple, sans manipulation de code |
| Administrateur (vous) | Accès complet | Gestion des comptes contributeurs, validation éventuelle du contenu |

Décision : les ajouts et modifications des contributeurs sont soumis à la validation de l'administrateur avant d'être visibles sur le site. L'administrateur, lui, publie directement.

## 3. Modèle de données — Fiche chant

Chaque chant est une fiche unique, source commune aux trois versions d'affichage.

| Champ | Type | Obligatoire | Remarques |
| --- | --- | --- | --- |
| Titre | Texte | Oui |   |
| Incipit / sous-titre | Texte | Non | Utile pour distinguer des chants aux titres proches |
| Catégorie(s) liturgique(s) | Liste à choix multiples | Oui | Ex. : entrée, kyrie, gloria, psaume, acclamation, offertoire, sanctus, agneau de Dieu, communion, action de grâce, envoi |
| Refrain | Texte long | Oui |   |
| Couplets | Texte long | Oui | Saisis séparément et numérotés, pour pouvoir n'en imprimer que certains |
| Tonalité habituelle | Texte court | Non | Ex. : Ré majeur |
| Tonalité alternative | Texte court | Non | Si parfois joué dans un autre ton |
| Rythme / tempo | Texte court | Non | Ex. : 4/4, environ 90 bpm |
| Style | Texte court | Non | Ex. : grégorien, Taizé, moderne |
| Connu de l'assemblée | Case à cocher | Non | Ces chants peuvent passer en « refrain seul » lors de l'ajustement automatique (voir 4.8) |
| Auteur / compositeur | Texte | Non |   |
| Lien partition (PDF) | URL | Non | Lien externe (site, Drive partagé) |
| Lien audio | URL | Non | Lien externe |
| Lien vidéo | URL | Non | Lien externe |
| Date d'ajout / modification | Automatique | Oui |   |

## 4. Fonctionnalités

### 4.1 Répertoire et recherche

- Affichage des chants au choix
- Liste de tous les chants, filtrable par catégorie liturgique (un ou plusieurs filtres combinables).
- Recherche texte sur le titre (et idéalement sur les paroles).
- Tri alphabétique par défaut.

### 4.2 Fiche détail d'un chant

- Affichage de tous les champs renseignés, selon le profil connecté (voir section 5).
- Liens cliquables vers partition / audio / vidéo quand ils existent.

### 4.3 Sélection et génération de feuillet

- Sélection de plusieurs chants (par exemple en cochant dans la liste) en vue d'une célébration.
- Pour générer le feuillet pour la messe, il y aura un formulaire où on peut citer les chants qu’il aura (s’il y aura Gloria ou pas par exemple et etc.) Et ensuite on pourra pour chaque chant sélectionner les chants correspondants.
- Génération d'un feuillet (PDF téléchargeable et imprimable, ou texte simple à envoyer à message) rassemblant les paroles des chants sélectionnés, dans l'ordre choisi.
- Le feuillet comporte, selon la version choisie à la génération : paroles seules (fidèles), paroles + liens médias (groupe), ou paroles + informations techniques + liens médias (instrumentistes).

### 4.4 Administration / contribution

- Connexion (identifiant / mot de passe) pour les contributeurs et l'administrateur.
- Formulaire simple d'ajout et de modification d'un chant, avec champs clairs (menus déroulants pour les catégories, zone de texte pour les paroles, champs de lien pour les médias).
- Gestion des comptes contributeurs par l'administrateur (ajout / suppression d'accès).
- Validation des contributions :
  - un chant ajouté ou modifié par un contributeur est enregistré « en attente » et n'apparaît pas sur le site ;
  - pendant qu'une modification attend, l'ancienne version du chant reste visible ;
  - l'administrateur voit la liste des éléments en attente, avec les changements mis en évidence, et peut publier ou refuser (avec un commentaire facultatif) ;
  - au démarrage, l'administrateur est le seul compte ; les contributeurs sont ajoutés plus tard.

### 4.5 Préparation d'une célébration : date, jour liturgique et lectures

- La personne choisit la date dans un calendrier, ainsi que le type de célébration (messe dominicale, messe anticipée du samedi soir, solennité, mariage, funérailles, animation…).
- Le système récupère automatiquement auprès de l'AELF (zone Afrique) :
  - le nom du jour liturgique (ex. « 32e dimanche du Temps Ordinaire, Année A ») ;
  - les références des lectures (1re lecture, psaume, 2e lecture, évangile) ;
  - le refrain du psaume, qui pré-remplit la rubrique Graduel.
- Messe anticipée du samedi soir : les lectures du dimanche suivant sont prises automatiquement.
- Tous les champs remplis automatiquement restent modifiables à la main (fête patronale ou diocésaine, mariage, funérailles, lectures choisies par le célébrant).
- Si le service AELF ne répond pas, la saisie manuelle reste possible sans blocage.

### 4.6 Choix des chants par moment de la messe

- Les moments de la messe sont proposés dans l'ordre liturgique : entrée, kyrie, gloria, graduel/psaume, acclamation, credo, prière universelle, quête, offertoire, sanctus, anamnèse, pater, agnus, communion, action de grâce, sortie.
- Pour chaque moment, trois possibilités :
  - un ou plusieurs chants choisis dans le répertoire (liste filtrée automatiquement sur la catégorie du moment) ;
  - une mention sans paroles : Récité, Proclamé, Psalmodié, Prêtre, ou un texte libre ;
  - moment absent : il n'apparaît pas sur le feuillet.
- Plusieurs chants possibles pour un même moment (ex. Communion 1, Communion 2), dans l'ordre choisi.
- Modèles de célébration (dimanche ordinaire, grande fête, mariage, funérailles…) qui pré-cochent les moments habituels ; la personne ajuste ensuite. Modèles créés et modifiés par l'administrateur.
- Historique des célébrations préparées, réutilisables comme point de départ pour une nouvelle.

### 4.7 Format livret et contenu fixe du feuillet

- Format : une feuille en paysage, imprimée recto-verso et pliée en deux, qui donne un livret de 4 pages. Format papier : A4 par défaut, Lettre US disponible en option.
- Le PDF est généré directement dans l'ordre d'impression : au recto, la page 4 à gauche et la page 1 à droite ; au verso, les pages 2 et 3. Il suffit d'imprimer en recto-verso (retournement sur le bord court) puis de plier, sans aucune retouche à la main.
- Page 1 : logo du groupe, nom du jour liturgique et date, références des lectures, puis début des chants à partir de l'entrée.
- Pages 2 et 3 : suite des chants, en continu sur deux colonnes.
- Page 4 (dos du livret) : prière (ex. prière jubilaire), message de fin (ex. « Bon dimanche à toutes et à tous ! »), contacts de la chorale.
- Paramètres du groupe, modifiables par l'administrateur sans toucher au code : nom du groupe, logo, contacts, prière et message de fin par défaut. Prière et message restent aussi modifiables pour une célébration précise.
- Mise en forme des chants reprise du modèle actuel : nom du moment en majuscules soulignées, mention (Récité, Proclamé…) à côté, refrain en gras précédé de « R/ », couplets numérotés.

### 4.8 Gestion du manque de place

- Pour chaque chant, un niveau d'affichage est choisi au moment de la préparation :
  - complet ;
  - refrain et couplets choisis (ex. couplets 1 et 2 seulement) ;
  - refrain seul ;
  - titre seul.
- Aperçu en direct du livret pendant la préparation, avec un indicateur de remplissage par page et une alerte en cas de dépassement (ex. « dépasse de 6 lignes en page 3 »).
- Bouton « Ajuster automatiquement », qui procède dans cet ordre :
  1. réduction légère de la police et des espacements, sans descendre sous une taille minimale lisible (réglable par l'administrateur) ;
  2. si cela ne suffit pas, passage en « refrain seul » des chants marqués « connu de l'assemblée » (voir section 3) ;
  3. la personne valide ou corrige le résultat avant de générer le feuillet.
- Page 4 : prière et message de fin raccourcissables ou masquables quand la place manque.
- Éviter autant que possible de couper un refrain entre deux colonnes ou deux pages.
- Option format 8 pages (deux feuilles imbriquées) pour les grandes fêtes (Noël, Pâques…).
- La version texte à envoyer par message n'a pas de contrainte de place : elle peut inclure tous les couplets.

### 4.9 Personnalisation visuelle : motifs, couleurs et images de fête

- Thèmes visuels prédéfinis, choisis au moment de la génération : style de bordure des panneaux (pointillés comme le modèle actuel, filet simple, frise décorative…), couleur et police des titres.
- Thème proposé automatiquement selon le temps liturgique, toujours modifiable : vert pour le Temps ordinaire, violet pour l'Avent et le Carême, blanc et or pour Noël et Pâques, rouge pour la Pentecôte et les martyrs.
- Petites images décoratives pour les fêtes (étoile ou crèche pour Noël, croix et lys pour Pâques, colombe pour la Pentecôte…), tirées d'une bibliothèque d'images du groupe.
- Placement des images sur des emplacements prévus (en-tête, à côté du titre du jour, coins, bas de colonne, page 4) plutôt qu'un placement libre, pour ne pas casser la mise en page.
- Les images peuvent aussi être placées automatiquement dans les espaces vides en bas de colonne : elles décorent sans prendre de place aux paroles.
- Aperçu en noir et blanc pour vérifier le rendu, les feuilles étant souvent photocopiées.
- Thèmes et bibliothèque d'images gérés par l'administrateur ; images libres de droits ou créées par le groupe.

### 4.10 Formats de sortie et retouches de dernière minute

- **PDF : format principal.** La mise en page est calculée par la plateforme, donc l'aperçu correspond exactement à l'impression, avec un rendu identique sur tous les appareils.
- **Texte simple** : pour l'envoi par message (WhatsApp, SMS), sans contrainte de place.
- **Retouches dans la plateforme**, sans passer par Word :
  - modifier le texte d'un chant pour cette célébration seulement, sans changer le répertoire ;
  - ajouter un bloc de texte libre (annonce, intention particulière…).
- **Export Word (.docx) en option**, à développer dans un second temps, une fois le PDF au point :
  - 4 pages dans l'ordre normal de lecture, avec l'option « Pli de livre » de Word déjà activée pour l'impression en livret ;
  - message d'avertissement : mise en page approximative (elle dépend de la version de Word, des polices installées et du logiciel utilisé), et modifications non enregistrées dans le répertoire.
- Les corrections de paroles (fautes, couplets manquants) se font dans la fiche du chant, pour qu'elles servent à tous les feuillets suivants.

## 5. Les trois versions d'affichage

Une seule base de données, trois gabarits de présentation qui affichent plus ou moins de champs :

- **Version fidèles** : titre, catégorie, paroles uniquement. Pensée pour l'impression et la diffusion large.
- **Version groupe** : paroles + liens vers partition / audio / vidéo.
- **Version instrumentistes** : tout ce qui précède + tonalité, rythme/tempo, style.

## 6. Architecture technique

### 6.1 Frontend (interface visible)

- Site web hébergé gratuitement sur GitHub Pages (statique : HTML/CSS/JS).
- Interroge la base de données et le système de comptes hébergés séparément (voir 6.2).

### 6.2 Backend / base de données

- Nécessaire car plusieurs contributeurs non technophiles doivent pouvoir modifier le contenu via un formulaire web.
- Service retenu : Supabase, offre gratuite. Projet déjà créé (région Europe, Data API activée, accès API et RLS activés automatiquement sur les nouvelles tables).
- Contient : les fiches chants (texte uniquement, pas de fichiers PDF hébergés), les comptes contributeurs, l'authentification.

### 6.3 Hébergement des médias (PDF, audio, vidéo)

- Pas de stockage de fichiers sur la plateforme : uniquement des liens externes renseignés dans la fiche chant (site existant, dossier partagé type Drive, plateforme vidéo/audio).
- Avantage : pas de coût ni de gestion de stockage de fichiers.
- Limite acceptée : le feuillet généré ne peut pas intégrer directement les pages de partition, seulement un lien vers celle-ci.

### 6.4 Services et stockages complémentaires

- Lectures du jour : service de l'AELF (zone Afrique), interrogé lors de la préparation d'une célébration. Gratuit ; conditions d'utilisation à vérifier au moment du développement. Vérifier aussi si ce service fournit la couleur liturgique du jour ; sinon, la déduire du temps liturgique.
- Images (logo, décorations de fête) : seule exception au principe « aucun fichier hébergé ». Soit un petit espace de stockage d'images (inclus dans l'offre gratuite de Supabase), soit des images intégrées directement au site si la bibliothèque change rarement.
- Génération du PDF directement dans le navigateur, sans serveur supplémentaire.

## 7. Gestion du hors-ligne

Pas d'application hors-ligne complexe (pas de PWA prévue dans un premier temps). Le besoin est couvert par la génération et le téléchargement/impression du feuillet avant la célébration, donc sans dépendance au réseau sur place.

## 8. Évolutivité future (non prioritaire actuellement)

À garder en tête sans développer immédiatement :

- Séparation des données par groupe/paroisse (multi-tenant), déjà anticipée dans la structure technique de la base (chaque donnée rattachée à un groupe, sans champ visible pour les utilisateurs), pour éviter une réécriture lourde si une diffusion à d'autres groupes est envisagée plus tard.
- Gestion d'abonnements/paiements, onboarding de nouveaux groupes, support client : à étudier le moment venu uniquement.

## 9. Récapitulatif des choix techniques retenus

| Sujet | Choix retenu |
| --- | --- |
| Frontend | Site statique sur GitHub Pages (gratuit) |
| Backend / base de données | Supabase, offre gratuite (projet créé, région Europe) |
| Stockage des partitions/médias | Aucun : liens externes uniquement |
| Contribution multi-utilisateurs | Formulaire web avec connexion, backend nécessaire |
| Hors-ligne | Génération de feuillets PDF à l'avance |
| Multi-groupe / commercialisation | Anticipé dans le modèle de données, non développé pour l'instant |
| Développement | Prévu avec Claude Code |
| Date et lectures | Remplissage automatique via l'AELF (zone Afrique), modifiable à la main |
| Format du feuillet | Livret de 4 pages (8 en option), PDF prêt à imprimer en recto-verso et à plier |
| Manque de place | Niveau d'affichage par chant, aperçu en direct, ajustement automatique |
| Personnalisation visuelle | Thèmes prédéfinis par temps liturgique, bibliothèque d'images de fête sur emplacements prévus |
| Formats de sortie | PDF (principal) et texte pour messages ; export Word en option dans un second temps |
| Nom du site | Catalogue SDV |
| Validation des contributions | Publication après validation de l'administrateur |
| Format papier par défaut | A4 (Lettre US en option) |

Nom du groupe : SDV Souffle De Vie\
J'enverrai ou je ferai avec Claude toujours le logo\
Aussi je vais envoyer un modèle de feuille de chant déjà pour les fidèles pour que tu t'en inspires et faire peut-être faire mieux pour la génération des pdf.
