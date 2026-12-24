"""Words in, a voice out.

Blob (src/voice.js) starts this program and talks to it in lines of JSON:

    {"do": "load", "voice": "michael"}              it is about to speak: get ready
    {"do": "say", "id": 3, "text": "Hello there."}  say this, after what you are already saying
    {"do": "hush"}                                  stop, and forget what was still to come

It answers in lines of JSON too: {"id": 3, "sound": "<base64>"} for every quarter of a second, then {"id": 3, "end": true}.
Nothing leaves the PC: the voice (Pocket TTS, by Kyutai) is made right here, on the processor.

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
import sys
import threading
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
            after = 5 if len(part.split()) <= 4 else 3              # a breath after the last word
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
        text = re.sub(r"\s+", " ", text).strip()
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


def main():
    say, turn, voice, name = queue.Queue(), [0], [None], ["michael"]

    def tell(**answer):
        try:
            sys.stdout.write(json.dumps(answer) + "\n")
            sys.stdout.flush()
        except OSError:
            os._exit(0)         # Blob is gone, so there is nobody to speak to

    def speaker():
        while True:
            mine, order = say.get()
            try:
                if voice[0] is None:
                    voice[0] = Voice()
                voice[0].person(name[0])
                if order is None or mine != turn[0]:
                    continue
                for sound in voice[0].say(order["text"], name[0], lambda: mine != turn[0]):
                    if mine == turn[0]:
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
            say.put((turn[0], None))


if __name__ == "__main__":
    main()
