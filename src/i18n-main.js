'use strict';
/** Textes du processus principal (menus, dialogues, erreurs, notifications), en FR et EN. */

const T = {
  fr: {
    about: 'À propos d’EBSoft Packer',
    hide: 'Masquer EBSoft Packer',
    hideOthers: 'Masquer les autres',
    unhide: 'Tout afficher',
    quit: 'Quitter EBSoft Packer',
    file: 'Fichier',
    open: 'Choisir des dossiers, des zips ou des fichiers…',
    dest: 'Destination des zips…',
    finderAdd: 'Ajouter au clic droit du Finder…',
    finderRemove: 'Retirer du clic droit du Finder',
    settings: 'Réglages…',
    close: 'Fermer la fenêtre',
    edit: 'Édition',
    undo: 'Annuler', redo: 'Rétablir', cut: 'Couper', copy: 'Copier', paste: 'Coller', selectAll: 'Tout sélectionner',
    monster: 'Grignotin',
    background: 'Changer de décor',
    statsMenu: 'Le ventre de Grignotin',
    historyMenu: 'Paquets récents',
    window: 'Fenêtre', minimize: 'Réduire', zoom: 'Agrandir',
    help: 'Aide',
    helpItem: 'Aide d’EBSoft Packer',
    website: 'Site d’EBSoft Packer (ebsoft.studio/packer)',
    aboutCopyright: '© EBSoft 2026 · ebsoft.studio/packer — Le monstre qui croque les miettes de Mac',

    pickTitle: 'Qu’est-ce que je croque ?',
    pickMessage: 'Choisis des dossiers, des zips, ou des fichiers à envoyer par lien.',
    pickButton: 'Miam, ceux-là',
    pickFilter: 'Dossiers et zips',
    destTitle: 'Où dois-je poser les paquets zip ?',
    destMessage: 'Choisis où ranger les zips. Je retiendrai ce choix.',
    destButton: 'Poser les zips ici',

    errEmpty: 'Je n’ai rien reçu à manger…',
    errGone: (n) => `« ${n} » a disparu. Introuvable !`,
    errNotDir: (n) => `« ${n} » ? Moi je ne mange que des dossiers et des zips !`,
    errTooBig: (n) => `« ${n} » est trop gros (ou trop système) pour mon petit estomac.`,
    errBusy: 'Une bouchée à la fois, j’ai déjà la bouche pleine !',
    errAccess: 'Accès refusé : macOS ne me laisse pas toucher à ça.',
    errSpace: 'Plus de place sur le disque pour le paquet !',
    errMissing: 'Un fichier a disparu pendant que je travaillais.',
    errZipBad: 'Ce zip est abîmé ou illisible.',
    errZipLocked: 'Ce zip est protégé par un mot de passe : impossible de le croquer.',
    errOther: (m) => `Aïe, indigestion : ${m}`,
    errFinderDev: 'Installe d’abord l’app depuis le DMG, puis active le clic droit depuis l’app installée.',
    checkUpdates: 'Rechercher les mises à jour…',
    updNoReply: 'Le site des mises à jour ne répond pas. Vérifie ta connexion.',
    updStatus: (s) => `Le site des mises à jour a répondu ${s}.`,
    updBadReply: 'Réponse illisible du site des mises à jour.',
    updBadUrl: 'Adresse de mise à jour inattendue.',
    errEject: 'Je n’arrive pas à éjecter la clé : un fichier y est peut-être encore ouvert.',

    errFileOnly: (n) => `« ${n} » est un fichier seul : je peux l’envoyer par lien, mais pas le croquer ni l’emballer.`,
    s3ErrConfig: 'Le stockage S3 n’est pas encore réglé (Réglages → Envoi S3 et partage).',
    s3ErrEndpoint: 'Adresse du service invalide : elle doit commencer par https://',
    s3ErrBucketName: 'Nom de bucket invalide (lettres minuscules, chiffres, points et tirets).',
    s3ErrEmail: 'Cet e-mail ne ressemble pas à un e-mail.',
    s3ErrBucket: 'Bucket introuvable : vérifie son nom, la région et l’adresse du service.',
    s3ErrKey: 'Clé d’accès inconnue de ce service.',
    s3ErrSecret: 'Clé secrète incorrecte.',
    s3ErrDenied: 'Accès refusé : ces clés n’ont pas le droit d’écrire, de lire ou de supprimer dans ce bucket.',
    s3ErrRegion: 'Mauvaise région pour ce bucket.',
    s3ErrNetwork: 'Impossible de joindre le service : vérifie la connexion Internet et l’adresse.',
    s3ErrLink: (m) => `Fichier déposé, mais son lien ne s’ouvre pas (${m}).`,
    s3ErrVault: 'Le trousseau de macOS est indisponible : impossible de garder la clé secrète en sécurité.',
    s3ErrFolder: (n) => `« ${n} » est un dossier : il faut d’abord l’emballer.`,
    s3ErrCancelled: 'Envoi annulé.',
    s3NotifTitle: 'Lien prêt !',

    finderAction: 'Croquer avec EBSoft Packer',
    usbNotifTitle: 'Une clé USB !',
    usbNotifBody: (n) => `Grignotin peut nettoyer « ${n} » pour Windows.`,
    doneNotifTitle: 'Paquet prêt !',
    cleanNotifTitle: 'Tout propre !',

    trayTooltip: 'EBSoft Packer — dépose des dossiers ici',
    trayStats: (n, rank) => `${n.toLocaleString('fr-FR')} miettes croquées · ${rank}`,
    trayOpen: 'Ouvrir EBSoft Packer',
    trayRecent: 'Paquets récents',
    trayRecentEmpty: 'Aucun paquet pour l’instant',
    trayUsb: 'Clés USB',
    trayUsbNone: 'Aucune clé branchée',
    trayUsbClean: (n) => `Préparer « ${n} » pour Windows…`,
    ranks: ['Bébé grignoteur', 'Grignoteur du dimanche', 'Croqueur confirmé', 'Ogre des miettes', 'Terreur du .DS_Store', 'Légende du Finder'],
    ranksF: ['Bébé grignoteuse', 'Grignoteuse du dimanche', 'Croqueuse confirmée', 'Ogresse des miettes', 'Terreur du .DS_Store', 'Légende du Finder'],
  },
  en: {
    about: 'About EBSoft Packer',
    hide: 'Hide EBSoft Packer',
    hideOthers: 'Hide Others',
    unhide: 'Show All',
    quit: 'Quit EBSoft Packer',
    file: 'File',
    open: 'Choose folders, zips or files…',
    dest: 'Zip destination…',
    finderAdd: 'Add to Finder right-click menu…',
    finderRemove: 'Remove from Finder right-click menu',
    settings: 'Settings…',
    close: 'Close Window',
    edit: 'Edit',
    undo: 'Undo', redo: 'Redo', cut: 'Cut', copy: 'Copy', paste: 'Paste', selectAll: 'Select All',
    monster: 'Grignotin',
    background: 'Change scenery',
    statsMenu: 'Grignotin’s belly',
    historyMenu: 'Recent packages',
    window: 'Window', minimize: 'Minimize', zoom: 'Zoom',
    help: 'Help',
    helpItem: 'EBSoft Packer Help',
    website: 'EBSoft Packer website (ebsoft.studio/packer)',
    aboutCopyright: '© EBSoft 2026 · ebsoft.studio/packer — The monster that munches Mac crumbs',

    pickTitle: 'What shall I munch?',
    pickMessage: 'Choose folders, zips, or files to send as a link.',
    pickButton: 'Yum, these ones',
    pickFilter: 'Folders and zips',
    destTitle: 'Where should I put the zip packages?',
    destMessage: 'Choose where to save zips. I’ll remember it.',
    destButton: 'Put zips here',

    errEmpty: 'I didn’t get anything to eat…',
    errGone: (n) => `“${n}” is gone. Can’t find it!`,
    errNotDir: (n) => `“${n}”? I only eat folders and zip files!`,
    errTooBig: (n) => `“${n}” is too big (or too systemy) for my little tummy.`,
    errBusy: 'One bite at a time, my mouth is full!',
    errAccess: 'Access denied: macOS won’t let me touch that.',
    errSpace: 'No room left on the disk for the package!',
    errMissing: 'A file vanished while I was working.',
    errZipBad: 'This zip is damaged or unreadable.',
    errZipLocked: 'This zip is password-protected: I can’t munch it.',
    errOther: (m) => `Ouch, indigestion: ${m}`,
    errFinderDev: 'Install the app from the DMG first, then turn on the right-click menu from the installed app.',
    checkUpdates: 'Check for Updates…',
    updNoReply: 'The update site isn’t answering. Check your connection.',
    updStatus: (s) => `The update site answered ${s}.`,
    updBadReply: 'Unreadable answer from the update site.',
    updBadUrl: 'Unexpected update address.',
    errEject: 'I can’t eject the drive: a file may still be open on it.',

    errFileOnly: (n) => `“${n}” is a single file: I can send it as a link, but not munch or pack it.`,
    s3ErrConfig: 'S3 storage isn’t set up yet (Settings → S3 upload & sharing).',
    s3ErrEndpoint: 'Invalid service address: it must start with https://',
    s3ErrBucketName: 'Invalid bucket name (lowercase letters, digits, dots and dashes).',
    s3ErrEmail: 'That doesn’t look like an email address.',
    s3ErrBucket: 'Bucket not found: check its name, the region and the service address.',
    s3ErrKey: 'This service doesn’t know that access key.',
    s3ErrSecret: 'Wrong secret key.',
    s3ErrDenied: 'Access denied: these keys aren’t allowed to write, read or delete in this bucket.',
    s3ErrRegion: 'Wrong region for this bucket.',
    s3ErrNetwork: 'Can’t reach the service: check your Internet connection and the address.',
    s3ErrLink: (m) => `File uploaded, but its link won’t open (${m}).`,
    s3ErrVault: 'The macOS keychain is unavailable: I can’t keep the secret key safe.',
    s3ErrFolder: (n) => `“${n}” is a folder: it needs packing first.`,
    s3ErrCancelled: 'Upload cancelled.',
    s3NotifTitle: 'Link ready!',

    finderAction: 'Munch with EBSoft Packer',
    usbNotifTitle: 'A USB drive!',
    usbNotifBody: (n) => `Grignotin can clean “${n}” for Windows.`,
    doneNotifTitle: 'Package ready!',
    cleanNotifTitle: 'All clean!',

    trayTooltip: 'EBSoft Packer — drop folders here',
    trayStats: (n, rank) => `${n.toLocaleString('en-US')} crumbs munched · ${rank}`,
    trayOpen: 'Open EBSoft Packer',
    trayRecent: 'Recent packages',
    trayRecentEmpty: 'No packages yet',
    trayUsb: 'USB drives',
    trayUsbNone: 'No drive plugged in',
    trayUsbClean: (n) => `Prepare “${n}” for Windows…`,
    ranks: ['Baby nibbler', 'Sunday snacker', 'Seasoned muncher', 'Crumb ogre', '.DS_Store terror', 'Finder legend'],
    ranksF: ['Baby nibbler', 'Sunday snacker', 'Seasoned muncher', 'Crumb ogress', '.DS_Store terror', 'Finder legend'],
  },
};

const { rankIndex } = require('./progress');

/** Langue effective : réglage forcé, sinon langue du Mac (français → fr, sinon en). */
function resolveLang(setting, systemLangs) {
  if (setting === 'fr' || setting === 'en') return setting;
  const first = (systemLangs && systemLangs[0]) || 'en';
  return /^fr\b/i.test(first) ? 'fr' : 'en';
}

/**
 * Traducteur. Avec Grillotine, le nom change partout et les textes qui ont
 * une version au féminin (clé + « F », par exemple ranksF) la prennent.
 */
function translator(lang, who = 'grignotin') {
  const dict = T[lang] || T.en;
  const fem = who === 'grillotine';
  return (key, ...args) => {
    const k = fem && (dict[key + 'F'] !== undefined || T.en[key + 'F'] !== undefined) ? key + 'F' : key;
    const v = dict[k] !== undefined ? dict[k] : T.en[k];
    const out = typeof v === 'function' ? v(...args) : v;
    return fem && typeof out === 'string' ? out.replace(/Grignotin/g, 'Grillotine') : out;
  };
}

module.exports = { resolveLang, translator, rankIndex, T };
