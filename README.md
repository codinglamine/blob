<p align="center"><img src="site/og.png" alt="The word Blob in big letters. The o is a round blue drop with two eyes and a small smile. Below it: Living on your screen."></p>

# Blob

A drop of liquid that lives on your Windows screen. Click him, press a shortcut or say "hey Blob". He helps with exercises
(hints first, the answer last), draws on a whiteboard while he explains, searches the web, and looks at your screen only when
you talk about it. He thinks with Claude, through your own Claude Code.

**[Download for Windows](https://github.com/codinglamine/blob/releases/latest/download/Blob-windows.zip)** or [meet him first](https://blob-lamine.vercel.app)

He can't click, type, run anything or open your files.

## What you need

- Windows 10 or 11, 64-bit
- [Claude Code](https://claude.com/claude-code), installed and signed in with your own account. What you ask counts there.
- Only for talking: Python 3.10 or newer

## Start

1. Unzip the download somewhere it can stay, and open `Blob.exe`.
2. Windows may warn that it doesn't know the app. That is because it isn't signed, which costs money every year. "More info", then
   "Run anyway", or build it yourself (below).
3. To talk with him, open `Set up talking`. It tells you what it fetches (about 800 MB) and asks first.

| | |
|---|---|
| Ask something | click him, or Ctrl + Alt + B |
| Menu | rest on him for half a second, or right-click |
| Talk | Ctrl + Alt + T, or turn on "hey Blob" in Settings |
| About your screen | "help me with question 3" |
| Move him | drag him, or say "go to the top left" |

## What goes where

- Your questions, and one picture of the screen when you ask about it, go to Claude through your own account.
- What you say out loud is written down on your PC, and his voice is made there too. No sound leaves it.
- The accounts you connected to Claude (Notion, Gmail and so on): he may look things up there when you ask. Before anything is written or
  sent, you see all of it and say yes or no. Settings turns this off.
- Settings and chats are in `%APPDATA%\Blob`. There is no server of mine, and nothing is measured.

## Good to know

A hobby project, made with Claude Code by a student. It comes as it is, and answers to issues can take a while. Claude can be wrong: check what matters.

How it works, room by room: [docs/how-it-works.md](docs/how-it-works.md).

## Build it yourself

```
git clone https://github.com/codinglamine/blob
cd blob
npm install
npm start
```

`npm run build` makes `out/Blob`. His voice is too big for git: copy `resources/app/voice/model` from the download to `voice/model`.

## Licence

MIT. Voices, models, letters and other parts by others: [THIRD-PARTY.md](THIRD-PARTY.md).
Claude and Claude Code are products of Anthropic. Blob is an independent project, not made or supported by Anthropic.
