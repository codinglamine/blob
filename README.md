<p align="center"><img src="site/og.png" alt="Blob lives on your screen. Under it Blob, a round blue ball of fur with two dark eyes and a small smile, above his whiteboard."></p>

# Blob

A drop of liquid that lives on your Windows screen. Click him, press a shortcut or say "hey Blob". He helps with exercises
(hints first, the answer last), draws on a whiteboard while he explains, searches the web, and looks at your screen only when
you talk about it. He thinks with Claude, through your own Claude Code.

**[Download for Windows](https://github.com/codinglamine/blob/releases/latest/download/Blob-windows.zip)** or [meet him first](https://blob-lamine.vercel.app). [What’s new](https://blob-lamine.vercel.app/whats-new)

Ask where something is, and he draws a ring round it on your screen. Ask for slides, a document, a design or a 3D model, and he writes
out the request and opens Claude with it: you press Enter there, and Claude makes it.

He opens your programs, and he can click, type and drag for you when you ask for it, with a blue mouse of his own. Yours stays free.
Click him to stop. If only a real mouse will do, he asks to borrow yours. He asks before he sends or deletes anything. He never pays and never fills in a password. You can turn this off.

## What you need

- Windows 10 or 11, 64-bit
- Your own Claude account, Pro or higher. What you ask counts there.
- [Claude Code](https://claude.com/claude-code). If you don't have it, Blob gets it for you.

## Start

1. Unzip the download somewhere it can stay, and open `Blob.exe`.
2. Windows may warn that it doesn't know the app. That is because it isn't signed, which costs money every year. "More info", then
   "Run anyway", or build it yourself (below).
3. A window gets what is missing, one thing at a time: Claude Code, signing in, and what he needs to hear you (about 800 MB, and you
   can skip that). Nothing is fetched before you press the button. You find it again in Settings, under "Set up".

| | |
|---|---|
| Ask something | click him, or Ctrl + Alt + B |
| Menu | rest on him for half a second, or right-click |
| Talk | Ctrl + Alt + T, or turn on "hey Blob" in Settings |
| About your screen | "help me with question 3" |
| Where is it? | "where do I click?", "circle the export button" |
| Make something | "make me slides about cells", "a 3D model of a hook for my desk" |
| Find a place | "find a florist near me", "an Italian restaurant in Lyon" |
| Your mail | "open my Gmail", with Gmail connected to your Claude |
| Send an agent | "find me three microphones and make a PDF of it" |
| Speak French | just do: he answers in the language you speak |
| Tidy up | "put the PDFs in my downloads in a School folder" |
| Move him | drag him, or say "go to the top left" |

## What goes where

- Your questions, and one picture of the screen when you ask about it, go to Claude through your own account. While you type or talk
  about your mail or your to-dos, he already opens those, so the answer comes sooner. The words themselves go when you send them.
- What you say out loud is written down on your PC, and his voice is made there too. No sound leaves it.
- The accounts you connected to Claude (Notion, Gmail and so on): he may look things up there when you ask. Before anything is made,
  changed, sent or deleted, you see exactly what and say yes or no. He can't pay. Settings turns this off.
- Your files: he can find, open, move and rename them in Desktop, Documents, Downloads, Pictures, Music and Videos. Names, sizes and dates
  go to Claude, never what is in a file. You see every file before it moves, and "put it back" undoes it. Settings turns this off.
- Places: when you ask for one, the kind of place and the town go to [OpenStreetMap](https://www.openstreetmap.org), and the map comes from
  there. Only when you say "near me", he asks Windows where this PC is. OpenStreetMap gets that spot rounded to about a hundred metres, and
  the map around it. Claude only hears how far things are. Settings turns this off.
- Pictures on the whiteboard come from Wikimedia Commons: the few words he looks for go there.
- Settings and chats are in `%APPDATA%\Blob`. There is no server of mine, and nothing is measured.
- Once a day he asks GitHub whether there is a newer version. Nothing about you goes along, and Settings turns it off.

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
