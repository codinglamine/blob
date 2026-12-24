"""Words in, a voice out.

Blob (src/voice.js) starts this program and talks to it in lines of JSON:

    {"do": "load", "voice": "michael"}              it is about to speak: get ready
    {"do": "say", "id": 3, "text": "Hello there."}  say this, after what you are already saying ("lang": "fr" for French,
                                                    "slow": true for an explanation,
                                                    "own": false for the voice Windows has)
    {"do": "hush"}                                  stop, and forget what was still to come

It answers in lines of JSON too: {"id": 3, "sound": "<base64>"} for every quarter of a second, then {"id": 3, "end": true}.
Nothing leaves the PC: the voice (Pocket TTS, by Kyutai) is made right here, on the processor. For French there is a model of its
own, in model/fr, with the same people. Is that one not there, or is this PC too busy for it, then Windows' French voice does it.

How it makes a voice, one step at a time:
  1. The words become numbers (Words).
  2. The big model reads them and thinks up 80 thousandths of a second of sound at a time, as 32 numbers.
  3. A small model (the decoder) turns those 32 numbers into 1920 dots of sound.
"""
import base64
import json
import math
import os
import queue
import re
import struct
import subprocess
import sys
import threading
import time
import unicodedata
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent / "model"  # tools/get_voice.py fills this folder
RATE = 24000                    # dots of sound a second
LIVELY = 0.7                    # 0: flat and always the same. 1: all over the place
DONE = -4.0                     # above this the model says: that was the last sound
LONGEST = 50                    # pieces of words in one go; longer text is cut between sentences


class Words:
    """Cuts text into the pieces the model knows, and gives their numbers. The pieces and how likely each one is are in
    tokenizer.model; the best way to cut a text is the one where all its pieces together are the most likely."""

    def __init__(self, file):
        self.pieces, data, at = {}, Path(file).read_bytes(), 0
        while at < len(data):
            tag, at = self.number(data, at)
            if tag & 7 != 2:                                # a loose number: nothing we need
                at = self.number(data, at)[1]
                continue
            size, at = self.number(data, at)
            if tag >> 3 == 1:
                self.add(data[at:at + size])
            at += size
        self.most = max(map(len, self.pieces))

    @staticmethod
    def number(data, at):
        value = shift = 0
        while True:
            b = data[at]
            at += 1
            value |= (b & 127) << shift
            shift += 7
            if b < 128:
                return value, at

    def add(self, row):
        text, score, at = "", 0.0, 0
        while at < len(row):
            tag, at = self.number(row, at)
            if tag & 7 == 2:
                size, at = self.number(row, at)
                text = row[at:at + size].decode("utf-8", "replace")
                at += size
            elif tag & 7 == 5:
                score = struct.unpack("<f", row[at:at + 4])[0]
                at += 4
            else:
                at = self.number(row, at)[1]
        self.count = getattr(self, "count", -1) + 1
        self.pieces.setdefault(text, (self.count, score))

    def cut(self, text):
        text = "\u2581" + unicodedata.normalize("NFKC", text).replace(" ", "\u2581")
        best = [(0.0, 0, None)] + [(-math.inf, 0, None)] * len(text)    # per place: how likely, where the piece began, its number
        for end in range(1, len(text) + 1):
            for start in range(max(0, end - self.most), end):
                if best[start][0] == -math.inf:
                    continue
                number, score = self.pieces.get(text[start:end], (0, -30.0) if end - start == 1 else (None, 0))
                if number is not None and best[start][0] + score > best[end][0]:
                    best[end] = (best[start][0] + score, start, number)
        out, at = [], len(text)
        while at:
            out.append(best[at][2])
            at = best[at][1]
        return out[::-1]


class Voice:
    def __init__(self, folder=HERE):
        import onnxruntime as ort
        o = ort.SessionOptions()
        o.intra_op_num_threads = max(2, min(4, (os.cpu_count() or 4) // 2))
        o.inter_op_num_threads = 1
        o.add_session_config_entry("session.intra_op.allow_spinning", "0")     # waiting must not keep the processor busy
        open_ = lambda name: ort.InferenceSession(str(folder / name), o, providers=["CPUExecutionProvider"])
        self.folder = folder
        self.words = Words(folder / "tokenizer.model")
        self.reader, self.big, self.small, self.decoder = (open_(f) for f in ("text_conditioner.onnx", "flow_lm_main_int8.onnx", "flow_lm_flow_int8.onnx", "mimi_decoder_int8.onnx"))
        plan = json.loads((folder / "bundle.json").read_text("utf-8"))
        self.big_plan, self.decoder_plan = plan["flow_lm_state_manifest"], plan["mimi_state_manifest"]
        self.people = {}
        self.breath = plan.get("model_recommended_frames_after_eos")
        self.semicolons = not plan.get("remove_semicolons")

    @staticmethod
    def blank(plan):
        """What a model remembers before it has heard anything."""
        fill = {"nan": np.nan, "zeros": 0, "ones": 1, "empty": 0}
        return {s["input_name"]: np.full(s["shape"], fill[s["fill"]], dtype=s["dtype"]) for s in plan}

    @staticmethod
    def step(session, plan, memory, **given):
        """One step of a model that remembers: what it says, and what it remembers now."""
        out = session.run(None, {**given, **memory})
        names = [o.name for o in session.get_outputs()]
        got = dict(zip(names, out))
        return got, {s["input_name"]: got[s["output_name"]] for s in plan}

    def think(self, memory, latent=None, text=None):
        latent = np.zeros((1, 0, 32), np.float32) if latent is None else latent
        text = np.zeros((1, 0, 1024), np.float32) if text is None else text
        return self.step(self.big, self.big_plan, memory, sequence=latent, text_embeddings=text)

    def person(self, name):
        """The model hears ten seconds of somebody once, and then talks like them."""
        if name not in self.people:
            heard = np.load(self.folder / f"{name}.npy").astype(np.float32)
            self.people = {name: self.think(self.blank(self.big_plan), text=heard)[1]}
        return self.people[name]

    def say(self, text, name, stop=lambda: False):
        """Gives the sound piece by piece, as soon as each piece is there."""
        for part in self.parts(text):
            tokens = self.words.cut(part)
            _, memory = self.think(self.person(name), text=self.reader.run(None, {"token_ids": np.array([tokens], np.int64)})[0])
            ears = self.blank(self.decoder_plan)
            latent = np.full((1, 1, 32), np.nan, np.float32)        # "nothing yet"
            after = self.breath or (5 if len(part.split()) <= 4 else 3)              # a breath after the last word
            waiting, left = [], None
            for i in range(int((len(tokens) / 3 + 2) * 12.5)):
                if stop():
                    return
                got, memory = self.think(memory, latent=latent)
                if left is None and got["eos_logit"][0, 0] > DONE:
                    left = after
                if left is not None:
                    if left == 0:
                        break
                    left -= 1
                x = np.random.normal(0, math.sqrt(LIVELY), (1, 32)).astype(np.float32)
                x += self.small.run(None, {"c": got["conditioning"], "s": np.zeros((1, 1), np.float32), "t": np.ones((1, 1), np.float32), "x": x})[0]
                latent = x[:, None, :]
                waiting.append(latent)
                if len(waiting) >= (1 if i < 3 else 3):             # the first sound as soon as it is there
                    got, ears = self.step(self.decoder, self.decoder_plan, ears, latent=np.concatenate(waiting, 1))
                    waiting = []
                    yield got["audio_frame"].reshape(-1)
            if waiting:
                got, ears = self.step(self.decoder, self.decoder_plan, ears, latent=np.concatenate(waiting, 1))
                yield got["audio_frame"].reshape(-1)

    def parts(self, text):
        """Pieces short enough to say in one go, cut between sentences where that is possible."""
        text = re.sub(r"\s+", " ", text if self.semicolons else text.replace(";", ",")).strip()
        now = ""
        for bit in re.findall(r"[^.!?;:]+[.!?;:]*\s*|[.!?;:]+\s*", text):
            if now and len(self.words.cut(now + bit)) > LONGEST:
                yield self.neat(now)
                now = ""
            now += bit
        if now.strip():
            yield self.neat(now)

    @staticmethod
    def neat(text):
        text = text.strip()
        return text[:1].upper() + text[1:] + ("" if text[-1] in ".!?,;:" else ".")


class Slower:
    """The same voice, just as high, only slower. The sound is cut into overlapping bits of 40 ms that are laid a little further
    apart, each one shifted by a few ms to where it goes on best from the bit before it (this is called WSOLA)."""
    SIZE, HOP, LOOK = 960, 480, 200

    def __init__(self, by):
        self.step = self.HOP * by
        self.wave = np.zeros(0, np.float32)
        self.at, self.like, self.tail = 0.0, None, np.zeros(self.HOP, np.float32)
        self.fade = (0.5 - 0.5 * np.cos(np.pi * (np.arange(self.HOP) + 0.5) / self.HOP)).astype(np.float32)

    def __call__(self, sound, last=False):
        self.wave = np.concatenate([self.wave, sound, np.zeros(self.SIZE + 2 * self.LOOK if last else 0, np.float32)])
        out = []
        while int(self.at) + self.LOOK + self.SIZE + self.HOP <= len(self.wave):
            begin = max(0, int(self.at) - self.LOOK)
            if self.like is not None:
                near = self.wave[begin:int(self.at) + self.LOOK + self.HOP]
                fits = np.correlate(near, self.like, "valid")
                loud = np.sqrt(np.convolve(near * near, np.ones(self.HOP, np.float32), "valid")) + 1e-3
                begin += int(np.argmax(fits / loud))
            bit = self.wave[begin:begin + self.SIZE]
            out.append(self.tail + bit[:self.HOP] * self.fade if self.like is not None else bit[:self.HOP])
            self.tail = bit[self.HOP:] * self.fade[::-1]
            self.like = self.wave[begin + self.HOP:begin + self.SIZE]
            self.at += self.step
        used = max(0, int(self.at) - self.LOOK)     # what is behind us can go
        self.wave, self.at = self.wave[used:], self.at - used
        return np.concatenate(out) if out else np.zeros(0, np.float32)


class Windows:
    """The voice that Windows has for a language. Light, and there at once. A small PowerShell reads a line, and gives the sound of it back in one piece."""
    SCRIPT = """$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer
$v=$s.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -like 'LANG*' } | Select-Object -First 1; if (-not $v) { 'none'; exit }
$s.SelectVoice($v.VoiceInfo.Name); $s.Rate=1; $f=New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(24000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono); 'ready'
while ($null -ne ($l=[Console]::In.ReadLine())) { $m=New-Object IO.MemoryStream; $s.SetOutputToAudioStream($m,$f); $s.Speak([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($l))); $s.SetOutputToNull(); [Convert]::ToBase64String($m.ToArray()) }"""

    def __init__(self, lang="fr"):
        code = base64.b64encode(self.SCRIPT.replace("LANG", lang).encode("utf-16-le")).decode()
        self.p = subprocess.Popen(["powershell", "-NoProfile", "-NonInteractive", "-EncodedCommand", code], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, creationflags=0x08000000)
        if self.p.stdout.readline().strip() != "ready":
            raise RuntimeError(f"Windows has no voice for {lang}")

    def person(self, name):
        pass

    def say(self, text, name, stop=lambda: False):
        self.p.stdin.write(base64.b64encode(text.encode("utf-8")).decode() + "\n")
        self.p.stdin.flush()
        sound = np.frombuffer(base64.b64decode(self.p.stdout.readline()), "<i2").astype(np.float32) / 32768
        for at in range(0, len(sound), RATE // 4):
            if stop():
                return
            yield sound[at:at + RATE // 4]


class French(Voice):
    """His own voice in French. This model is four times as large, so making a sentence takes about as long as saying it. It gets a
    small head start, just long enough that you never catch up with it. rate: seconds of work for a second of sound, lately."""
    TOO_SLOW = 1.4

    def __init__(self):
        super().__init__(HERE / "fr")
        self.rate = 1.1

    def say(self, text, name, stop=lambda: False):
        start, made, held = time.monotonic(), 0.0, []
        wait = 0.2 + max(0.0, 1 - 1 / self.rate) * len(text) * 0.075       # a letter takes about 75 ms to say
        for sound in super().say(text, name, stop):
            made += len(sound) / RATE
            if held is None:
                yield sound
                continue
            held.append(sound)
            if made >= wait:
                yield np.concatenate(held)
                held = None
        if held:
            yield np.concatenate(held)
        if made > 1:
            self.rate = 0.6 * self.rate + 0.4 * (time.monotonic() - start) / made


def open_voice(lang, own=True):
    """The voice for a language: his own, or the one Windows has. That one is also for a single sentence in the other language,
    because fetching a whole model for it would take longer than saying it."""
    if own and lang != "fr":
        return Voice()
    if own and (HERE / "fr" / "bundle.json").exists():
        return French()
    try:
        return Windows(lang)
    except RuntimeError:
        if lang == "fr":
            raise
        return Voice()


def paced(sounds, slow):
    """For an explanation: a tenth slower, and room after every sentence to let it land."""
    if not slow:
        yield from sounds
        return
    slower = Slower(0.9)
    for sound in sounds:
        yield slower(sound)
    yield slower(np.zeros(0, np.float32), last=True)
    yield np.zeros(int(RATE * 0.6), np.float32)


def main():
    say, turn, voice, name = queue.Queue(), [0], {}, ["michael"]

    def tell(**answer):
        try:
            sys.stdout.write(json.dumps(answer) + "\n")
            sys.stdout.flush()
        except OSError:
            os._exit(0)         # Blob is gone, so there is nobody to speak to

    def lang_of(order):
        return "fr" if (order or {}).get("lang") == "fr" else "en"

    def speaker():
        while True:
            mine, order = say.get()
            try:
                lang = lang_of(order)
                key = (lang, order.get("own", True))
                if key not in voice:
                    new = None if key[1] else open_voice(*key)
                    if not isinstance(new, Windows):    # only one of his own at a time: each takes a few hundred MB
                        for k in [k for k, v in voice.items() if not isinstance(v, Windows)]:
                            del voice[k]
                    voice[key] = new or open_voice(*key)
                elif isinstance(voice[key], French) and voice[key].rate > French.TOO_SLOW:
                    voice[key] = open_voice(lang, False)      # the PC has its hands full, so for now the light one
                voice[key].person(name[0])
                if order["do"] != "say" or mine != turn[0]:
                    continue
                for sound in paced(voice[key].say(order["text"], name[0], lambda: mine != turn[0]), order.get("slow")):
                    if mine == turn[0] and len(sound):
                        tell(id=order["id"], sound=base64.b64encode((np.clip(sound, -1, 1) * 32767).astype("<i2").tobytes()).decode())
                if mine == turn[0]:
                    tell(id=order["id"], end=True)
            except Exception as e:
                tell(id=(order or {}).get("id", 0), error=str(e)[:300])

    threading.Thread(target=speaker, daemon=True).start()
    for line in sys.stdin:
        try:
            order = json.loads(line)
        except ValueError:
            continue
        name[0] = order.get("voice") or name[0]
        if order.get("do") == "hush":
            turn[0] += 1
        elif order.get("do") == "say":
            say.put((turn[0], order))
        elif order.get("do") == "load":
            say.put((turn[0], order))


if __name__ == "__main__":
    main()
