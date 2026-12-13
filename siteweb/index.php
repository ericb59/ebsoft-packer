<?php
// EBSoft Packer — page de présentation (français). PHP 7.4+.
// Version, taille et lien de téléchargement viennent de paquets.php (dossier telechargements/mac).
require __DIR__ . '/paquets.php';
$tous = paquets();
$p = $tous['mac'];
$v = derniere_version($tous);
$version = $v['version'] !== '' ? $v['version'] : '1.3.0';
$base = 'https://ebsoft.studio/packer/';
$dl = $p ? lien_compte($p) : 'https://github.com/ericb59/ebsoft-packer';
$dlAbs = $p ? $base . $dl : $dl;
$taille = $p ? number_format($p['taille'] / 1048576, 0, ',', ' ') . ' Mo' : '';
$nouveautes = notes('notes.txt');
function h(string $s): string { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); }
?>
<!DOCTYPE html>
<html lang="fr" data-base="">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>EBSoft Packer — l’app Mac gratuite qui croque les .DS_Store et emballe des zips propres pour Windows</title>
  <meta name="description" content="EBSoft Packer est une app gratuite pour Mac : son monstre Grignotin supprime les .DS_Store, ._fichiers et dossiers __MACOSX, crée des zips propres pour Windows et partage tes fichiers par lien via ton stockage S3. Sans pub, sans compte.">
  <meta name="keywords" content="DS_Store, __MACOSX, supprimer .DS_Store, zip Windows Mac, nettoyer zip, AppleDouble, fichiers cachés macOS, clé USB Mac Windows, partage de fichiers S3, Backblaze B2, app Mac gratuite">
  <meta name="author" content="EBSoft">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta name="theme-color" content="#ffd84d">
  <meta name="color-scheme" content="light">
  <meta name="format-detection" content="telephone=no">
  <link rel="canonical" href="https://ebsoft.studio/packer/">
  <link rel="alternate" hreflang="fr" href="https://ebsoft.studio/packer/">
  <link rel="alternate" hreflang="en" href="https://ebsoft.studio/packer/en/">
  <link rel="alternate" hreflang="x-default" href="https://ebsoft.studio/packer/en/">

  <!-- Icônes -->
  <link rel="icon" href="favicon.ico" sizes="48x48">
  <link rel="icon" type="image/png" sizes="32x32" href="favicon-32.png">
  <link rel="icon" type="image/png" sizes="16x16" href="favicon-16.png">
  <link rel="apple-touch-icon" href="apple-touch-icon.png">
  <link rel="manifest" href="site.webmanifest">
  <meta name="application-name" content="EBSoft Packer">
  <meta name="apple-mobile-web-app-title" content="EBSoft Packer">

  <!-- Partage : Open Graph (Facebook, LinkedIn, WhatsApp, Slack, Discord…) -->
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="EBSoft Packer">
  <meta property="og:locale" content="fr_FR">
  <meta property="og:locale:alternate" content="en_US">
  <meta property="og:url" content="https://ebsoft.studio/packer/">
  <meta property="og:title" content="EBSoft Packer — le monstre qui croque les miettes de ton Mac">
  <meta property="og:description" content="App Mac gratuite : supprime .DS_Store, ._fichiers et __MACOSX, répare les accents et emballe des zips propres pour Windows.">
  <meta property="og:image" content="https://ebsoft.studio/packer/assets/img/og-fr.jpg">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Grignotin, le monstre violet d’EBSoft Packer, à côté de l’écran « Paquet prêt ! » de l’app.">
  <!-- Partage : X / Twitter, Bluesky, Mastodon -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="EBSoft Packer — le monstre qui croque les miettes de ton Mac">
  <meta name="twitter:description" content="App Mac gratuite : supprime .DS_Store et __MACOSX, emballe des zips propres pour Windows.">
  <meta name="twitter:image" content="https://ebsoft.studio/packer/assets/img/og-fr.jpg">
  <meta name="twitter:image:alt" content="Grignotin, le monstre violet d’EBSoft Packer, à côté de l’écran « Paquet prêt ! » de l’app.">

  <link rel="preload" href="assets/img/grignotin.webp" as="image" type="image/webp">
  <link rel="stylesheet" href="assets/css/site.css">

  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "name": "EBSoft Packer",
    "alternateName": "Grignotin",
    "description": "App Mac gratuite qui supprime les fichiers propres à macOS (.DS_Store, ._fichiers, __MACOSX…), répare les noms à accents des zips et crée des zips propres pour Windows.",
    "url": "https://ebsoft.studio/packer/",
    "image": "https://ebsoft.studio/packer/icon-512.png",
    "screenshot": [
      "https://ebsoft.studio/packer/assets/img/shots/fr/02-analyse.webp",
      "https://ebsoft.studio/packer/assets/img/shots/fr/04-fin.webp"
    ],
    "applicationCategory": "UtilitiesApplication",
    "operatingSystem": "macOS 13 ou plus récent (Apple Silicon)",
    "softwareVersion": <?= json_encode($version) ?>,
<?php if ($taille !== ''): ?>    "fileSize": <?= json_encode($taille, JSON_UNESCAPED_UNICODE) ?>,
<?php endif; ?>    "inLanguage": ["fr", "en"],
    "isAccessibleForFree": true,
    "offers": { "@type": "Offer", "price": "0", "priceCurrency": "EUR" },
    "downloadUrl": <?= json_encode($dlAbs, JSON_UNESCAPED_SLASHES) ?>,
    "author": { "@type": "Organization", "name": "EBSoft", "url": "https://ebsoft.studio" },
    "publisher": { "@type": "Organization", "name": "EBSoft", "url": "https://ebsoft.studio" }
  }
  </script>
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
      { "@type": "Question", "name": "C’est vraiment gratuit ?", "acceptedAnswer": { "@type": "Answer", "text": "Oui. Pas de pub, pas d’abonnement, pas de compte, pas de version « Pro ». Tu télécharges, tu croques." } },
      { "@type": "Question", "name": "Est-ce que l’app peut supprimer mes vrais fichiers ?", "acceptedAnswer": { "@type": "Answer", "text": "Non. Elle ne touche qu’aux fichiers techniques de macOS et de Windows. Les fichiers cachés utiles comme .git, .env ou .htaccess sont gardés par défaut. Pour un zip réparé, l’original part à la Corbeille." } },
      { "@type": "Question", "name": "Pourquoi macOS dit qu’il ne peut pas vérifier l’app ?", "acceptedAnswer": { "@type": "Answer", "text": "EBSoft Packer est gratuite et n’est pas notarisée par Apple. Au premier lancement, ouvre Réglages Système, Confidentialité et sécurité, puis clique sur « Ouvrir quand même »." } },
      { "@type": "Question", "name": "Ça marche sur un Mac Intel ?", "acceptedAnswer": { "@type": "Answer", "text": "La version actuelle est faite pour les Mac Apple Silicon (M1 et suivants), sous macOS 13 Ventura ou plus récent." } },
      { "@type": "Question", "name": "L’envoi par lien passe par vos serveurs ?", "acceptedAnswer": { "@type": "Answer", "text": "Non. L’app dépose le fichier sur ton propre stockage compatible S3 (Amazon S3, Backblaze B2, Cloudflare R2, Scaleway, OVH…). Le lien expire après la durée choisie et le fichier est alors supprimé." } },
      { "@type": "Question", "name": "Comment créer un stockage S3 gratuit chez Backblaze B2 ?", "acceptedAnswer": { "@type": "Answer", "text": "Crée un compte B2 Cloud Storage sur backblaze.com (10 Go offerts), puis un bucket privé, dont tu notes la région dans l’Endpoint (par exemple eu-central-003). Crée ensuite une clé d’accès en lecture et écriture limitée à ce bucket. Dans EBSoft Packer, ouvre Réglages, Envoi S3 et partage, Configurer : choisis Backblaze B2, puis saisis la région, le bucket, le keyID et l’applicationKey, et clique sur Tester." } }
    ]
  }
  </script>
</head>
<body>
  <a class="skip" href="#contenu">Aller au contenu</a>

  <header class="top">
    <div class="wrap">
      <a class="logo" href="./" aria-label="EBSoft Packer, accueil"><img src="icon-192.png" alt="" width="44" height="44"><span><b>EBSoft</b>Packer</span></a>
      <nav class="nav" aria-label="Navigation principale">
        <a href="#comment">Comment ça marche</a>
        <a href="#fonctions">Fonctions</a>
        <a href="#fun">Le côté fun</a>
        <a href="#faq">FAQ</a>
        <span class="lang" aria-label="Langue"><span aria-current="true">FR</span><a href="en/" hreflang="en" lang="en">EN</a></span>
        <a class="btn btn-small" href="#telecharger">Télécharger</a>
      </nav>
    </div>
  </header>

  <main id="contenu">
    <!-- Héros -->
    <section class="hero">
      <div class="wrap">
        <div>
          <span class="kicker">🍪 App Mac 100 % gratuite</span>
          <h1>Le monstre qui <em>croque les miettes</em> de ton Mac.</h1>
          <p class="lead">Tu envoies un dossier à quelqu’un sous Windows… et il découvre des <code>.DS_Store</code>, des <code>._fichiers</code>, un dossier <code>__MACOSX</code> et des accents en charabia. <strong>Grignotin</strong> mange toutes ces miettes, puis emballe un zip tout propre.</p>
          <div class="cta">
            <a class="btn" id="telecharger" href="<?= h($dl) ?>">
              <svg class="apple" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.4.8 2.2-1.3 3.1-2.5c1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1zM13.9 5c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z"/></svg>
              <span>Télécharger pour Mac<small>Gratuit · version <?= h($version) ?><?= $taille !== '' ? ' · ' . h($taille) : '' ?></small></span>
            </a>
            <a class="btn btn-paper" href="#comment">Voir comment ça marche</a>
          </div>
          <ul class="badges">
            <li>Sans pub</li>
            <li>Sans compte</li>
            <li>Rien n’est envoyé chez nous</li>
            <li>Français &amp; anglais</li>
          </ul>
          <p class="req">macOS 13 Ventura ou plus récent · Mac Apple Silicon (M1 et suivants)</p>
        </div>
        <div class="stage" aria-label="Grignotin, la mascotte">
          <span class="crumb" style="left: 4%; top: 14%" aria-hidden="true">.DS_Store</span>
          <span class="crumb" style="left: 0; top: 64%" aria-hidden="true">__MACOSX/</span>
          <span class="crumb" style="right: 2%; top: 74%" aria-hidden="true">._vacances.jpg</span>
          <span class="crumb" style="right: 8%; top: 46%" aria-hidden="true">Thumbs.db</span>
          <p class="bubble" aria-live="polite">Clique-moi, j’ai faim !</p>
          <button class="mascot" type="button" aria-label="Donner une miette à Grignotin"><img src="assets/img/grignotin.webp" alt="Grignotin, petit monstre violet à cornes, la bouche grande ouverte" width="640" height="640"></button>
        </div>
      </div>
    </section>

    <!-- Le problème -->
    <section>
      <div class="wrap problem">
        <div>
          <h2>Ton Mac sème des <em>miettes</em> partout.</h2>
          <p class="sub">macOS range en douce des fichiers techniques dans chaque dossier : les réglages d’affichage du Finder, les étiquettes, les aperçus… Sur ton Mac, ils sont invisibles. Mais dès que le dossier part vers Windows, une clé USB ou un serveur, tout le monde les voit.</p>
          <p>Et les zips faits avec le Finder ajoutent leur grain de sel : un dossier <code>__MACOSX</code> en double et des noms comme <code>CafeÌ_creÌ€me.pdf</code> au lieu de <code>Café_crème.pdf</code>.</p>
        </div>
        <div class="card winbox tilt-r" role="img" aria-label="Exemple de dossier ouvert sous Windows, avec ses fichiers parasites barrés">
          <div class="winbar">📁 Photos vacances (vu sous Windows) <span aria-hidden="true">— ▢ ✕</span></div>
          <ul class="files">
            <li class="junk">.DS_Store</li>
            <li class="junk">__MACOSX</li>
            <li class="junk">._coucher-de-soleil.jpg</li>
            <li>coucher-de-soleil.jpg</li>
            <li class="junk">._menu-crêperie.pdf</li>
            <li class="weird">menu-cre╠Çperie.pdf</li>
            <li class="junk">Icon?</li>
          </ul>
        </div>
      </div>
    </section>

    <!-- Comment ça marche -->
    <section id="comment">
      <div class="wrap">
        <div class="center">
          <h2>Trois choses, <em>et il les fait bien</em></h2>
          <p class="sub">Dépose des dossiers, des zips ou des fichiers sur la fenêtre, sur l’icône du Dock ou dans la barre des menus. Grignotin compte les miettes, puis tu choisis ce qu’il en fait.</p>
        </div>
        <div class="actions3">
          <div class="card act tomato">
            <span class="ico" aria-hidden="true">🧹</span>
            <h3>1. Manger les miettes</h3>
            <p>Le dossier est nettoyé sur place, sous-dossiers compris.</p>
            <ul class="ticks">
              <li>Supprime <code>.DS_Store</code>, <code>._fichiers</code>, <code>__MACOSX</code>, <code>Icon⏎</code> et les autres fichiers techniques de macOS.</li>
              <li>Croque aussi les miettes de Windows : <code>Thumbs.db</code>, <code>desktop.ini</code>…</li>
              <li>Ne touche jamais à tes vrais fichiers, ni aux fichiers cachés utiles (<code>.git</code>, <code>.env</code>…).</li>
              <li>Idéal avant de copier sur une clé USB, un disque partagé ou un serveur.</li>
            </ul>
          </div>
          <div class="card act mint">
            <span class="ico" aria-hidden="true">📦</span>
            <h3>2. Créer un zip propre</h3>
            <p>Ton dossier reste intact : la ZIP-O-MATIC 3000 fabrique un zip à côté.</p>
            <ul class="ticks">
              <li>Aucun fichier parasite dans l’archive.</li>
              <li>Accents lisibles sous Windows : fini les <code>CafeÌ</code>.</li>
              <li>Caractères interdits (<code>? * : |</code>…) et noms réservés de Windows corrigés dans le zip.</li>
              <li>Un zip déjà fait avec le Finder ? Glisse-le : il est réparé.</li>
            </ul>
          </div>
          <div class="card act sky">
            <span class="ico" aria-hidden="true">🚀</span>
            <h3>3. Partager par lien</h3>
            <p>Le fichier, le zip ou le dossier part sur ton stockage en ligne, et tu obtiens un lien à envoyer.</p>
            <ul class="ticks">
              <li>Lien valable 1 h, 24 h, 3 jours ou 7 jours ; ensuite, l’app supprime le fichier du stockage.</li>
              <li>Envoi par Mail avec ton message, copie du lien ou menu de partage de macOS.</li>
              <li>Le destinataire n’a rien à installer : un clic, il télécharge.</li>
            </ul>
            <p class="need"><strong>À fournir : ton propre stockage compatible S3</strong> (Backblaze B2, Amazon S3, Cloudflare R2, Scaleway, OVHcloud, Wasabi…). L’app n’a pas de serveur : tes fichiers ne passent que par ton stockage. <a href="#faq-b2">Créer un stockage gratuit chez Backblaze B2</a></p>
          </div>
        </div>
      </div>
    </section>

    <!-- Captures -->
    <section id="captures">
      <div class="wrap">
        <h2 class="center">En vrai, <em>ça ressemble à ça</em></h2>
        <p class="sub center">Une fenêtre, un monstre, trois gros boutons. Pas de menus à rallonge.</p>
        <div class="shots">
          <figure class="shot"><img src="assets/img/shots/fr/02-analyse.webp" alt="Écran d’analyse : 8 miettes Mac trouvées dans le dossier « Photos vacances », avec les boutons Croquer, Emballer et Envoyer par lien" width="620" height="860" loading="lazy"><figcaption>Grignotin compte les miettes</figcaption></figure>
          <figure class="shot"><img src="assets/img/shots/fr/03-machine.webp" alt="La machine ZIP-O-MATIC 3000 emballe le dossier pendant que Grignotin croque un .DS_Store" width="620" height="860" loading="lazy"><figcaption>La ZIP-O-MATIC 3000 emballe</figcaption></figure>
          <figure class="shot"><img src="assets/img/shots/fr/04-fin.webp" alt="Écran « Paquet prêt ! » avec des confettis et les boutons Finder, Partager et Envoyer par lien" width="620" height="860" loading="lazy"><figcaption>Paquet prêt, confettis compris</figcaption></figure>
        </div>
      </div>
    </section>

    <!-- Fonctions -->
    <section id="fonctions">
      <div class="wrap">
        <h2>Petit monstre, <em>grosses fonctions</em></h2>
        <p class="sub">Sous la bouille rigolote, un vrai outil de travail pour les graphistes, les développeurs, les profs et tous ceux qui échangent des fichiers avec des PC.</p>
        <div class="features">
          <div class="card feat"><h3><span aria-hidden="true">🔑</span>Clés USB nettoyées</h3><p>Branche une clé : Grignotin propose de la nettoyer, d’empêcher Spotlight d’y semer ses fichiers, puis de l’éjecter.</p></div>
          <div class="card feat"><h3><span aria-hidden="true">🖱️</span>Clic droit dans le Finder</h3><p>Action rapide « Croquer avec EBSoft Packer » : sélectionne des dossiers, clic droit, c’est parti.</p></div>
          <div class="card feat"><h3><span aria-hidden="true">📌</span>Dans la barre des menus</h3><p>Dépose des dossiers sur la petite icône, même fenêtre fermée. Grignotin mâchonne pendant qu’il travaille.</p></div>
          <div class="card feat"><h3><span aria-hidden="true">🕘</span>Paquets récents</h3><p>Les 10 derniers zips restent sous la main : montrer dans le Finder, partager, envoyer par lien, mettre à la Corbeille.</p></div>
          <div class="card feat"><h3><span aria-hidden="true">☁️</span>Mes envois</h3><p>Retrouve tes liens en cours avec leur date d’expiration, et retire un fichier du stockage avant l’heure si besoin.</p></div>
          <div class="card feat"><h3><span aria-hidden="true">✋</span>Bouton « Annuler »</h3><p>Tu as lancé un énorme zip par erreur ? On arrête la machine : le zip à moitié fait est jeté, rien d’autre ne bouge.</p></div>
        </div>
      </div>
    </section>

    <!-- Ce qui est croqué -->
    <section>
      <div class="wrap">
        <h2 class="center">Le <em>menu du jour</em> de Grignotin</h2>
        <p class="sub center">Uniquement des fichiers techniques, que personne ne regrettera.</p>
        <div class="menu">
          <div class="card tilt-l">
            <h3>🍎 Miettes Mac</h3>
            <ul class="chips">
              <li>.DS_Store</li><li>._* (AppleDouble)</li><li>__MACOSX/</li><li>Icon⏎</li><li>.localized</li><li>.Spotlight-V100/</li><li>.Trashes/</li><li>.fseventsd/</li><li>.TemporaryItems/</li><li>.DocumentRevisions-V100/</li><li>.AppleDouble/</li><li>.apdisk</li><li>.VolumeIcon.icns</li><li>Time Machine</li>
            </ul>
          </div>
          <div class="card tilt-r">
            <h3>🪟 Miettes Windows</h3>
            <ul class="chips">
              <li>Thumbs.db</li><li>ehthumbs.db</li><li>desktop.ini</li><li>$RECYCLE.BIN/</li>
            </ul>
            <p class="keep"><strong>Jamais au menu par défaut :</strong> tes fichiers cachés utiles comme <code>.git</code>, <code>.env</code> ou <code>.htaccess</code>. Un réglage existe pour les croquer aussi, si tu y tiens vraiment.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Le côté fun -->
    <section id="fun">
      <div class="wrap">
        <h2>Un outil sérieux qui <em>ne se prend pas au sérieux</em></h2>
        <p class="sub">Nettoyer des dossiers, c’est rarement le moment le plus excitant de la journée. Alors on a mis un monstre dedans.</p>
        <div class="fun">
          <div class="card">
            <h3>Grignotin… ou Grillotine !</h3>
            <p>Choisis ton personnage dans les Réglages : Grignotin, le monstre violet, ou sa cousine turquoise Grillotine, avec son nœud rose à pois. Tous deux parlent (en français ou en anglais) et ont leur caractère.</p>
            <div class="duo">
              <figure><img src="assets/img/shots/fr/01-accueil.webp" alt="Grignotin dans le décor de la cuisine" width="620" height="860" loading="lazy"><figcaption>Grignotin</figcaption></figure>
              <figure><img src="assets/img/shots/fr/06-grillotine-reglages.webp" alt="Grillotine et l’écran des Réglages, dans le décor de la fête foraine" width="620" height="860" loading="lazy"><figcaption>Grillotine</figcaption></figure>
            </div>
          </div>
          <div class="card">
            <h3>Il grandit à chaque repas</h3>
            <p>Plus il croque de miettes, plus il monte en grade et gagne des accessoires. Tu choisis ensuite lesquels il porte dans sa garde-robe.</p>
            <table class="ranks">
              <thead><tr><th scope="col">Rang</th><th scope="col">Miettes</th><th scope="col">Cadeau</th></tr></thead>
              <tbody>
                <tr><td>Bébé grignoteur</td><td>0</td><td>—</td></tr>
                <tr><td>Grignoteur du dimanche</td><td>200</td><td>🍼 bavoir</td></tr>
                <tr><td>Croqueur confirmé</td><td>1 000</td><td>🧑‍🍳 toque</td></tr>
                <tr><td>Ogre des miettes</td><td>5 000</td><td>🍴 fourchette géante</td></tr>
                <tr><td>Terreur du .DS_Store</td><td>25 000</td><td>👑 couronne</td></tr>
                <tr><td>Légende du Finder</td><td>100 000</td><td>🦸 cape</td></tr>
              </tbody>
            </table>
            <ul class="bullets">
              <li><span aria-hidden="true">🏆</span>15 succès à débloquer, comme « Archéologue » (10 dossiers <code>__MACOSX</code> déterrés) ou « Oiseau de nuit ».</li>
              <li><span aria-hidden="true">🕹️</span>Un mini-jeu caché : tape <kbd>miam</kbd> au clavier et attrape les miettes… sans croquer les vrais fichiers.</li>
              <li><span aria-hidden="true">😴</span>Il fait la sieste quand tu ne fais rien, et il a le mal de mer si tu secoues la fenêtre.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- Vie privée et installation -->
    <section>
      <div class="wrap two">
        <div class="card">
          <h2>🔒 Tes fichiers <em>restent chez toi</em></h2>
          <ul class="bullets">
            <li><span aria-hidden="true">🏠</span>Tout se passe sur ton Mac. L’app ne contacte aucun serveur EBSoft.</li>
            <li><span aria-hidden="true">🙈</span>Aucune statistique d’usage, aucun traceur, aucune pub, aucun compte.</li>
            <li><span aria-hidden="true">☁️</span>Seul l’envoi par lien utilise Internet, vers <strong>ton</strong> stockage S3. Ta clé secrète est chiffrée par le trousseau de macOS.</li>
            <li><span aria-hidden="true">🗑️</span>Les fichiers supprimés passent par la Corbeille quand il s’agit d’un zip réparé.</li>
          </ul>
        </div>
        <div class="card" id="installer">
          <h2>📥 Installer en <em>1 minute</em></h2>
          <ol class="steps">
            <li><a href="<?= h($dl) ?>">Télécharge le fichier .dmg</a>, ouvre-le et glisse <strong>EBSoft Packer</strong> dans le dossier Applications.</li>
            <li>Lance l’app. macOS prévient qu’il ne peut pas vérifier le développeur : c’est normal pour une app gratuite non notarisée par Apple.</li>
            <li>Ouvre <strong>Réglages Système → Confidentialité et sécurité</strong>, puis clique sur <strong>« Ouvrir quand même »</strong>. Grignotin se présente !</li>
          </ol>
<?php if ($nouveautes !== ''): ?>
          <p class="news"><strong>Nouveau dans la version <?= h($version) ?> :</strong> <?= nl2br(h($nouveautes)) ?></p>
<?php endif; ?>
          <p class="note">Configuration : macOS 13 Ventura ou plus récent, Mac Apple Silicon (M1, M2, M3, M4…). L’app est en français et en anglais, selon la langue de ton Mac.</p>
        </div>
      </div>
    </section>

    <!-- FAQ -->
    <section id="faq">
      <div class="wrap">
        <h2 class="center">Questions <em>fréquentes</em></h2>
        <div class="faq">
          <details><summary>C’est vraiment gratuit ?</summary><p>Oui. Pas de pub, pas d’abonnement, pas de compte, pas de version « Pro ». Tu télécharges, tu croques.</p></details>
          <details><summary>Est-ce que l’app peut supprimer mes vrais fichiers ?</summary><p>Non. Elle ne touche qu’aux fichiers techniques de macOS et de Windows listés plus haut. Les fichiers cachés utiles (<code>.git</code>, <code>.env</code>, <code>.htaccess</code>…) sont gardés par défaut. Quand un zip est réparé, l’original part à la Corbeille : tu peux toujours le récupérer.</p></details>
          <details><summary>Pourquoi macOS dit qu’il ne peut pas vérifier l’app ?</summary><p>EBSoft Packer est gratuite et n’est pas notarisée par Apple (c’est un service payant). Au premier lancement, ouvre Réglages Système → Confidentialité et sécurité, puis clique sur « Ouvrir quand même ». Ensuite, plus besoin.</p></details>
          <details><summary>Ça marche sur un Mac Intel ?</summary><p>La version actuelle est faite pour les Mac Apple Silicon (M1 et suivants), sous macOS 13 Ventura ou plus récent.</p></details>
          <details><summary>L’envoi par lien passe par vos serveurs ?</summary><p>Non. L’app dépose le fichier sur ton propre stockage compatible S3 : Amazon S3, Backblaze B2, Cloudflare R2, Scaleway, OVH, Wasabi… Le lien expire après la durée choisie (7 jours au maximum) et le fichier est alors supprimé du stockage.</p></details>
          <details id="faq-b2"><summary>Comment créer un stockage S3 gratuit chez Backblaze B2 ?</summary>
            <p>Backblaze B2 offre les 10 premiers Go de stockage : largement de quoi partager des zips de temps en temps. Compte environ 5 minutes.</p>
            <ol class="steps">
              <li><strong>Crée un compte</strong> « B2 Cloud Storage » sur <a href="https://www.backblaze.com" rel="noopener">backblaze.com</a>. Si on te propose une région, prends <em>EU Central</em> en Europe. Confirme ensuite ton adresse e-mail.</li>
              <li><strong>Crée un bucket</strong> : B2 Cloud Storage → Buckets → <em>Create a Bucket</em>. Donne-lui un nom unique (par exemple <code>packer-camille-2026</code>) et laisse-le <em>Private</em>. Note la ligne <em>Endpoint</em>, par exemple <code>s3.eu-central-003.backblazeb2.com</code> : la partie du milieu, ici <code>eu-central-003</code>, est ta région.</li>
              <li><strong>Crée une clé d’accès</strong> : Application Keys → <em>Add a New Application Key</em>. Donne-lui un nom, limite l’accès à ton bucket, choisis <em>Read and Write</em>, puis <em>Create New Key</em>. Copie tout de suite le <code>keyID</code> et l’<code>applicationKey</code> : la seconde ne sera plus jamais affichée.</li>
              <li><strong>Dans EBSoft Packer</strong> : Réglages → Envoi S3 et partage → <em>Configurer</em>. Fournisseur : <em>Backblaze B2</em> ; Région : <code>eu-central-003</code> (l’adresse du service se remplit seule) ; Bucket : son nom ; Clé d’accès : le keyID ; Clé secrète : l’applicationKey.</li>
              <li>Clique sur <strong>Tester</strong> : Grignotin dépose un petit fichier, vérifie le lien, puis l’efface. Si tout est bon, c’est prêt !</li>
            </ol>
            <p class="note">Au-delà de l’offre gratuite, Backblaze facture le stockage et une partie des téléchargements : consulte leurs tarifs. Comme l’app supprime chaque fichier à l’expiration de son lien, ton bucket reste presque vide.</p>
          </details>
          <details><summary>Mac demande l’accès au trousseau après une mise à jour, c’est normal ?</summary><p>Oui. Si tu utilises l’envoi par lien, ta clé secrète est chiffrée par le trousseau de macOS. Après une mise à jour, macOS peut redemander l’autorisation : choisis « Toujours autoriser ».</p></details>
          <details><summary>Où trouver le code source ?</summary><p>Sur GitHub : <a href="https://github.com/ericb59/ebsoft-packer">github.com/ericb59/ebsoft-packer</a>.</p></details>
        </div>
      </div>
    </section>

    <!-- Appel final -->
    <section class="final">
      <div class="wrap">
        <div class="card tilt-l">
          <img src="icon-192.png" alt="" width="120" height="120">
          <h2>Grignotin a faim. <em>Nourris-le.</em></h2>
          <p class="sub center">Gratuit, sans pub, sans compte. Tes collègues sous Windows te diront merci.</p>
          <a class="btn btn-mint" href="<?= h($dl) ?>"><span>Télécharger EBSoft Packer<small>macOS 13+ · Apple Silicon</small></span></a>
        </div>
      </div>
    </section>
  </main>

  <footer class="foot">
    <div class="wrap">
      <div class="cols">
        <div>
          <h2>EBSoft Packer</h2>
          <p>L’app Mac gratuite qui croque les miettes de macOS et emballe des zips propres pour Windows.</p>
        </div>
        <div>
          <h2>Liens</h2>
          <ul>
            <li><a href="<?= h($dl) ?>">Télécharger</a></li>
            <li><a href="https://github.com/ericb59/ebsoft-packer">Code source sur GitHub</a></li>
            <li><a href="https://ebsoft.studio">ebsoft.studio</a></li>
          </ul>
        </div>
        <div>
          <h2>Langue</h2>
          <ul>
            <li><span aria-current="true">Français</span></li>
            <li><a href="en/" hreflang="en" lang="en">English</a></li>
          </ul>
        </div>
      </div>
      <div class="legal">
        <p>© 2026 EBSoft. EBSoft Packer, Grignotin et Grillotine sont des créations d’EBSoft. Code source sous <a href="https://github.com/ericb59/ebsoft-packer/blob/main/LICENSE">licence MIT</a>.</p>
        <p>Mac, macOS, Finder, AirDrop et Spotlight sont des marques d’Apple Inc., déposées aux États-Unis et dans d’autres pays. Windows est une marque de Microsoft Corporation. Amazon S3 est une marque d’Amazon.com, Inc. Les autres marques citées appartiennent à leurs propriétaires respectifs. EBSoft Packer n’est ni affiliée ni approuvée par Apple, Microsoft ou Amazon.</p>
        <p>Illustrations créées avec GPT Image ; voix des personnages générées par synthèse vocale (OpenAI).</p>
        <p>Ce site n’utilise aucun cookie ni traceur.</p>
      </div>
    </div>
  </footer>

  <script src="assets/js/site.js" defer></script>
</body>
</html>
