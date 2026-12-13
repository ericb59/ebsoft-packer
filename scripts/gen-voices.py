#!/usr/bin/env python3
"""
Génère les répliques parlées de Grignotin (FR et EN) avec la synthèse vocale
d'OpenAI. Bibliothèque standard uniquement.

La clé n'est jamais affichée : elle vient de OPENAI_API_KEY ou d'un fichier
.openai-key dans un dossier parent (comme gen_image.py).

    python3 scripts/gen-voices.py            # génère ce qui manque, puis refait les versions livrées
    python3 scripts/gen-voices.py --force    # régénère tout chez OpenAI
    python3 scripts/gen-voices.py --finish   # refait seulement les versions livrées (sans OpenAI)

Les versions livrées passent par ffmpeg : blancs retirés, compression douce,
petite réverbération de pièce (convolution avec une réponse générée ici),
volume harmonisé. Grillotine utilise les mêmes enregistrements, montés
d'environ 3 demi-tons sans changer le débit.
"""
import argparse, json, math, os, random, shutil, struct, subprocess, sys, urllib.request, urllib.error, wave
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "design", "voices-raw")   # enregistrements bruts d'OpenAI
OUT = os.path.join(ROOT, "renderer", "voices")      # versions livrées : voices/<langue>/ (Grignotin)
OUT_G = os.path.join(OUT, "grillotine")              # et voices/grillotine/<langue>/
IR = os.path.join(ROOT, "design", "voice-room-ir.wav")  # réponse de la « pièce » pour la réverbération
RATE = 24000
PITCH_G = 1.22   # Grillotine : environ +3,4 demi-tons
REVERB = 4.0     # dosage de la réverbération : 0 = aucune, 1 = à peine perceptible, 6 = beaucoup trop
# Retire les blancs au début et à la fin (fondus très courts pour éviter les clics).
# Attention : le fondu de fin se fait sur le son inversé.
TRIM = ("silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.04,afade=t=in:d=0.008,"
        "areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.06,afade=t=in:d=0.03,areverse")
# Compression douce : la voix reste présente même quand elle chuchote ou crie.
COMP = "acompressor=threshold=-24dB:ratio=3:attack=4:release=110:knee=4:makeup=2"
# Après la réverbération : on coupe la queue sous -55 dB, puis on harmonise le volume.
TAIL = ("areverse,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.02,afade=t=in:d=0.04,areverse,"
        "loudnorm=I=-16:TP=-1.5:LRA=11")
# Lignes propres à un personnage (la réplique « hello » dit son nom).
ONLY_G = {"hello_g"}
MODEL = "gpt-4o-mini-tts"
VOICE = "fable"

CHARACTER = (
    "You are Grignotin, a small round purple cartoon monster who loves eating crumbs. "
    "Voice: high-pitched, slightly squeaky, with a cute little gravelly growl, like a character "
    "from a children's animated TV show. Very expressive, playful, comical, bouncy and fast. "
    "Keep it short and punchy, no pause before speaking."
)
LANG = {
    "fr": "Speak French with a natural accent from France.",
    "en": "Speak American English.",
}

# id : (texte FR, texte EN, émotion)
LINES = {
    "hello":       ("Salut ! Moi, c'est Grignotin !", "Hi there! I'm Grignotin!", "cheerful and friendly"),
    "hello_g":     ("Salut ! Moi, c'est Grillotine !", "Hi there! I'm Grillotine!", "cheerful, friendly and a little mischievous"),
    "hungry":      ("Ooooh ! À manger !", "Ooooh! Food!", "greedy, excited, mouth watering"),
    "yum":         ("Miam !", "Yum!", "delighted"),
    "nomnom":      ("Nom nom nom nom !", "Nom nom nom nom!", "munching with a full mouth, gleeful"),
    "pardon":      ("Oups ! Pardon !", "Oops! Excuse me!", "a bit embarrassed, just burped"),
    "tada":        ("Et voilà ! Tout propre !", "Ta-da! All clean!", "proud and triumphant"),
    "package":     ("Paquet prêt !", "Package ready!", "proud, like a delivery announcement"),
    "machine":     ("Hop, dans la machine !", "Into the machine!", "enthusiastic, busy worker"),
    "ohno":        ("Oh non…", "Oh no...", "sad and disappointed, deflated"),
    "tickle":      ("Hihi ! Ça chatouille !", "Hehe! That tickles!", "giggling uncontrollably"),
    "levelup":     ("Niveau supérieur ! Youpi !", "Level up! Woo-hoo!", "super excited, cheering"),
    "achievement": ("Succès débloqué !", "Achievement unlocked!", "excited and proud"),
    "yawn":        ("Aaaah… une petite sieste…", "Yaaawn... just a little nap...", "very sleepy, yawning"),
    "huh":         ("Hein ? Quoi ? Je dormais pas !", "Huh? What? I wasn't sleeping!", "startled, just woken up, flustered"),
    "seasick":     ("Ouh là là… j'ai le mal de mer…", "Whoa... I'm seasick...", "queasy and wobbly, about to be sick"),
    "usb":         ("Une clé USB ! Je la nettoie ?", "A USB drive! Shall I clean it?", "curious and eager"),
    "game":        ("Attrape les miettes !", "Catch the crumbs!", "playful, starting a game"),
    "yuck":        ("Beurk ! C'était un vrai fichier !", "Yuck! That was a real file!", "disgusted, spitting out"),
    "liftoff":     ("Décollage !", "Liftoff!", "shouting like an overexcited cartoon astronaut"),
    "cloud":       ("Hop, dans les nuages ! Le lien est prêt !", "Up in the clouds! Your link is ready!", "amazed and proud, a little breathless"),
}


def find_key():
    k = os.environ.get("OPENAI_API_KEY", "").strip()
    if k:
        return k
    d = ROOT
    while True:
        p = os.path.join(d, ".openai-key")
        if os.path.isfile(p):
            k = open(p, encoding="utf-8").read().strip()
            if k:
                return k
        parent = os.path.dirname(d)
        if parent == d:
            break
        d = parent
    sys.exit("Clé introuvable : créez un fichier .openai-key ou définissez OPENAI_API_KEY.")


def make_ir():
    """Réponse d'une petite pièce : le son direct, deux premiers échos discrets, puis une
    queue diffuse très courte (0,25 s). Avec REVERB = 4, le tout reste environ 12 dB
    sous le son direct : un peu d'air autour de la voix, sans effet de cathédrale."""
    rnd = random.Random(7)
    n = int(RATE * 0.25)
    ir = [0.0] * n
    ir[0] = 1.0
    for ms, g in ((14, 0.035), (23, -0.025)):
        ir[int(RATE * ms / 1000)] += g * REVERB
    lp = 0.0
    start = int(RATE * 0.012)
    for i in range(start, n):
        t = (i - start) / RATE
        lp = 0.55 * lp + 0.45 * rnd.uniform(-1, 1)   # bruit adouci (moins d'aigus)
        ir[i] += 0.0055 * REVERB * lp * math.exp(-t / 0.045)
    os.makedirs(os.path.dirname(IR), exist_ok=True)
    with wave.open(IR, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, v)) * 32767)) for v in ir))


def finish(lang, lid, who="grignotin"):
    """Fabrique la version livrée à partir de l'enregistrement brut (ffmpeg requis)."""
    src = os.path.join(RAW, lang, lid + ".mp3")
    dst = os.path.join(OUT if who == "grignotin" else OUT_G, lang, lid + ".mp3")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    pitch = f"asetrate={RATE * PITCH_G:.0f},aresample={RATE},atempo={1 / PITCH_G:.5f}," if who == "grillotine" else ""
    graph = (f"[0:a]aresample={RATE},{pitch}{TRIM},{COMP},apad=pad_dur=0.3[v];"
             f"[v][1:a]afir=dry=1:wet=1:irnorm=-1[r];[r]{TAIL}[out]")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", src, "-i", IR, "-filter_complex", graph,
                    "-map", "[out]", "-ar", str(RATE), "-ac", "1", "-codec:a", "libmp3lame", "-q:a", "4", dst],
                   check=True)


def finish_all():
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg introuvable : les versions livrées dans renderer/voices n'ont pas été refaites.")
    make_ir()
    for lid in LINES:
        for lang in ("fr", "en"):
            if lid not in ONLY_G and lid != "hello":
                finish(lang, lid, "grignotin")
                finish(lang, lid, "grillotine")
            elif lid == "hello":
                finish(lang, lid, "grignotin")
            else:
                finish(lang, lid, "grillotine")
    print("Versions livrées refaites dans renderer/voices et renderer/voices/grillotine.")


def speak(key, lang, lid, text, emotion, force):
    path = os.path.join(RAW, lang, lid + ".mp3")
    if os.path.isfile(path) and not force:
        return path, "déjà là"
    body = {
        "model": MODEL,
        "voice": VOICE,
        "input": text,
        "instructions": f"{CHARACTER} {LANG[lang]} Emotion: {emotion}.",
        "response_format": "mp3",
    }
    req = urllib.request.Request(
        "https://api.openai.com/v1/audio/speech",
        data=json.dumps(body).encode(),
        headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            data = r.read()
    except urllib.error.HTTPError as e:
        try:
            msg = json.load(e).get("error", {}).get("message", "")
        except Exception:
            msg = ""
        return path, f"ERREUR {e.code} {msg}"
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(data)
    return path, f"{len(data)} octets"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--finish", action="store_true", help="refaire seulement les versions livrées")
    a = ap.parse_args()
    if a.finish:
        finish_all()
        return
    key = find_key()
    jobs = []
    with ThreadPoolExecutor(max_workers=8) as pool:
        for lid, (fr, en, emo) in LINES.items():
            jobs.append(pool.submit(speak, key, "fr", lid, fr, emo, a.force))
            jobs.append(pool.submit(speak, key, "en", lid, en, emo, a.force))
        for j in jobs:
            path, status = j.result()
            print(os.path.relpath(path, ROOT), "→", status)
    finish_all()
    manifest = {lid: {"fr": fr, "en": en, "emotion": emo} for lid, (fr, en, emo) in LINES.items()}
    with open(os.path.join(ROOT, "design", "voices.json"), "w", encoding="utf-8") as f:
        json.dump({"model": MODEL, "voice": VOICE, "character": CHARACTER, "lines": manifest}, f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
