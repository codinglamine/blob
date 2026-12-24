"""Fills voice/model with Blob's voice:  python tools/get_voice.py
and voice/model/fr with the French one:  python tools/get_voice.py fr <folder with the files of onnx/french_24l>

The voice is Pocket TTS by Kyutai (CC-BY-4.0). Buzz, another app on this PC, already has it, so it is copied from there and
nothing is downloaded. Buzz's own files are only read. Every person is listened to once, here, and kept as numbers.
The French model comes from huggingface.co/KevinAHM/pocket-tts-onnx (375 MB, CC-BY-4.0); the people are the same ones.
"""
import shutil
import sys
import wave
from pathlib import Path

import numpy as np
import onnxruntime as ort

WAVES = FROM = Path.home() / ".buzz" / "models" / "pocket-tts"
TO = Path(__file__).parent.parent / "voice" / "model"
FILES = ["bundle.json", "tokenizer.model", "text_conditioner.onnx", "flow_lm_main_int8.onnx", "flow_lm_flow_int8.onnx", "mimi_decoder_int8.onnx", "LICENSE", "MODEL_LICENSE.txt"]
ENCODER = "mimi_encoder.onnx"
FRENCH = sys.argv[1:2] == ["fr"]
PEOPLE = ["michael", "george", "paul", "eve", "jane", "vera"]          # src/voice.js has their names
CLIPS = {"yeah": "Yeah?", "hello": "Hey! I'm Blob. What are we doing today?"}     # what it always has ready to say

if FRENCH:
    FROM, TO, ENCODER, FILES = Path(sys.argv[2]), TO / "fr", "mimi_encoder_int8.onnx", FILES[:6]
    CLIPS = {"yeah": "Oui ?", "hello": "Salut ! Moi, c'est Blob. On fait quoi aujourd'hui ?"}
TO.mkdir(parents=True, exist_ok=True)
for f in FILES:
    shutil.copyfile(FROM / f, TO / f)
encoder = ort.InferenceSession(str(FROM / ENCODER), providers=["CPUExecutionProvider"])
start = np.load(FROM / "bos_before_voice.npy")
for person in PEOPLE:
    with wave.open(str(WAVES / f"{person}.wav")) as w:
        rate, sound = w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    # From 32000 dots a second to 24000: first without everything above 12000 waves a second, or it would fold back as noise.
    waves = np.fft.rfft(sound)
    size = int(len(sound) * 24000 / rate)
    sound = np.fft.irfft(waves[:size // 2 + 1], size) * size / len(sound)
    sound = sound[:len(sound) // 1920 * 1920].astype(np.float32)
    heard = encoder.run(None, {"audio": sound[None, None]})[0]
    np.save(TO / f"{person}.npy", np.concatenate([start, heard], 1).astype(np.float16))
    print(person, heard.shape)

sys.path.insert(0, str(Path(__file__).parent.parent / "voice"))
from speak import Voice  # noqa: E402
voice = Voice(TO)
for person in PEOPLE:
    for clip, words in CLIPS.items():
        sound = np.concatenate(list(voice.say(words, person)))
        (TO / f"{person}-{clip}.pcm").write_bytes((np.clip(sound, -1, 1) * 32767).astype("<i2").tobytes())
        print(person, clip, round(len(sound) / 24000, 1), "s")
