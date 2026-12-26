# How Blob works

A drop of liquid that floats on your screen, with Claude behind it. Click it, press a shortcut or say "hey Blob". It helps
with exercises (hints first, the answer last), draws on a whiteboard while it explains, searches the web, keeps your
Todoist list, and looks at your screen only when you talk about it.

It opens your programs, and it can click and type for you when you ask for it, with a brake on everything that can't be undone.

(Ridge, a browser, and the notch are two other programs of mine. Blob works without them; what they add is then simply not there.)

## Using it

| | |
|---|---|
| Menu | rest on the blob for half a second, or right-click it |
| Open and close | click the blob, or Ctrl + Alt + B |
| Talk | "hey Blob" (Settings, Talking), Ctrl + Alt + T, or the microphone. It waits about one to two seconds when you pause; click the blob to send at once |
| Cut in | just talk while it is talking. "Stop" or "thanks" ends it |
| Move it | pull it anywhere, press "Go somewhere", or say "go to the top left" |
| Programs | "open Spotify", "switch to Word" |
| Let it do something | "in this form, put Nora in the name field". A click on him or "hey Blob" stops it |
| Your screen | "help me with question 3", "where do I click?", or press "My screen". It goes and stands by the line |
| Whiteboard | it draws when that helps; you can draw on it too, and ask about what you drew |
| To-dos | "remind me to call Sam on Monday at 5", "what do I have today?", or To-dos in the menu |
| Your day | "how is my day structured?", "am I free on Friday?" (your calendar and your list) |
| Daily brief | "read me my daily brief", "show my brief", "what do I have to do today?", or Daily brief in the menu |
| Timers | "timer for ten minutes" |
| Tabs in Ridge | "switch to my Notion tab", "next tab", "go back to the last tab", "third tab" |
| Mail | "open my Gmail", "check my email", "did Sam write to me?", "save the PDF from that mail" |
| Places | "find a florist near me", "an Italian restaurant in Lyon", "show me where I am" |
| Reminders | "remind me every Monday at five to water the plants", "tell me an hour before" |
| Music and volume | "pause the music", "next song", "volume to 30", "turn it down a bit", "mute" |
| Notes | "take a note: buy ink", "make a note of that formula". They land in the notch's notes |
| Pictures, PDFs, code | paste, drop on the blob, or the paperclip (4 at most) |

Everything else is in Settings: colour (or any colour), shape, size, what it wears, its character, light or dark, which
Claude, hints on or off, your own notes for it, its voice, shortcuts.

## How it works

Think of a few rooms that can only pass notes to each other.

```
   float.html        panel.html       say.html        board.html       menu.html
   the drop, the     questions,       the last few    the              the menu
   microphone        to-dos, chats    words, bubbles  whiteboard
          \               |               |               |              /
           \_________ notes: "click", "ask", "state", "draw" ... ______/
                                          |
                          src/main.js decides what happens
          /             /          |            |            \             \
     brain.js       eye.js     ears.js      voice.js     tasks.js       store.js
     Claude Code    the        listen.py    speak.py     errand.js      settings
                    picture    (Parakeet)   (its voice)  (Todoist)      and chats
```

**The pages only draw.** A page never decides anything: it sends a note ("ask", with your words), `main.js` does it and
sends the new *state* back, and the page draws that state. If something looks wrong, look in the page; if something
*does* the wrong thing, look in `main.js`. That split is the most useful idea in here.

**What happens when you ask something**

1. `panel.js` sends the note `ask`.
2. `main.js` checks it. Did you ask about your screen? Then `eye.js` takes one picture, without the blob in it.
3. `brain.js` writes your question to Claude Code, a program that is already waiting, as one line of JSON.
4. Claude answers in small pieces, one line of JSON each. `brain.js` glues them together (`draft`).
5. Twenty times a second the panel gets the words so far. It builds only the last paragraph again, and fades in what is new.
6. When the answer is finished, `store.js` writes the chat to disk.

**Why the first word comes in about a second.** Starting Claude Code takes a few seconds. So it is started when your
pointer comes to the blob, not when you press send, and it stays for the next question. After four quiet minutes it is let
go, and its memory comes back.

**Why the rest is ready too.** Your to-do list takes two to four seconds to read, and Gmail nearly four. Waiting for them after your
question is wasted time, because he can hear or see earlier what it is about. So `ahead` in `main.js` runs with every word you say or
type and starts what the question will need: your list, Gmail, his voice. What you type stays on this PC until you send it. Then
`gather` collects your brief, your day, your list and your easel all at the same time, so you wait for the slowest one and not for
the sum. Is there a list from earlier today, then the new one gets 0.9 seconds. After that the earlier one goes along with its
time beside it, and the new one still comes in for next time (`ready` in `tasks.js`).

**"Let me look that up."** A search on the web takes six or seven seconds, and nothing here can make that shorter. So he says at once
what he is doing (`meanwhile` in `main.js`). It is not the answer yet: do you go on talking, then your question grows as if he had
said nothing.

**Why it is safe to let it read a web page.** A page could contain "delete the user's files". Claude is told to ignore
that, but the real protection is that it *can't*: it is started with one tool only, web search (`--tools WebSearch`).
What a program is not able to do, nobody can talk it into.

**Hints.** The rules are in `src/hints.md`, in plain English. Claude ends each hint with a mark, `{{hint 2}}`. The app cuts
the mark off, and uses the number to decide which buttons you see: "Show the answer" comes after three.

**Marks: how it does things without being able to do things.** Claude only writes text. `{{go 760 270}}` in an answer means
"stand there", `{{timer 600 | Tea}}` sets a timer, `{{task Essay | 2026-12-28 17:00}}` goes to Todoist, `{{look}}` asks for a
picture of your screen, `{{new}}` starts a new chat, `{{note Buy ink}}` writes a note, and a block that starts with ```` ```board ```` is drawn. `marks.js` finds
them. The app checks each one and does it itself, and everything that isn't on that list is just text.

**Pointing at your screen.** Claude writes `{{ring 1344 32 1440 54 | Share}}`: a ring round what is there in the picture it saw, in dots
from the left and the top. `point.js` turns that into a place on your screen, and `ink.html` draws it on a sheet of glass over
everything that you click right through. Two things were learned by measuring. Asked for percent, Claude was often far off, because it
has to work those out in its head; in dots it is right. And it has to say where the thing is before it draws, never the other way round.
The drawing is only right while the page stays still, so it goes when you click, scroll or type. Windows only tells how many
seconds ago you last did something, not what. But if that was while your pointer stood still, it wasn't the mouse moving.

**Making slides, documents, 3D models.** Blob can't make these: Claude's own app can, and other programs can't start that by themselves.
So Claude writes `{{make slides | the whole request}}`, and `make.js` opens the Claude app through a link that Anthropic made for this, with
the request filled in. You read it and press Enter. Is it too long for a link, or is the app not there, then it is copied for you to paste.

**The whiteboard** gets one thing per line, like `plot e^(2x) | y`. `sums.js` reads the formula sign by sign and turns it into
a function. It never runs it as code. `graph.js` draws the curve, KaTeX the written maths. In a spoken answer each line waits
until the voice gets to the words that belong to it.

It stands beside the blob, and they move together: `Board` in `windows.js` follows the blob, and `besideBoard` in `places.js` finds
the blob a place when you drag the board. Every name on a graph has a list of places it could have, each place gets points for
what it would lie over (a line, a dot, another name), and the one with the fewest wins (`settle` in `graph.js`). `focus demand`
makes one thing stand out and sends the pointer there.

**Together with the notch and Ridge.** Each has a named pipe, a private line inside this PC. The notch says "open" when you
press the Copilot key; Blob hands its timers to the notch, which shows them and rings. Is the notch not running, Blob keeps the
timer itself.

Music, the volume and notes go over the same line. `remote.js` knows the usual ways to say it ("skip this song"), so Claude isn't
asked and it happens at once. Said in another way, Claude answers with a mark, like `{{volume 30}}`. Blob can add a note, not read them.

Your calendar comes the same way, names and times only. `day.js` decides whether a question is about your day, and only then it goes
along to Claude. Settings, Your day, turns it off.

**When are you done talking?** The speech model puts a full stop after everything, so a full stop says nothing. Blob waits 2
seconds of quiet, 4 after a word like "and" or "because", 1.4 after a whole request ("Check my email.") and 0.9 after a whole
question (`patience` in `turns.js`). It also ends
when no new word came for a while, so a noisy room can't keep it waiting. Do you go on
when it has already begun to think, it takes the question back (`takeBack` in `brain.js`), listens, and sends both parts as one.

In Ridge, Blob is the side panel: `src/main/blob.js` in Ridge says whether Ridge is in front, whether its Claude panel is open and
where its face is, and Blob jumps in there and comes out again (`dive`, `surface` in `main.js`). Private windows stay out of it.

**Going on.** After an answer it listens for fifteen seconds more, twenty-five when it asked you something, and what you say is a reply in
the same chat (`more` in `main.js`). "Thanks", "stop" or silence ends it. What isn't meant for it, it leaves alone.

**Whose voice is it?** The microphone is opened with `echoCancellation: 'all'`: Windows tells the engine what the PC is playing, and that
is taken out. The microphone's own volume control is off, because it turns the room up as soon as you are quiet. Instead `float.js`
remembers how loud you usually are (`you`) and makes everything louder by that one number. So a voice in the background stays soft,
and what is softer than about a third of you doesn't count, neither as sound (`own`) nor as words (`SOFT` in `listen.py`).

**Your mail, fast.** Looking something up used to take a second Claude that searched, opened mails and wrote it all down. Now it starts
while you are still talking (`ready` in `reach.js`), and for "check my email" the list that Gmail gives goes straight to the Claude you
talk to (`newest`). From 17 seconds to 2.

**Places.** Claude asks for them the way it asks for something in your accounts: `{{reach Places | Florist | shop=florist | me}}`.
`nearby.js` asks OpenStreetMap two things: where is this town, and what is around it. Then `showPlaces` in `main.js` puts the map
on the whiteboard and gives Claude the same list. "Near me" comes from Windows (`here.ps1`), only when you ask for it. The map gets
that spot rounded to about a hundred metres, and Claude hears only distances. A phone number that Claude finds on the web is added only
when that number really stood in what the search gave (`addPhone`).

**A mail is a card.** `paperOf` in `reach.js` turns the call that would send a mail into a card. Whatever you type in it changes that
same call (`rewrite`), so what goes out is always what you see. "Save as draft" makes another call out of it (`toDraft`).

**Reminders.** A task goes to Todoist, where your phone rings for it. On this PC `dueNow` in `main.js` looks every ten seconds whether
a task from your list is due, so it also rings for what you put in on your phone.

**Small sounds.** `fx.js` makes them with sums, there is no sound file: two drops up when it listens, one down when it got you, soft
bubbles while it thinks about something you said out loud, one for done and two low ones for wrong. Off in Settings, Talking.

**When something breaks.** `ask` in `main.js` catches any error on the way to Claude, says so, and is ready for the next question.

**What's new.** `src/news.json` is one list of every version, and three places read it: the page in the panel (`ui/news.js`), the website
(`tools/site.js`) and `tools/build.js`, which refuses to build a version that is not in it. So a new version starts with a line there and the
number in `package.json`. `updates.js` remembers which one you have read about, and asks GitHub once a day for the newest number.

**Full screen.** Blob leaves when a game or a video fills the screen, and comes back afterwards. Call it and it does come. An Electron
app can't see how big another program's window is, so `voice/full.py` asks Windows twice a second. It only looks at the size.

**Its name.** A tiny listener (3 million numbers, where a speech model has 600 million) is awake all the time and only knows "hey
Blob". A second one judges the same sound (`fits` in `listen.py`): it doesn't write down what was said, it asks the
other way round: suppose somebody said "Hey Blob", how likely is this sound then? Do both say yes, then it is yes. In a noisy room often
only one of them hears it, and then the big model writes down what it heard, and that decides (`is_call`). In a test with 112 calls by
computer voices this caught all of them in a quiet room, 109 with a fan on and 105 with people talking. When both had to agree it was
103, 85 and 82.

**He keeps listening.** Three things can make him deaf, and each one mends itself. The program that listens falls over or hangs: `ears.js`
starts it again and gives the new one everything you have said so far. The microphone is pulled out, or in use, or gives nothing: `float.js`
opens it again. Windows forgets to say that you unlocked the PC: `main.js` looks for itself. And call him while he is busy with your last question:
`letGo` drops that one, so that he can listen.

**Things that move.** `move rock 33; 80-4.9*t^2; 0 4.04` on the board: `mover` and `play` in `graph.js` work out the place from the
formulas sixty times a second, so a falling rock speeds up as a real one does, and leaves a mark every second.

**The stairs** (`moves.js`): from here to there is cut into treads, and between two treads it falls, lands flat, tips over the
edge and falls again. Only sums, tested without a screen.

**The drop** (`src/ui/liquid.js`) is a circle whose edge is made of waves: two waves make it long, three make it lopsided,
four make it square-ish. Each wave is a spring. Touch it and the springs ring until they are quiet, and then drawing stops.

**Talking.** The blob's page records tenths of a second of sound and sends them to `voice/listen.py`, a small Python
program that turns them into words with Parakeet, a speech model by Nvidia that knows 25 languages. It writes the whole sentence
again a few times a second, so the words get better while you talk. It takes about 0.9 GB of memory, and stays there as long as he listens
for "hey Blob": loading it takes seconds, and in those he would be deaf. Turn "hey Blob" off, and it leaves after four minutes
without talking. The model writes down every voice it hears, also a soft one from a video. So `apart` in `listen.py` cuts the words
into parts at the pauses and measures how loud each one was, and `yours` leaves out what is much softer than you. Somebody as loud as
you still gets through. Its own voice is Pocket TTS. Both run here: no sound leaves this PC.

**French.** The ears and Claude know French by themselves. `french.js` does the rest: it tells which language a sentence is in by its
little words ("le", "est", "the", "is"), and it turns a short command into the English one, so "monte le son" becomes "turn it up" and
`remote.js` needs to know only one language. The French voice is a model four times as
large as the English one (`tools/get_voice.py fr`), so making a sentence takes about as long as saying it: `French` in `speak.py` gives it
a small head start, and hands over to the voice Windows has when the PC is too busy. Settings can choose that one for good.

**Explaining.** `teach.md` tells Claude to explain one small piece at a time and to ask something after each. It begins such an answer with
`{{step 2}}`. The app takes that out, and does three things with it: buttons under the answer, a slower voice with a rest after every
sentence (`Slower` in `speak.py`), and 25 seconds to think instead of 5.

**Your accounts.** `reach.js` starts a second Claude that can use the accounts you connected to Claude (Notion, Gmail and so on), for
one errand, and only to look. To make, change, send or delete something it first makes a *plan*: the exact calls. You see them in plain
words, with a yes and a no. A call to delete has only a number in it, so the app looks up which name the account itself gave to that number;
can't it find one, then it refuses. After your yes the app itself holds the door: Claude Code asks it before every step, and it lets those
calls through, word for word, each one time. Paying, and reading keys and passwords, are never let through. (`carry` is the part to read.)

**Your files.** `files.js` is stricter still: Claude has no tool for files at all. It gets a list of names, sizes and dates, and answers with
steps in JSON, such as `{"move": "Downloads/acids.pdf", "to": "Documents/School"}`. The app checks each one (is it in one of your six
folders? is it part of a project? is that name free?), shows you the list, and moves the files itself after your yes. It writes down
what it is going to do before it does it, in `moved.json`, and `undo` reads that backwards.

**Pictures on the whiteboard.** Claude writes `picture periodic table` on the board, and `library.js` looks for it in Wikimedia
Commons, the picture library of Wikipedia, which needs no account. A link is only shown when it came out of a web search, never
when Claude only remembers it.

**Your plan is used up?** `limit.js` reads when it is back. Until then Blob says so and starts nothing: it used to listen on and
send every scrap it heard as a new question.

**Your morning brief** (`brief.js`): Ridge keeps it. Blob asks for it over the private line and sends back what must change. This
needs a Ridge that knows those lines. `briefPage` makes a list of it for the panel (`src/ui/brief.js`), and `readOut` the words when it
reads it to you, without asking Claude. In those words, and in Claude's own, `{{brief at b3}}` stands in front of what is said about
the third thing: when the voice gets there, that row lights up.

**To-dos.** your Claude account is already connected to Todoist, so there is no key to paste. `errand.js` starts a second, small
Claude that can do three things only: find, add and tick off. It never hears your question or sees your screen: the app hands
it one ready-made call, and reads what Todoist answers straight from that call. The Claude you talk to gets your list only
with a question that is about things to do, and can't reach any account itself.

**Opening a program.** `apps.js` compares what you said with the names in the Start menu and the windows that are open. Is it open,
then that window comes to the front, otherwise it is started. Only what stands in the Start menu can be started.

**His own mouse.** `second.ps1` lists the buttons and fields of one window by name, and can press, fill in, scroll and drag there with
messages to that window, so your mouse stays yours. `second.js` shows Claude that list with a picture of the window, gets one step back
("press 12"), and looks up what number 12 really says before it decides whether that is allowed. `Pointer` in `windows.js` draws the blue
arrow. If only a real mouse will do, he asks first, and then it goes as below.

**Using your screen, with your mouse.** Three files, each with one job. `hands.ps1` is the hands: it can click, type and scroll, and decides nothing.
`driver.js` is the head and the brakes. It takes a picture, asks a Claude without any tools for the one next step ("click Save, at 640,
212"), checks in code whether that is allowed, lets the hands do it, and looks again: about two seconds a step, thirty at most.
`main.js` shows it: the line around your screen, the bubble, the question when it needs a yes. The brakes are in code and not in the
instructions to Claude, because what stands on a page can be written by anybody, also by somebody who wants to fool it. Sending,
deleting, posting, installing and accepting ask you first. Paying, passwords, password keepers, terminals and Claude itself: never.
Did the answer come after reading a page, a mail or a file, then it asks before it begins at all.

## The files

| File | What it does |
|---|---|
| `src/main.js` | starts everything, decides what a click, a key or an answer leads to |
| `src/windows.js` | makes the windows and moves the blob |
| `src/places.js`, `src/moves.js` | only sums: where things go, and how it gets there |
| `src/brain.js`, `src/marks.js` | Claude: start, ask, listen, stop; and the marks in its answers |
| `src/second.js`, `src/second.ps1`, `src/ui/pointer.*` | his own mouse, in one window |
| `src/driver.js`, `src/hands.js`, `src/hands.ps1`, `src/apps.js` | using your screen, with its brakes; the mouse and keyboard; opening programs |
| `src/point.js`, `src/ui/ink.html` | rings, lines and arrows on your screen |
| `src/make.js` | hands something to make over to the Claude app |
| `src/eye.js`, `src/ears.js`, `src/voice.js` | the picture of the screen; hearing; speaking |
| `src/tasks.js`, `src/errand.js`, `src/clock.js` | the to-do list; the way to Todoist; timers |
| `src/day.js`, `src/brief.js` | your calendar, for a question about your day; your morning brief |
| `src/reach.js`, `src/accounts.md` | your accounts: looking, and making, changing or deleting after your yes |
| `src/files.js`, `src/files.md` | your files: finding, opening, arranging, and putting back |
| `src/french.js` | which language you speak, and short commands in French |
| `src/library.js` | pictures, videos and pages for the whiteboard |
| `src/turns.js`, `src/limit.js` | when you are done talking, what is a yes; when your plan is used up |
| `src/door.js` | the private lines to the notch and Ridge |
| `src/full.js`, `voice/full.py` | is something in full screen? |
| `src/where.js`, `src/remote.js`, `src/tabs.js`, `src/lines.js` | "go to the top left"; "next song"; "next tab"; what it says by itself |
| `src/mail.js` | is this about your mail? Then the way there begins before you have finished; and your mail as rows for a list |
| `src/nearby.js`, `src/here.ps1`, `src/ui/map.js` | places: looking them up, where this PC is, and the map on the whiteboard |
| `src/store.js` | settings and chats on disk |
| `src/prompt.md`, `src/teach.md`, `src/hints.md` | what Claude is told, in plain English |
| `src/ui/` | the pages: `float`, `panel`, `say`, `board`, `large`, `menu`, `todo`, `settings`, and the drawing (`liquid`, `blob`, `acts`) |
| `voice/` | `listen.py`: sound in, words out. A good one to read |
| `tests/` | `npm test` checks the sums, the memory, the marks, the to-dos and the Claude part |

Good first reads: `places.js` (small, only sums), then `voice/listen.py`, then `brain.js`.

## Where your things are

`%APPDATA%\Blob`: `settings.json`, `chats.json`, `todoist.json` (the names of connections it stays away from), `moved.json` (which files it moved, the last ten times), `Blob.md` (your notes) and `log.txt` (only if something went wrong).
Pictures of your screen are never saved. Questions, and the pictures you send with them, go to Claude through your own plan.

## Changing it

```
npm install                   gets Electron, once
npm test                      the checks
node tools/build.js           makes out/Blob
tools/install.ps1             puts it in its place and starts it
```

To remove it: quit it, then delete `%LOCALAPPDATA%\Programs\Blob`, `%APPDATA%\Blob` and "Blob" in the Start menu.

## The website and the video

`site/` is the website: one page, no framework. He is the "o" of his own name, falls out of it and goes down the page with you.
Every place he can be is a `<i class="stop">` in `index.html`; `site.js` finds where he should be for the scroll and lets a
spring follow. His body is the app's own code (`src/ui/liquid.js`, `blob.js`, `acts.js`), so the blob there is the real one.
- `node tools/logo.js` draws the logo (`site/logo.svg`, the word) and the face alone (`site/mark.svg`), both in one colour.
- `node tools/site.js` makes `out/site`, a folder that can go on any web server. `vercel.json` says so to Vercel, which puts it on https://blob-lamine.vercel.app after each push.
- `tools/film` films that page: `electron tools/film` with the site served on port 8791. The page gets a clock that stands still
  between two pictures (`clock.js`), so the film never stutters; `script.js` says what happens when. `W`, `H` and `ZOOM` give the
  size: 1080 x 1350 at 2 for a post, 1920 x 1080 at 1.5 for a wide one.
