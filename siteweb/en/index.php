<?php
// EBSoft Packer — presentation page (English). PHP 7.4+.
// Version, size and download link come from ../paquets.php (telechargements/mac folder).
require __DIR__ . '/../paquets.php';
$tous = paquets();
$p = $tous['mac'];
$v = derniere_version($tous);
$version = $v['version'] !== '' ? $v['version'] : '1.3.0';
$base = 'https://ebsoft.studio/packer/';
$dl = $p ? '../' . lien_compte($p) : 'https://github.com/ericb59/ebsoft-packer';
$dlAbs = $p ? $base . lien_compte($p) : $dl;
$taille = $p ? number_format($p['taille'] / 1048576, 0, '.', ',') . ' MB' : '';
$nouveautes = notes('notes-en.txt');
function h(string $s): string { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); }
?>
<!DOCTYPE html>
<html lang="en" data-base="../">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>EBSoft Packer — the free Mac app that munches .DS_Store files and packs clean zips for Windows</title>
  <meta name="description" content="EBSoft Packer is a free Mac app: its monster Grignotin removes .DS_Store, ._files and __MACOSX folders, builds clean zips for Windows and shares your files as links through your own S3 storage. No ads, no account.">
  <meta name="keywords" content="DS_Store, __MACOSX, remove .DS_Store, zip for Windows from Mac, clean zip, AppleDouble, macOS hidden files, USB drive Mac Windows, S3 file sharing, Backblaze B2, free Mac app">
  <meta name="author" content="EBSoft">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta name="theme-color" content="#ffd84d">
  <meta name="color-scheme" content="light">
  <meta name="format-detection" content="telephone=no">
  <link rel="canonical" href="https://ebsoft.studio/packer/en/">
  <link rel="alternate" hreflang="fr" href="https://ebsoft.studio/packer/">
  <link rel="alternate" hreflang="en" href="https://ebsoft.studio/packer/en/">
  <link rel="alternate" hreflang="x-default" href="https://ebsoft.studio/packer/en/">

  <!-- Icons -->
  <link rel="icon" href="../favicon.ico" sizes="48x48">
  <link rel="icon" type="image/png" sizes="32x32" href="../favicon-32.png">
  <link rel="icon" type="image/png" sizes="16x16" href="../favicon-16.png">
  <link rel="apple-touch-icon" href="../apple-touch-icon.png">
  <link rel="manifest" href="../site.webmanifest">
  <meta name="application-name" content="EBSoft Packer">
  <meta name="apple-mobile-web-app-title" content="EBSoft Packer">

  <!-- Sharing: Open Graph (Facebook, LinkedIn, WhatsApp, Slack, Discord…) -->
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="EBSoft Packer">
  <meta property="og:locale" content="en_US">
  <meta property="og:locale:alternate" content="fr_FR">
  <meta property="og:url" content="https://ebsoft.studio/packer/en/">
  <meta property="og:title" content="EBSoft Packer — the monster that munches your Mac’s crumbs">
  <meta property="og:description" content="Free Mac app: removes .DS_Store, ._files and __MACOSX, fixes accents and packs clean zips for Windows.">
  <meta property="og:image" content="https://ebsoft.studio/packer/assets/img/og-en.jpg">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Grignotin, the purple monster of EBSoft Packer, next to the app’s “Package ready!” screen.">
  <!-- Sharing: X / Twitter, Bluesky, Mastodon -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="EBSoft Packer — the monster that munches your Mac’s crumbs">
  <meta name="twitter:description" content="Free Mac app: removes .DS_Store and __MACOSX, packs clean zips for Windows.">
  <meta name="twitter:image" content="https://ebsoft.studio/packer/assets/img/og-en.jpg">
  <meta name="twitter:image:alt" content="Grignotin, the purple monster of EBSoft Packer, next to the app’s “Package ready!” screen.">

  <link rel="preload" href="../assets/img/grignotin.webp" as="image" type="image/webp">
  <link rel="stylesheet" href="../assets/css/site.css">

  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "name": "EBSoft Packer",
    "alternateName": "Grignotin",
    "description": "Free Mac app that removes macOS-specific files (.DS_Store, ._files, __MACOSX…), fixes accented names in zips and builds clean zips for Windows.",
    "url": "https://ebsoft.studio/packer/en/",
    "image": "https://ebsoft.studio/packer/icon-512.png",
    "screenshot": [
      "https://ebsoft.studio/packer/assets/img/shots/en/02-analyse.webp",
      "https://ebsoft.studio/packer/assets/img/shots/en/04-fin.webp"
    ],
    "applicationCategory": "UtilitiesApplication",
    "operatingSystem": "macOS 13 or later (Apple Silicon)",
    "softwareVersion": <?= json_encode($version) ?>,
<?php if ($taille !== ''): ?>
    "fileSize": <?= json_encode($taille) ?>,
<?php endif; ?>
    "inLanguage": ["en", "fr"],
    "isAccessibleForFree": true,
    "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" },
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
      { "@type": "Question", "name": "Is it really free?", "acceptedAnswer": { "@type": "Answer", "text": "Yes. No ads, no subscription, no account, no “Pro” version. Download it and start munching." } },
      { "@type": "Question", "name": "Can the app delete my real files?", "acceptedAnswer": { "@type": "Answer", "text": "No. It only touches technical files left by macOS and Windows. Useful hidden files such as .git, .env or .htaccess are kept by default. When a zip is repaired, the original goes to the Trash." } },
      { "@type": "Question", "name": "Why does macOS say it can’t verify the app?", "acceptedAnswer": { "@type": "Answer", "text": "EBSoft Packer is free and is not notarized by Apple. On first launch, open System Settings, Privacy & Security, then click “Open Anyway”." } },
      { "@type": "Question", "name": "Does it work on an Intel Mac?", "acceptedAnswer": { "@type": "Answer", "text": "The current version is built for Apple Silicon Macs (M1 and later) running macOS 13 Ventura or later." } },
      { "@type": "Question", "name": "Does “send as a link” go through your servers?", "acceptedAnswer": { "@type": "Answer", "text": "No. The app uploads the file to your own S3-compatible storage (Amazon S3, Backblaze B2, Cloudflare R2, Scaleway, OVH…). The link expires after the chosen time and the file is then deleted." } },
      { "@type": "Question", "name": "How do I create free S3 storage with Backblaze B2?", "acceptedAnswer": { "@type": "Answer", "text": "Create a B2 Cloud Storage account on backblaze.com (first 10 GB free), then a private bucket and note its region from the Endpoint (for example us-west-004). Create a Read and Write application key restricted to that bucket. In EBSoft Packer, open Settings, S3 upload & sharing, Set up: choose Backblaze B2, enter the region, bucket, keyID and applicationKey, then click Test." } }
    ]
  }
  </script>
</head>
<body>
  <a class="skip" href="#content">Skip to content</a>

  <header class="top">
    <div class="wrap">
      <a class="logo" href="./" aria-label="EBSoft Packer, home"><img src="../icon-192.png" alt="" width="44" height="44"><span><b>EBSoft</b>Packer</span></a>
      <nav class="nav" aria-label="Main navigation">
        <a href="#how">How it works</a>
        <a href="#features">Features</a>
        <a href="#fun">The fun part</a>
        <a href="#faq">FAQ</a>
        <span class="lang" aria-label="Language"><a href="../" hreflang="fr" lang="fr">FR</a><span aria-current="true">EN</span></span>
        <a class="btn btn-small" href="#download">Download</a>
      </nav>
    </div>
  </header>

  <main id="content">
    <!-- Hero -->
    <section class="hero">
      <div class="wrap">
        <div>
          <span class="kicker">🍪 100% free Mac app</span>
          <h1>The monster that <em>munches the crumbs</em> your Mac leaves behind.</h1>
          <p class="lead">You send a folder to someone on Windows… and they find <code>.DS_Store</code> files, <code>._files</code>, a <code>__MACOSX</code> folder and accents turned into gibberish. <strong>Grignotin</strong> gobbles up all those crumbs, then packs a spotless zip.</p>
          <div class="cta">
            <a class="btn" id="download" href="<?= h($dl) ?>">
              <svg class="apple" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.4.8 2.2-1.3 3.1-2.5c1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1zM13.9 5c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z"/></svg>
              <span>Download for Mac<small>Free · version <?= h($version) ?><?= $taille !== '' ? ' · ' . h($taille) : '' ?></small></span>
            </a>
            <a class="btn btn-paper" href="#how">See how it works</a>
          </div>
          <ul class="badges">
            <li>No ads</li>
            <li>No account</li>
            <li>Nothing sent to us</li>
            <li>English &amp; French</li>
          </ul>
          <p class="req">macOS 13 Ventura or later · Apple Silicon Mac (M1 and later)</p>
        </div>
        <div class="stage" aria-label="Grignotin, the mascot">
          <span class="crumb" style="left: 4%; top: 14%" aria-hidden="true">.DS_Store</span>
          <span class="crumb" style="left: 0; top: 64%" aria-hidden="true">__MACOSX/</span>
          <span class="crumb" style="right: 2%; top: 74%" aria-hidden="true">._holiday.jpg</span>
          <span class="crumb" style="right: 8%; top: 46%" aria-hidden="true">Thumbs.db</span>
          <p class="bubble" aria-live="polite">Click me, I’m hungry!</p>
          <button class="mascot" type="button" aria-label="Feed Grignotin a crumb"><img src="../assets/img/grignotin.webp" alt="Grignotin, a small purple horned monster with its mouth wide open" width="640" height="640"></button>
        </div>
      </div>
    </section>

    <!-- The problem -->
    <section>
      <div class="wrap problem">
        <div>
          <h2>Your Mac leaves <em>crumbs</em> everywhere.</h2>
          <p class="sub">macOS quietly drops technical files into every folder: Finder view settings, tags, previews… On your Mac, they’re invisible. But as soon as the folder goes to Windows, a USB drive or a server, everyone sees them.</p>
          <p>And zips made with the Finder add their own twist: a duplicate <code>__MACOSX</code> folder and names like <code>CafeÌ_creÌ€me.pdf</code> instead of <code>Café_crème.pdf</code>.</p>
        </div>
        <div class="card winbox tilt-r" role="img" aria-label="Example folder opened on Windows, with its junk files crossed out">
          <div class="winbar">📁 Holiday photos (seen on Windows) <span aria-hidden="true">— ▢ ✕</span></div>
          <ul class="files">
            <li class="junk">.DS_Store</li>
            <li class="junk">__MACOSX</li>
            <li class="junk">._sunset.jpg</li>
            <li>sunset.jpg</li>
            <li class="junk">._crêpe-menu.pdf</li>
            <li class="weird">cre╠Çpe-menu.pdf</li>
            <li class="junk">Icon?</li>
          </ul>
        </div>
      </div>
    </section>

    <!-- How it works -->
    <section id="how">
      <div class="wrap">
        <div class="center">
          <h2>Three things, <em>done right</em></h2>
          <p class="sub">Drop folders, zips or files on the window, on the Dock icon or in the menu bar. Grignotin counts the crumbs, then you choose what he does with them.</p>
        </div>
        <div class="actions3">
          <div class="card act tomato">
            <span class="ico" aria-hidden="true">🧹</span>
            <h3>1. Munch the crumbs</h3>
            <p>The folder is cleaned in place, subfolders included.</p>
            <ul class="ticks">
              <li>Removes <code>.DS_Store</code>, <code>._files</code>, <code>__MACOSX</code>, <code>Icon⏎</code> and the other macOS technical files.</li>
              <li>Also eats Windows crumbs: <code>Thumbs.db</code>, <code>desktop.ini</code>…</li>
              <li>Never touches your real files, nor useful hidden files (<code>.git</code>, <code>.env</code>…).</li>
              <li>Perfect before copying to a USB drive, a shared disk or a server.</li>
            </ul>
          </div>
          <div class="card act mint">
            <span class="ico" aria-hidden="true">📦</span>
            <h3>2. Build a clean zip</h3>
            <p>Your folder stays untouched: the ZIP-O-MATIC 3000 builds a zip next to it.</p>
            <ul class="ticks">
              <li>No junk files in the archive.</li>
              <li>Accents readable on Windows: no more <code>CafeÌ</code>.</li>
              <li>Forbidden characters (<code>? * : |</code>…) and Windows reserved names fixed inside the zip.</li>
              <li>A zip already made with the Finder? Drop it: it gets repaired.</li>
            </ul>
          </div>
          <div class="card act sky">
            <span class="ico" aria-hidden="true">🚀</span>
            <h3>3. Share as a link</h3>
            <p>The file, zip or folder goes to your online storage, and you get a link to send.</p>
            <ul class="ticks">
              <li>The link lasts 1 h, 24 h, 3 days or 7 days; then the app deletes the file from the storage.</li>
              <li>Send it by Mail with your message, copy the link or use the macOS share menu.</li>
              <li>The recipient installs nothing: one click and the download starts.</li>
            </ul>
            <p class="need"><strong>You provide: your own S3-compatible storage</strong> (Backblaze B2, Amazon S3, Cloudflare R2, Scaleway, OVHcloud, Wasabi…). The app has no server: your files only go through your storage. <a href="#faq-b2">Create free storage with Backblaze B2</a></p>
          </div>
        </div>
      </div>
    </section>

    <!-- Screenshots -->
    <section id="screenshots">
      <div class="wrap">
        <h2 class="center">In real life, <em>it looks like this</em></h2>
        <p class="sub center">One window, one monster, three big buttons. No endless menus.</p>
        <div class="shots">
          <figure class="shot"><img src="../assets/img/shots/en/02-analyse.webp" alt="Scan screen: 8 Mac crumbs found in the “Holiday photos” folder, with the Munch, Pack and Send as a link buttons" width="620" height="860" loading="lazy"><figcaption>Grignotin counts the crumbs</figcaption></figure>
          <figure class="shot"><img src="../assets/img/shots/en/03-machine.webp" alt="The ZIP-O-MATIC 3000 packs the folder while Grignotin munches a .DS_Store" width="620" height="860" loading="lazy"><figcaption>The ZIP-O-MATIC 3000 at work</figcaption></figure>
          <figure class="shot"><img src="../assets/img/shots/en/04-fin.webp" alt="“Package ready!” screen with confetti and the Finder, Share and Send as a link buttons" width="620" height="860" loading="lazy"><figcaption>Package ready, confetti included</figcaption></figure>
        </div>
      </div>
    </section>

    <!-- Features -->
    <section id="features">
      <div class="wrap">
        <h2>Small monster, <em>big features</em></h2>
        <p class="sub">Behind the goofy face is a real work tool for designers, developers, teachers and anyone who swaps files with PCs.</p>
        <div class="features">
          <div class="card feat"><h3><span aria-hidden="true">🔑</span>Clean USB drives</h3><p>Plug in a drive: Grignotin offers to clean it, stop Spotlight from scattering its files there, then eject it.</p></div>
          <div class="card feat"><h3><span aria-hidden="true">🖱️</span>Finder right-click</h3><p>A “Munch with EBSoft Packer” Quick Action: select folders, right-click, off you go.</p></div>
          <div class="card feat"><h3><span aria-hidden="true">📌</span>In the menu bar</h3><p>Drop folders on the little icon, even with the window closed. Grignotin chews while he works.</p></div>
          <div class="card feat"><h3><span aria-hidden="true">🕘</span>Recent packages</h3><p>Your last 10 zips stay close at hand: show in Finder, share, send as a link, move to the Trash.</p></div>
          <div class="card feat"><h3><span aria-hidden="true">☁️</span>My uploads</h3><p>Find your active links with their expiry date, and remove a file from the storage early if needed.</p></div>
          <div class="card feat"><h3><span aria-hidden="true">✋</span>“Cancel” button</h3><p>Started a huge zip by mistake? Stop the machine: the half-made zip is thrown away, nothing else moves.</p></div>
        </div>
      </div>
    </section>

    <!-- What gets eaten -->
    <section>
      <div class="wrap">
        <h2 class="center">Grignotin’s <em>menu of the day</em></h2>
        <p class="sub center">Only technical files nobody will miss.</p>
        <div class="menu">
          <div class="card tilt-l">
            <h3>🍎 Mac crumbs</h3>
            <ul class="chips">
              <li>.DS_Store</li><li>._* (AppleDouble)</li><li>__MACOSX/</li><li>Icon⏎</li><li>.localized</li><li>.Spotlight-V100/</li><li>.Trashes/</li><li>.fseventsd/</li><li>.TemporaryItems/</li><li>.DocumentRevisions-V100/</li><li>.AppleDouble/</li><li>.apdisk</li><li>.VolumeIcon.icns</li><li>Time Machine</li>
            </ul>
          </div>
          <div class="card tilt-r">
            <h3>🪟 Windows crumbs</h3>
            <ul class="chips">
              <li>Thumbs.db</li><li>ehthumbs.db</li><li>desktop.ini</li><li>$RECYCLE.BIN/</li>
            </ul>
            <p class="keep"><strong>Never on the menu by default:</strong> your useful hidden files such as <code>.git</code>, <code>.env</code> or <code>.htaccess</code>. There’s a setting to munch them too, if you really insist.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- The fun part -->
    <section id="fun">
      <div class="wrap">
        <h2>A serious tool that <em>doesn’t take itself seriously</em></h2>
        <p class="sub">Cleaning folders is rarely the highlight of anyone’s day. So we put a monster in it.</p>
        <div class="fun">
          <div class="card">
            <h3>Grignotin… or Grillotine!</h3>
            <p>Pick your character in Settings: Grignotin, the purple monster, or his turquoise cousin Grillotine, with her pink polka-dot bow. Both talk (in English or French) and have their own personality.</p>
            <div class="duo">
              <figure><img src="../assets/img/shots/en/01-accueil.webp" alt="Grignotin in the kitchen scene" width="620" height="860" loading="lazy"><figcaption>Grignotin</figcaption></figure>
              <figure><img src="../assets/img/shots/en/06-grillotine-reglages.webp" alt="Grillotine and the Settings screen, in the funfair scene" width="620" height="860" loading="lazy"><figcaption>Grillotine</figcaption></figure>
            </div>
          </div>
          <div class="card">
            <h3>He grows with every meal</h3>
            <p>The more crumbs he munches, the more he ranks up and earns accessories. Then you choose which ones he wears from his wardrobe.</p>
            <table class="ranks">
              <thead><tr><th scope="col">Rank</th><th scope="col">Crumbs</th><th scope="col">Gift</th></tr></thead>
              <tbody>
                <tr><td>Baby nibbler</td><td>0</td><td>—</td></tr>
                <tr><td>Sunday snacker</td><td>200</td><td>🍼 bib</td></tr>
                <tr><td>Seasoned muncher</td><td>1,000</td><td>🧑‍🍳 chef’s hat</td></tr>
                <tr><td>Crumb ogre</td><td>5,000</td><td>🍴 giant fork</td></tr>
                <tr><td>.DS_Store terror</td><td>25,000</td><td>👑 crown</td></tr>
                <tr><td>Finder legend</td><td>100,000</td><td>🦸 cape</td></tr>
              </tbody>
            </table>
            <ul class="bullets">
              <li><span aria-hidden="true">🏆</span>15 achievements to unlock, like “Archaeologist” (10 <code>__MACOSX</code> folders dug up) or “Night owl”.</li>
              <li><span aria-hidden="true">🕹️</span>A hidden mini-game: type <kbd>yum</kbd> on the keyboard and catch the crumbs… without biting the real files.</li>
              <li><span aria-hidden="true">😴</span>He naps when you’re idle, and gets seasick if you shake the window.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- Privacy and install -->
    <section>
      <div class="wrap two">
        <div class="card">
          <h2>🔒 Your files <em>stay with you</em></h2>
          <ul class="bullets">
            <li><span aria-hidden="true">🏠</span>Everything happens on your Mac. The app doesn’t contact any EBSoft server.</li>
            <li><span aria-hidden="true">🙈</span>No usage stats, no trackers, no ads, no account.</li>
            <li><span aria-hidden="true">☁️</span>Only “send as a link” uses the Internet, to <strong>your</strong> S3 storage. Your secret key is encrypted by the macOS keychain.</li>
            <li><span aria-hidden="true">🗑️</span>When a zip is repaired, the original goes through the Trash.</li>
          </ul>
        </div>
        <div class="card" id="install">
          <h2>📥 Install in <em>1 minute</em></h2>
          <ol class="steps">
            <li><a href="<?= h($dl) ?>">Download the .dmg file</a>, open it and drag <strong>EBSoft Packer</strong> into the Applications folder.</li>
            <li>Launch the app. macOS warns that it can’t verify the developer: that’s normal for a free app not notarized by Apple.</li>
            <li>Open <strong>System Settings → Privacy &amp; Security</strong>, then click <strong>“Open Anyway”</strong>. Grignotin says hello!</li>
          </ol>
<?php if ($nouveautes !== ''): ?>
          <p class="news"><strong>New in version <?= h($version) ?>:</strong> <?= nl2br(h($nouveautes)) ?></p>
<?php endif; ?>
          <p class="note">Requirements: macOS 13 Ventura or later, Apple Silicon Mac (M1, M2, M3, M4…). The app speaks English and French, following your Mac’s language.</p>
        </div>
      </div>
    </section>

    <!-- FAQ -->
    <section id="faq">
      <div class="wrap">
        <h2 class="center">Frequently asked <em>questions</em></h2>
        <div class="faq">
          <details><summary>Is it really free?</summary><p>Yes. No ads, no subscription, no account, no “Pro” version. Download it and start munching.</p></details>
          <details><summary>Can the app delete my real files?</summary><p>No. It only touches the macOS and Windows technical files listed above. Useful hidden files (<code>.git</code>, <code>.env</code>, <code>.htaccess</code>…) are kept by default. When a zip is repaired, the original goes to the Trash: you can always get it back.</p></details>
          <details><summary>Why does macOS say it can’t verify the app?</summary><p>EBSoft Packer is free and isn’t notarized by Apple (that’s a paid service). On first launch, open System Settings → Privacy &amp; Security, then click “Open Anyway”. After that, you’re set.</p></details>
          <details><summary>Does it work on an Intel Mac?</summary><p>The current version is built for Apple Silicon Macs (M1 and later) running macOS 13 Ventura or later.</p></details>
          <details><summary>Does “send as a link” go through your servers?</summary><p>No. The app uploads the file to your own S3-compatible storage: Amazon S3, Backblaze B2, Cloudflare R2, Scaleway, OVH, Wasabi… The link expires after the time you choose (7 days at most) and the file is then deleted from the storage.</p></details>
          <details id="faq-b2"><summary>How do I create free S3 storage with Backblaze B2?</summary>
            <p>Backblaze B2 gives you the first 10 GB of storage: plenty for sharing zips now and then. It takes about 5 minutes.</p>
            <ol class="steps">
              <li><strong>Create a “B2 Cloud Storage” account</strong> on <a href="https://www.backblaze.com" rel="noopener">backblaze.com</a>. If you’re offered a region, pick the one closest to you (<em>EU Central</em> in Europe). Then confirm your email address.</li>
              <li><strong>Create a bucket</strong>: B2 Cloud Storage → Buckets → <em>Create a Bucket</em>. Give it a unique name (for example <code>packer-camille-2026</code>) and keep it <em>Private</em>. Note the <em>Endpoint</em> line, for example <code>s3.us-west-004.backblazeb2.com</code>: the middle part, here <code>us-west-004</code>, is your region.</li>
              <li><strong>Create an access key</strong>: Application Keys → <em>Add a New Application Key</em>. Name it, restrict it to your bucket, choose <em>Read and Write</em>, then <em>Create New Key</em>. Copy the <code>keyID</code> and the <code>applicationKey</code> right away: the second one will never be shown again.</li>
              <li><strong>In EBSoft Packer</strong>: Settings → S3 upload &amp; sharing → <em>Set up</em>. Provider: <em>Backblaze B2</em>; Region: <code>us-west-004</code> (the service address fills itself in); Bucket: its name; Access Key ID: the keyID; Secret key: the applicationKey.</li>
              <li>Click <strong>Test</strong>: Grignotin uploads a tiny file, checks the link, then deletes it. If everything’s fine, you’re ready!</li>
            </ol>
            <p class="note">Beyond the free tier, Backblaze charges for storage and part of the downloads: check their pricing. Since the app deletes each file when its link expires, your bucket stays almost empty.</p>
          </details>
          <details><summary>My Mac asks for keychain access after an update. Is that normal?</summary><p>Yes. If you use “send as a link”, your secret key is encrypted by the macOS keychain. After an update, macOS may ask again: choose “Always Allow”.</p></details>
          <details><summary>Where can I find the source code?</summary><p>On GitHub: <a href="https://github.com/ericb59/ebsoft-packer">github.com/ericb59/ebsoft-packer</a>.</p></details>
        </div>
      </div>
    </section>

    <!-- Final call -->
    <section class="final">
      <div class="wrap">
        <div class="card tilt-l">
          <img src="../icon-192.png" alt="" width="120" height="120">
          <h2>Grignotin is hungry. <em>Feed him.</em></h2>
          <p class="sub center">Free, no ads, no account. Your Windows colleagues will thank you.</p>
          <a class="btn btn-mint" href="<?= h($dl) ?>"><span>Download EBSoft Packer<small>macOS 13+ · Apple Silicon</small></span></a>
        </div>
      </div>
    </section>
  </main>

  <footer class="foot">
    <div class="wrap">
      <div class="cols">
        <div>
          <h2>EBSoft Packer</h2>
          <p>The free Mac app that munches macOS crumbs and packs clean zips for Windows.</p>
        </div>
        <div>
          <h2>Links</h2>
          <ul>
            <li><a href="<?= h($dl) ?>">Download</a></li>
            <li><a href="https://github.com/ericb59/ebsoft-packer">Source code on GitHub</a></li>
            <li><a href="https://ebsoft.studio">ebsoft.studio</a></li>
          </ul>
        </div>
        <div>
          <h2>Language</h2>
          <ul>
            <li><a href="../" hreflang="fr" lang="fr">Français</a></li>
            <li><span aria-current="true">English</span></li>
          </ul>
        </div>
      </div>
      <div class="legal">
        <p>© 2026 EBSoft. EBSoft Packer, Grignotin and Grillotine are creations of EBSoft. Source code under the <a href="https://github.com/ericb59/ebsoft-packer/blob/main/LICENSE">MIT license</a>.</p>
        <p>Mac, macOS, Finder, AirDrop and Spotlight are trademarks of Apple Inc., registered in the U.S. and other countries. Windows is a trademark of Microsoft Corporation. Amazon S3 is a trademark of Amazon.com, Inc. Other trademarks mentioned belong to their respective owners. EBSoft Packer is not affiliated with or endorsed by Apple, Microsoft or Amazon.</p>
        <p>Illustrations made with GPT Image; character voices generated with text-to-speech (OpenAI).</p>
        <p>This site uses no cookies or trackers.</p>
      </div>
    </div>
  </footer>

  <script src="../assets/js/site.js" defer></script>
</body>
</html>
