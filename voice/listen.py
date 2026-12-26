"""Sound in, words out.

Blob (src/ears.js) starts this program and talks to it in lines of JSON:

    {"do": "load"}                         get ready: from now on he waits for his name (with "words": true only for the button)
    {"do": "begin"}                        you pressed talk
    {"do": "sound", "data": "<base64>"}    a tenth of a second of sound, again and again
    {"do": "end"}                          you stopped: write down everything
    {"do": "cancel"}                       throw it away
    {"do": "name", "data": "<base64>"}     a few words from the room: did somebody say "hey Blob"?
                                           (with "talking": true Blob is speaking itself: what was said? You may be cutting in)

It answers in lines of JSON too: {"partial": "what you said so"} while you talk, then {"text": "what you said."}
Nothing is saved and nothing leaves the PC: the speech models run right here.

There are three of them. Parakeet (NVIDIA) writes down what you say: big, but it goes through a sentence more than ten times
faster than you say it. For "hey Blob" two small ones listen, and only when somebody speaks: a tiny one that knows the name in all
kinds of accents, and Whisper tiny, which says how well the sound fits the name. When both say yes it is yes. When only one does, as
happens with a fan on or people talking, Parakeet writes down what it heard and decides. So all three stay awake while he listens for
his name: a model that has to be fetched first makes you wait, and then he seems deaf.
"""
import base64
import json
import math
import os
import queue
import re
import sys
import threading
import time
import unicodedata

os.environ.setdefault("OMP_NUM_THREADS", "1")       # numpy only does small sums here
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
os.environ.setdefault("KMP_BLOCKTIME", "0")         # a thread with nothing to do sleeps at once. Waiting wide awake cost more than the work
os.environ.setdefault("ONEDNN_PRIMITIVE_CACHE_CAPACITY", "0")
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
import numpy as np

HOME = os.path.join(os.path.expanduser("~"), ".cache", "speech")
WORDS = os.path.join(HOME, "parakeet-v3")
SPOT = os.path.join(HOME, "kws", "sherpa-onnx-kws-zipformer-gigaspeech-3.3M-2024-01-01")
RATE = 16000                    # samples a second: what the models were trained on
PAUSE = 0.28                    # seconds of quiet after which what you said until then stays as it is
BREATH = 0.45                   # seconds between two words: a new part begins, and that may be somebody else
AFTER_ALL = 0.28                # the same after a finished sentence: somebody else often begins right there
SOFT = 0.38                     # of how loud you are: softer than this may be somebody else. It stays, and Claude hears that it was soft
FAR = 0.15                      # softer than this is a video in the background: only that is left out
SHOUT = 0.25                    # louder than anybody talks to a PC: then how loud it was says nothing about who you are
PIECE = 9                       # seconds: longer than this, and it is cut at the next pause. So a long story stays quick
CALL = " Hey Blob"              # its name
HEY, BLOB = -9.0, -6.0          # how well a sound must fit the two words (see fits). Tried out on 252 recordings in six voices
# How the tiny listener spells the name, in all kinds of accents. Too many things sound like this: that is why it is checked.
SPELLED = """HEY BLOB|HI BLOB|A BLOB|HEY BLOG|A BLOG|HAY BLOB|HE BLOG|HEY BLOOD|A BLOOD|A LOVER|A LOVE|HEY LOVE|THEY LOVE|A BLUB|A BLAVER|A LIB
A LIBRA|HABLO|HABILE|A BLAB|A BLAH|A GLOBE|HEY GLOBE|HEY LOB|A LEVEL|AND BLOG|HATE BLOB|OKAY BLOB|OKAY BLOG|HEY BLOCK|A BLOCK|HABOVE
E BLOB|EH BLOB|AY BLOB|THE BLOB|A BLOBE|E BLOG|EBLOB|ABLOB|A BLUFF|HEBLO|HE BLOB|EH BLOW|A BLOW|HE BLOW|E BLOW""".replace("\n", "|").split("|")
NAME = re.compile(r"(?:^|[.!?,]\s+)\W*(?:hey|hi|hay|hei|ey|pay|paid|okay|ok|yo|hello|he|eh|et|dis|salut|coucou)\W+(?:the\W+|le\W+)?(?:blob|blobb|blobs|bob|blop|glob|blab|bloop|plop|blub|lob|blobby|blah|globe)\b[\s,.!?:-]*(.*)$", re.I | re.S)
# The same when one of the small ones thinks it was the name, and the big one wrote down something like it: "hey vlog", "okay so hey blab".
# After a real "hey" more words count than after "a" or "okay": "a blood test" and "okay, block him" are no call.
LIKE = re.compile(r"^\W*(?:\w+\W+){0,3}?(?:(?:hey|hi|hay|hei|ey|eh|et|dis|salut|coucou)\W+(?:the\W+|le\W+)?(?!blood[yi]|blow out|blah blah|black|blouse|pla[cnsty]|gla[sn]|glob|love\b.{3})(?:[bvgp]l[aou]\w{0,5}|v?lab|lob|gob|long|love|lave)|(?:a|aye?|pay|okay|ok|yo|hello|he|il)\W+(?:the\W+|le\W+)?[bv]l[aou]bb?s?)\b", re.I)
STOP = re.compile(r"^\W*(?:(?:hey|okay|ok)\W+)?(?:blob\W+)?(?:please\W+)?(?:stop|quiet|be quiet|enough|shut up|sh+|that's enough|okay stop|arrete(?: toi|-toi)?|tais-toi|chut+|silence|ca suffit|c'est bon)\b.{0,14}$", re.I)
EMPTY = {"", "mm", "mhm", "mm-hmm", "uh", "um", "hmm", "you", "thank you"}   # what is written when there is only a noise

loaded = {}                     # the models that are loaded, by name
loading = threading.Lock()      # one at a time
writing = threading.Lock()
turn = 0                        # goes up with every new sentence, so that an old one can't answer for it
used = 0.0                      # when the big model last did something


def tell(**answer):
    """One line back to Blob."""
    with writing:
        try:
            sys.stdout.write(json.dumps(answer) + "\n")
            sys.stdout.flush()
        except OSError:
            os._exit(0)         # Blob is gone, so there is nobody to listen for


def there(folder, *names):
    """The files of a model. Without them it says so in words that help."""
    out = [os.path.join(folder, n) for n in names]
    for f in out:
        if not os.path.exists(f):
            raise FileNotFoundError(f"a part of the speech model is missing: {f}")
    return out


def load(what):
    """A model, loaded the first time it is needed."""
    with loading:
        if what not in loaded:
            if what == "words":
                import sherpa_onnx
                enc, dec, join, tok = there(WORDS, "encoder.int8.onnx", "decoder.int8.onnx", "joiner.int8.onnx", "tokens.txt")
                m = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=enc, decoder=dec, joiner=join, tokens=tok, model_type="nemo_transducer",
                                                                  num_threads=max(2, min(4, (os.cpu_count() or 4) // 2)), decoding_method="greedy_search")
                recognise(m, np.zeros(RATE, dtype=np.float32))      # the first time is slow: do it now
            elif what == "spot":
                import sherpa_onnx
                end = "epoch-12-avg-2-chunk-16-left-64"
                enc, dec, join, tok = there(SPOT, f"encoder-{end}.int8.onnx", f"decoder-{end}.onnx", f"joiner-{end}.int8.onnx", "tokens.txt")
                m = sherpa_onnx.KeywordSpotter(encoder=enc, decoder=dec, joiner=join, tokens=tok, keywords_file=spellings(tok), num_threads=1, max_active_paths=4)
            else:
                from faster_whisper import WhisperModel
                try:                                            # it is on the disk already: don't ask the internet first
                    m = WhisperModel("tiny.en", device="cpu", compute_type="int8", cpu_threads=2, local_files_only=True)
                except Exception:
                    m = WhisperModel("tiny.en", device="cpu", compute_type="int8", cpu_threads=2)
                fits(m, np.zeros(RATE, dtype=np.float32))
            loaded[what] = m
        return loaded[what]


def spellings(tokens):
    """The name in the pieces of words the tiny listener knows, in a file, which is how it wants them."""
    with open(tokens, encoding="utf-8") as f:
        known = {line.split(" ")[0] for line in f}
    rows = []
    for name in SPELLED:
        out = []
        for word in name.split():
            word = "\u2581" + word
            while word:
                n = next(n for n in range(len(word), 0, -1) if word[:n] in known)
                out.append(word[:n])
                word = word[n:]
        rows.append(f"{' '.join(out)} :3.0 #0.05 @{name.replace(' ', '_')}")
    import tempfile
    path = os.path.join(tempfile.gettempdir(), "blob-names.txt")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(rows) + "\n")
    return path


def sound(pieces):
    """Bytes from Blob, as numbers between -1 and 1."""
    return np.frombuffer(b"".join(pieces), dtype=np.int16).astype(np.float32) / 32768.0


def recognise(m, audio, parts=False):
    """The words in a piece of sound. With parts: taken apart, each with how loud it was."""
    global used
    used = time.monotonic()
    s = m.create_stream()
    s.accept_waveform(RATE, louder(audio) if parts else audio)     # who said it is judged by the volume it came in
    m.decode_stream(s)
    text = s.result.text.strip()
    if text.lower().strip(" .!?,") in EMPTY:
        text = ""
    if not parts:
        return text
    return apart(list(s.result.tokens), list(s.result.timestamps), audio) if text else []


def apart(tokens, times, audio):
    """The words in parts, to find out which are yours and which are a video or somebody else in the room.

    The model writes down every voice it hears, also one that is twenty times softer than yours: "What's my brief today? Let's
    keep that." So the words are taken apart where there is a pause between them, each part with how loud it was and whether it
    lasted half a second: a bump on the desk is no voice. Whose they are is judged later, over everything that was said (judged).
    """
    parts = []                                              # [first, last, the words]
    for word, t in zip(tokens, times):
        if parts and not any(c.isalnum() for c in word):    # a full stop is written halfway the silence: it is no sound
            parts[-1][2] += word
        elif parts and t - parts[-1][1] < (AFTER_ALL if parts[-1][2].rstrip()[-1:] in tuple(".?!") else BREATH):
            parts[-1][1], parts[-1][2] = t, parts[-1][2] + word
        else:
            parts.append([t, t, word])
    loud = levels(audio)
    for p in parts:
        here = loud[max(0, int((p[0] - 0.1) * 20)):int((p[1] + 0.35) * 20) + 1]
        p += [float(np.percentile(here, 75)) if len(here) else 0.0, len(here) > 9]
    return [(p[3], p[2].strip(), p[4]) for p in parts]


def judged(parts):
    """Every part with what it is: "you", "maybe" (much softer than the rest) or "not" (a video far away).

    Your words must never get lost, and how loud somebody is says little: you walk away from the PC, or somebody screams. So
    the measure is not the loudest sound but the loudest voice that said a good part of it (a fifth of the letters at least). When
    that one is louder than anybody talks to a PC, nobody is judged by it. And when most of it would go, nothing goes.
    """
    parts = [p for p in parts if p[1]]
    size = [sum(c.isalnum() for c in text) for _, text, _ in parts]
    you, sofar = 0.0, 0
    for (loud, _, long), n in sorted(zip(parts, size), key=lambda x: -x[0][0]):
        sofar += n
        if long and sofar * 5 >= sum(size):
            you = loud
            break
    if you > SHOUT:
        you = 0.0
    far = [loud < you * FAR for loud, _, _ in parts]
    if sum(n for n, f in zip(size, far) if f) * 2 >= sum(size):
        far = [False] * len(parts)
    return [("not" if f else "maybe" if loud < you * SOFT else "you", text) for (loud, text, _), f in zip(parts, far)]


def steps(m, audio):
    """A piece of sound the way Whisper wants it: a hundred steps a second. It always works through thirty seconds, and fills up
    what is missing with silence. Given only what was said and one second more, it does the same work four to eight times faster."""
    f = m.feature_extractor(audio)
    need = (int(len(audio) / RATE * 100) + 199) // 100 * 100        # whole seconds
    f = f[:, :need] if f.shape[1] >= need else np.pad(f, ((0, 0), (0, need - f.shape[1])), constant_values=f.min())
    return m.encode(f.astype(np.float32)), need


def fits(m, audio):
    """How well does "Hey Blob" fit this sound? Two numbers, for "hey" and for "Blob": 0 is perfect, -10 is something else.

    Asking the model what was said and looking for the name in it goes wrong often: with an accent it writes "A blob" or "Hey
    block". So it is asked the other way round: suppose somebody said "Hey Blob", how likely is this sound then?
    """
    from faster_whisper.tokenizer import Tokenizer
    tok = Tokenizer(m.hf_tokenizer, False, task="transcribe", language="en")
    heard, need = steps(m, audio)
    p = m.model.align(heard, tok.sot_sequence, [tok.encode(CALL)], [need // 2])[0].text_token_probs
    p = [math.log(max(x, 1e-6)) for x in p]
    return p[0], sum(p[1:3]) / 2                            # Hey | Bl, ob

# --- What you say, while you say it -------------------------------------------------------------------------
class Talk:
    """One sentence, or a long story. It is written down again and again while it grows, so that the last words can still change
    the ones before. At a pause the part until there is done, once it is long enough: only what comes after is still open."""

    def __init__(self, mine):
        self.mine, self.on, self.pieces = mine, True, []
        self.done, self.start = [], 0           # what won't change any more, and how many pieces that was
        self.open, self.seen = [], 0            # the words after that, and how many pieces they were made from
        self.lock = threading.Lock()            # one look at a time

    def look(self, last=False):
        """Write down what is new. True when the words have changed."""
        with self.lock:
            m = load("words")
            n, before = len(self.pieces), self.text()
            audio = sound(self.pieces[self.start:n])
            if n == self.seen or last and self.seen and self.quiet_since(self.seen, n):
                return False                    # nothing was said after the last look
            self.open, self.seen = recognise(m, audio, True) if len(audio) > RATE * 0.3 else [], n
            if not last and len(audio) > RATE * PIECE and paused(audio):
                self.done, self.start, self.open = self.done + self.open, n, []
            return self.text() != before

    def text(self):
        return " ".join(text for who, text in judged(self.done + self.open) if who != "not")      # judged again each time: somebody may have talked before you did

    def maybe(self):
        """The words that were much softer than the rest. Claude gets to hear that, and sees for itself whether they belong to it."""
        return " ".join(text for who, text in judged(self.done + self.open) if who == "maybe")

    def faint(self):
        """Are the newest words soft ones? Then they are no reason to go on waiting for you."""
        return [who for who, _ in judged(self.done + self.open)][-1:] not in ([], ["you"])

    def quiet_since(self, a, b):
        rest = levels(sound(self.pieces[a:b]))
        return len(rest) == 0 or rest.max() < max(0.006, min(0.012, np.percentile(levels(sound(self.pieces[self.start:b])), 90) * 0.3))      # after a scream your voice isn't silence

    def follow(self):
        """While you talk: the words so far, about three times a second."""
        try:
            while self.on and turn == self.mine:
                new = len(self.pieces) - self.seen
                if new < 3 or len(self.pieces) < 6:
                    time.sleep(0.03)
                    continue
                t = time.monotonic()
                if self.look() and self.on and turn == self.mine and self.text():
                    tell(partial=self.text(), faint=self.faint())
                time.sleep(min(0.8, time.monotonic() - t))      # leave the PC some air
        except Exception as e:
            if turn == self.mine:
                self.on = False
                tell(error=f"The speech model could not start: {e}"[:300])

    def finish(self):
        self.on = False
        try:
            self.look(last=True)
            if turn == self.mine:
                tell(text=self.text(), maybe=self.maybe())
        except Exception as e:
            tell(error=f"That could not be written down: {e}"[:300])


def louder(audio):
    """Somebody who sits far from the microphone is as loud as somebody near it."""
    top = float(np.percentile(np.abs(audio), 99.5)) if len(audio) else 0
    return audio * min(12.0, 0.35 / top) if 0.0005 < top < 0.35 else audio


def levels(audio):
    """How loud it is, twenty times a second."""
    return np.sqrt((audio[:len(audio) // 800 * 800].reshape(-1, 800) ** 2).mean(1)) if len(audio) >= 800 else np.zeros(0)


def paused(audio):
    """Has it been quiet for a moment, after something was said?"""
    loud, n = levels(audio), int(PAUSE * RATE / 800)
    top = np.percentile(loud, 90) if len(loud) else 0
    return len(loud) > n and top > 0.004 and loud[-n:].max() < max(0.004, min(0.02, top * 0.3))


# --- Its name -----------------------------------------------------------------------------------------------
class Room:
    """A few seconds of the room. They come in again and again while somebody speaks, a little longer every time; the tiny
    listener only gets what is new."""

    def __init__(self, number):
        self.number, self.fed, self.heard = number, 0, False
        self.stream = load("spot").create_stream()
        self.stream.accept_waveform(RATE, np.zeros(RATE // 5, dtype=np.float32))

    def feed(self, audio, last):
        k = load("spot")
        self.stream.accept_waveform(RATE, audio[self.fed:])
        self.fed = len(audio)
        if last:
            self.stream.accept_waveform(RATE, np.zeros(RATE // 2, dtype=np.float32))
        while k.is_ready(self.stream):
            k.decode_stream(self.stream)
            if k.get_result(self.stream):
                self.heard = True
                k.reset_stream(self.stream)
        return self.heard


def its_name(hey, blob):
    """In French the "hé" is short and sounds like nothing English, but "Blob" is then very clear. The other way round, with a
    doubtful "hey" a doubtful "Blob" is something else: "les globules", "le globe"."""
    return hey > HEY and blob > (BLOB if hey > -8 else BLOB + 1.2) or hey > -10.8 and blob > -2.8


def fits_name(audio):
    """The second opinion, on the whole of it and on its beginning: the name comes first, and more words after it blur the picture."""
    m = load("check")
    for cut in dict.fromkeys((len(audio), RATE * 9 // 4, RATE * 3 // 2, RATE * 5 // 4)):
        if cut <= len(audio):
            hey, blob = fits(m, audio[:cut])
            if its_name(hey, blob):
                return True
    return False


def plain(text):
    """Without accents: "arrête" and "arrete" are the same word."""
    return unicodedata.normalize("NFD", text).encode("ascii", "ignore").decode()


def is_call(here, audio, last):
    """Was that "hey Blob"? In a quiet room the two small ones agree. In a noisy one often only one of them hears it, and then
    what the big one wrote down decides."""
    tiny, second = here.feed(audio, last), fits_name(audio)
    if tiny and second:
        return True
    if not tiny and not second:
        return False
    said = plain(recognise(load("words"), louder(audio)))
    return bool(NAME.search(said) or LIKE.search(said))


def stir():
    """Somebody begins to speak. When Windows is short of memory it puts away what nobody uses, and then the big model needs a second
    to come back. So it goes through a moment of silence now, and is there when you have said the name."""
    if "words" in loaded and time.monotonic() - used > 60:
        threading.Thread(target=recognise, args=(loaded["words"], np.zeros(RATE // 2, dtype=np.float32)), daemon=True).start()


room = None
rooms = queue.Queue()        # one after the other, in the order they were said


def named(data, talking=False, number=0, last=True):
    """Did somebody say "hey Blob"?"""
    global room
    try:
        audio = sound([data])
        if talking:                             # it is speaking itself: every word counts, so the big model listens
            text = recognise(load("words"), louder(audio))
            said = plain(text)
            called = NAME.search(said) or LIKE.search(said) and fits_name(audio)
            return tell(name=bool(called), stop=bool(STOP.match(said)), id=number, text=text)
        if not room or room.number != number or len(audio) < room.fed:
            stir()
            room = Room(number)
        tell(name=is_call(room, audio, last), stop=False, id=number)
    except Exception as e:
        print(e, file=sys.stderr, flush=True)
        tell(name=False, id=number, **({"text": ""} if talking else {}))


def listen():
    """Is the PC busy and does a longer piece of the same sound wait already? Then the shorter one is skipped: he must not fall behind."""
    after = None
    while True:
        now, after = after or rooms.get(), None
        while not now[1] and not now[3] and not rooms.empty():
            after = rooms.get()
            if after[2] != now[2] or after[1]:
                break
            now, after = after, None
        named(*now)


def calm():
    """Everything else on the PC goes first."""
    try:
        import ctypes
        k = ctypes.WinDLL("kernel32")
        k.GetCurrentProcess.restype = ctypes.c_void_p
        k.SetPriorityClass(ctypes.c_void_p(k.GetCurrentProcess()), 0x4000)
    except Exception:
        pass


talk = Talk(0)
talk.on = False


def main():
    global turn, talk
    calm()
    threading.Thread(target=listen, daemon=True).start()
    for line in sys.stdin:
        try:
            order = json.loads(line)
        except ValueError:
            continue
        do = order.get("do")
        if do == "load":
            for what in ("words",) if order.get("words") else ("spot", "check", "words"):
                threading.Thread(target=ready, args=(what,), daemon=True).start()
        elif do == "begin":
            turn += 1
            talk.on = False
            talk = Talk(turn)
            threading.Thread(target=talk.follow, daemon=True).start()
        elif do == "sound":
            talk.pieces.append(base64.b64decode(order["data"]))
        elif do == "end":
            threading.Thread(target=talk.finish, daemon=True).start()
        elif do == "cancel":
            turn += 1
            talk.on = False
        elif do == "name":
            rooms.put((base64.b64decode(order["data"]), bool(order.get("talking")), order.get("id", 0), bool(order.get("last", True))))


def ready(what):
    try:
        load(what)
    except Exception as e:
        print(e, file=sys.stderr, flush=True)       # it says so when you really talk


if __name__ == "__main__":
    main()
