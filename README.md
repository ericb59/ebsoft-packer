# EBSoft Packer 👾

Grignotin, le monstre qui croque les miettes macOS pour que tes dossiers arrivent propres sur Windows.

© EBSoft 2026 · https://ebsoft.studio

## Trois actions

| Bouton | Effet |
|---|---|
| **Croquer les miettes** | Supprime définitivement les fichiers spécifiques macOS du dossier et de tous ses sous-dossiers. |
| **Emballer un zip propre** | Laisse le dossier intact et crée `NomDuDossier.zip` sans les miettes, dans le dossier de destination. Ce dossier est choisi une fois puis mémorisé ; pour le changer : menu Fichier → Destination des zips…, ou ⇧⌘D. Grignotin croque les miettes, puis tourne la manivelle de la « ZIP-O-MATIC 3000 », qui avale les vrais fichiers et recrache le paquet. Le bouton **Annuler l'emballage** arrête la machine en route : le zip à moitié fait est jeté et les fichiers d'origine ne bougent pas. |
| **Envoyer par lien** | Dépose le fichier sur ton stockage S3 et donne un lien de partage qui expire (voir plus bas). Un fichier ou un zip part tel quel, sans croquer ni emballer ; un dossier passe d'abord dans la machine. |

Ça marche sur des **dossiers**, sur des **zips existants** et, pour l'envoi par lien, sur **n'importe quel fichier**. Les zips existants sont par exemple ceux du Finder, qui embarquent `__MACOSX` et des noms à accents illisibles sous Windows. Pour un zip, « Croquer » le répare sur place (l'original va à la Corbeille) et « Emballer » en crée une copie propre.

Pour charger des éléments :

- glisser-déposer sur la fenêtre (plusieurs à la fois), sur l'icône du Dock ou sur l'icône de la barre des menus ;
- bouton « Choisir… » (sélection multiple) ou ⌘O ;
- **clic droit dans le Finder → Actions rapides → « Croquer avec EBSoft Packer »**. Cette action s'active depuis l'app installée, dans Réglages ou dans le menu Fichier.

Après l'emballage, **Partager…** ouvre le menu de partage de macOS (Mail, AirDrop, Messages…).

Les 10 derniers paquets sont listés dans **Paquets récents** (icône 📦, ⌘Y). Pour chacun :
- **Finder**, **Partager…** et **Envoyer** (par lien) ;
- **Supprimer**, en deux clics (« Supprimer » puis « Sûr ? ») : le zip part à la Corbeille, d'où on peut encore le récupérer, et la ligne disparaît de la liste ;
- **Retirer**, pour un paquet qui n'existe plus sur le disque : enlève seulement la ligne.

## Envoyer par lien (stockage S3)

Grignotin charge le fichier dans une fusée. Après le compte à rebours « 3… 2… 1… Décollage ! », la fusée grimpe au rythme de l'envoi jusqu'à un nuage qui l'avale. Le lien redescend ensuite en parachute. Une panne ou une annulation fait retomber la fusée sur son pas de tir.

- **Ce qu'on peut envoyer** : un fichier ou un zip, tel quel ; un dossier, qui est d'abord emballé en zip propre ; un paquet tout juste emballé (bouton « Envoyer par lien » de l'écran de fin) ; un paquet récent (lien « Envoyer » de la liste).
- **Durée du lien** : 1 h, 24 h, 3 jours ou 7 jours, choisie à chaque envoi. La durée par défaut se règle dans les Réglages. Sept jours est le maximum d'un lien S3 signé. Le bucket peut rester privé : seul le lien donne accès au fichier.
- **Suppression** : à l'échéance, l'app supprime le fichier du stockage. Si elle était fermée à ce moment-là, la suppression a lieu au lancement suivant. Une suppression ratée est réessayée toutes les heures.
- **Mes envois** (onglet de Paquets récents, ⌘Y) liste les envois avec leur échéance.
  - **Lien** copie le lien et **E-mail** prépare un message.
  - **Supprimer**, en deux clics (« Supprimer » puis « Sûr ? »), efface tout de suite le fichier **du stockage S3** : le lien cesse de marcher. Le fichier sur le Mac n'est pas touché.
  - Une fois le fichier supprimé, la ligne reste grisée 30 jours pour garder une trace ; **Retirer** l'enlève tout de suite.
- **Partage** : une fois le fichier envoyé, trois boutons au choix.
  - **E-mail** ouvre un nouveau message dans Mail, avec le message par défaut, le lien, la taille, l'échéance et la signature (nom et e-mail).
  - **Copier le lien** le met dans le presse-papiers.
  - **Partager…** ouvre le menu de partage de macOS (Messages, AirDrop…).
- **Réglages → Envoi S3 et partage** (également depuis l'aide **i**) :
  - onglet **Stockage** : fournisseur (Amazon S3, Backblaze B2, Cloudflare R2, Wasabi, Scaleway, OVHcloud ou autre, par exemple MinIO), région, adresse du service, bucket, dossier dans le bucket, clé d'accès et clé secrète ;
  - onglet **Message** : ton nom, ton e-mail, le message par défaut et la durée du lien par défaut, avec un **aperçu de l'e-mail** mis à jour à chaque frappe ;
  - accès direct au message : bouton **Message** de la ligne « Envoi S3 et partage » des Réglages, et lien **✏️ Modifier le message de l'e-mail** sur l'écran d'envoi et sur l'écran « Envoyé dans les nuages » ;
  - le bouton **Tester** dépose un petit fichier, le relit par un lien signé puis le supprime : cela vérifie les droits d'écriture, de lecture et de suppression.
- **Sécurité** : la clé secrète est chiffrée avec le trousseau de macOS (safeStorage d'Electron). Elle n'est jamais écrite en clair et ne repasse jamais par l'interface. Chaque fichier est rangé sous `dossier/AAAA-MM-JJ/<aléa>/nom`, un chemin impossible à deviner.
- **Droits à donner à la clé** sur le bucket : `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` et `s3:AbortMultipartUpload`.

## Langues

L'app est en français et en anglais. Par défaut, elle suit la langue du Mac : français si le Mac est en français, anglais pour toutes les autres langues. Le sélecteur **FR | EN** du pied de page force une langue, et les Réglages permettent de revenir à « Auto ». Les menus, les dialogues, les notifications, la voix de Grignotin et le nom de l'action du Finder changent de langue avec lui.

L'aide (bouton **i** ou menu Aide, ⌘?) explique ce que fait l'app.

## Clés USB pour Windows

Quand une clé ou un disque externe est branché, Grignotin propose de le préparer pour Windows :

- il croque les miettes, y compris la corbeille cachée `.Trashes`, `.Spotlight-V100` et `.fseventsd` ;
- il empêche Spotlight de revenir la salir (fichier `.metadata_never_index`, caché) ;
- il éjecte la clé.

Cette proposition se désactive dans les Réglages. Les clés branchées sont aussi listées dans le menu de la barre des menus.

## Ce qui est croqué

Miettes macOS : `.DS_Store`, `._*` (AppleDouble), `__MACOSX/`, `Icon⏎`, `.localized`, `.Spotlight-V100/`, `.Trashes/`, `.fseventsd/`, `.TemporaryItems/`, `.DocumentRevisions-V100/`, `.AppleDouble/`, `.AppleDB/`, `.AppleDesktop/`, `.apdisk`, `.VolumeIcon.icns`, `.LSOverride`, marqueurs Time Machine…

Miettes Windows (« Miettes Windows aussi », activé par défaut) : `Thumbs.db`, `ehthumbs.db`, `desktop.ini`, `$RECYCLE.BIN/`.

Les fichiers cachés utiles (`.htaccess`, `.git`, `.env`…) sont **conservés** par défaut. Le réglage « Fichiers cachés aussi » les croque aussi.

## Bonus du zip pour Windows

- Noms en UTF-8 marqués comme tels, et accents recomposés (NFC) : pas de `Ã©` à l'ouverture sous Windows.
- « Noms sûrs pour Windows » (activé par défaut) : les caractères `: ? * " < > |`, les points ou espaces finaux et les noms réservés (`CON`, `NUL`…) sont corrigés dans le zip uniquement. Les doublons de casse sont renommés `nom (2).ext`.
- Alertes pour les chemins trop longs ; les alias et liens symboliques sont ignorés.
- Le zip ne remplace jamais un fichier existant : `Projet (2).zip`, etc.

## Grignotin et Grillotine

Deux personnages au choix (Réglages → **Personnage**) : **Grignotin**, le monstre violet, et **Grillotine**, sa cousine turquoise, avec des cils, des taches de rousseur, une mèche bouclée et un nœud rose à pois. Le changement se fait d'une pirouette. Les textes suivent : nom, rangs au féminin (« Bébé grignoteuse », « Ogresse des miettes »…), accords (« je suis repue »). Grillotine parle avec les mêmes répliques, montées d'environ 3 demi-tons, et dit son propre nom en se présentant.

Les bulles visent toujours le personnage : la pointe se place et penche vers son visage, même quand il se décale pour la machine ou la fusée, ou quand la fenêtre change de taille.

## Le personnage a sa vie

- **Il grandit avec son rang**, selon les miettes mangées en tout :

  | Rang | Miettes | Cadeau |
  |---|---|---|
  | Bébé grignoteur | 0 | — |
  | Grignoteur du dimanche | 200 | bavoir |
  | Croqueur confirmé | 1 000 | toque de chef |
  | Ogre des miettes | 5 000 | fourchette géante |
  | Terreur du .DS_Store | 25 000 | couronne |
  | Légende du Finder | 100 000 | cape de légende |

  Les paliers sont dans `src/progress.js` (et recopiés dans `renderer/app.js` ; un test vérifie qu'ils restent identiques). Le barème a été relevé en 1.3.0 : un profil plus ancien peut donc redescendre d'un rang et perdre des objets.
- **Garde-robe** : dans le ventre du personnage (⌘I), les objets déjà gagnés s'affichent. Un clic sur l'un d'eux le range ou le remet. Si la couronne est rangée, la toque revient sur la tête.
- **15 succès à débloquer**, dans le ventre du personnage (pastille en haut à droite, ⌘I) : première miette, 500 puis 5 000 `.DS_Store`, 10 dossiers `__MACOSX`, 5 zips réparés, 100 miettes Windows, 20 éléments d'un coup, 2 000 miettes en une fois, un zip de plus de 5 Go, 5 nettoyages de clé USB, 10 partages, 3 nuits de travail entre minuit et 5 h, 50 chatouilles d'affilée, 100 points au mini-jeu, 10 fichiers envoyés par lien.
  - Au survol d'un succès verrouillé, sa progression s'affiche (« 123 / 500 »). Les compteurs sont gardés d'une session à l'autre.
  - Un succès débloqué affiche un bandeau, joue un petit carillon et la réplique « Succès débloqué ! ». Il ne donne pas d'objet : les objets viennent des rangs.
  - Les succès gagnés avant la 1.3.0, avec l'ancien barème plus facile, restent acquis.
- **Il fait la sieste** après une minute sans rien faire et se réveille en sursaut quand on le survole. Si on secoue la fenêtre, il a le mal de mer.
- **Mini-jeu caché** : taper « miam » (ou « yum ») au clavier. On a 30 secondes pour attraper les miettes Mac sans toucher aux vrais fichiers. Le record est mémorisé.
- **Barre des menus** : Grignotin s'y installe (on peut le retirer dans les Réglages). Il mâchonne quand il travaille. Avec lui, fermer la fenêtre ne quitte pas l'app.
- **Décors** : 10 fonds illustrés générés avec GPT Image (cuisine, usine, pique-nique, bureau, espace, tanière, boulangerie, fête foraine, hiver, fonds marins) (`renderer/backgrounds/` ; originaux et descriptions dans `design/backgrounds/`). Un décor est tiré au hasard au lancement, après chaque dossier et toutes les 4 minutes. Pour en changer : ⌘B ou double-clic sur le décor.

## Sons

Deux interrupteurs dans le pied de page : **Sons** (bruitages) et **Voix** (répliques du personnage). Ils sont indépendants : on peut garder les bruitages sans la voix, et inversement. Dans les Réglages, deux curseurs règlent le **volume des sons** et le **volume des voix** (de 0 à 100 %). On entend le réglage pendant qu'on glisse.

- **Bruitages** : synthétisés en direct (Web Audio), sans fichier audio. Il y a :
  - un ressort, un kazoo pour les fanfares, un sifflet à coulisse ;
  - le cliquetis de la manivelle, le moteur poussif et la vapeur de la machine ;
  - une cloche, un trombone triste et des ronflements ;
  - pour la fusée : le compte à rebours, l'allumage, le grondement du moteur, le décollage, le « pouf » dans le nuage, la panne et le parachute.
- **Voix** : 20 répliques en français et en anglais, dont « Décollage ! » et « Hop, dans les nuages ! ». Elles ont été générées une fois avec la synthèse vocale d'OpenAI et sont livrées avec l'app : `renderer/voices/` pour Grignotin et `renderer/voices/grillotine/` pour Grillotine (1,3 Mo en tout).
  - Elles sont jouées un peu plus aiguës.
  - Elles passent par une compression douce et une légère réverbération de pièce (dosage réglable : `REVERB` dans le script, 4 aujourd'hui).
  - Leur volume est harmonisé, et un test vérifie qu'aucune n'est trop faible.
  - Pour ajouter les répliques manquantes : `python3 scripts/gen-voices.py`. Pour tout régénérer chez OpenAI : ajouter `--force`. Pour seulement refaire les versions livrées (après un réglage d'effet) : `--finish`.
  - Ce script lit la clé dans `.openai-key` sans jamais l'afficher. Il enregistre les originaux dans `design/voices-raw/`, puis refait les versions livrées avec ffmpeg : blancs retirés, compression, réverbération par convolution (`design/voice-room-ir.wav`, générée par le script), volume harmonisé ; pour Grillotine, la voix est d'abord montée d'un cran.
  - Les textes sont dans le script et dans `design/voices.json`.

## Développement

```bash
npm install
npm start          # lancer l'app
npm test           # tests du moteur (dont l'annulation d'un zip), des langues, des voix, des décors, de l'envoi S3 (faux serveur local) et de la mise à jour
npm run icon       # régénérer build/icon.png
npm run dist       # construire release/EBSoft-Packer-x.y.z-mac.dmg, puis le ranger dans siteWeb/telechargements/mac
npm run site       # seulement ranger le paquet de la version courante dans siteWeb/
```

Les icônes de la barre des menus se régénèrent avec `npx electron scripts/make-tray.js`.

`npm run dist` construit dans `~/Library/Caches/EBSoft-Packer-build`, hors du Bureau iCloud : iCloud y ajoute des attributs Finder qui cassent la signature. L'app est signée « ad-hoc » (sans compte développeur Apple). Elle fonctionne donc sur ce Mac, mais un autre Mac affichera un avertissement Gatekeeper au premier lancement (clic droit → Ouvrir).

## Mises à jour et site de téléchargement

Le système est le même que celui d'EBSoftFTP.

- **Dans l'app.** Au démarrage, sans le ralentir, l'app demande à `https://ebsoft.studio/packer/maj.php` le numéro de la dernière version. Elle n'envoie que son propre numéro de version et « mac ». Si une version plus récente est en ligne :
  - Grignotin l'annonce une seule fois par version ;
  - une pastille apparaît sur le numéro de version, en bas de la fenêtre ;
  - un clic sur ce numéro ouvre la fenêtre « Mise à jour disponible », avec la taille et les nouveautés ;
  - « Télécharger » ouvre le paquet dans le navigateur. L'app ne télécharge ni n'installe rien seule, et refuse toute adresse hors de ce site.
  - Le menu EBSoft Packer → Rechercher les mises à jour… pose la question au site à la demande.
  - En développement seulement, `EBPACKER_UPDATE_URL=http://127.0.0.1:8099/maj.php npm start` vise un site de test.
- **Le site (`siteWeb/`, PHP 7.4).** C'est ce dossier qu'on envoie sur `https://ebsoft.studio/packer/` :
  - `paquets.php` repère seul le paquet le plus récent dans `telechargements/mac/EBSoft-Packer-x.y.z-mac.dmg` ;
  - `maj.php` répond à l'app ;
  - `telecharger.php` compte chaque téléchargement, de la page ou de l'app (sans adresse IP ni cookie, robots exclus), puis redirige vers le fichier ;
  - `tableau.php` affiche les compteurs, protégé par un mot de passe choisi à la première visite ;
  - `notes.txt` et `notes-en.txt` décrivent les nouveautés, affichées dans l'app et sur la page.
  - La page elle-même (`index.php`, `en/index.php`, `assets/`) lit la version courante dans `paquets.php`.
- **Publier une version.** Il y a quatre étapes :
  1. monter le numéro dans `package.json` ;
  2. lancer `npm run dist`, qui range le DMG dans `siteWeb/telechargements/mac/` et retire l'ancien ;
  3. relire `notes.txt` et `notes-en.txt` ;
  4. envoyer le contenu de `siteWeb/` sur le serveur.
  
  Les apps déjà installées verront la nouvelle version au démarrage suivant.


## Licence

Code source sous licence [MIT](LICENSE) © 2026 EBSoft : libre de l'utiliser, le modifier et le redistribuer, en gardant la mention de copyright.
