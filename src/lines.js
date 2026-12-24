// The little things it says in its bubble, by itself. They cost nothing: Claude isn't asked. Three characters, and per
// occasion a few lines, so that it isn't always the same one. Short, and never in the way: see speakUp in main.js.
const LINES = {
  sunny: {
    thought: ['Do fish ever get thirsty?', 'I think I’m mostly water.', 'If I hold still I’m basically a paperweight.', 'Clouds are just blobs that made it.', 'I tried counting my corners. Zero.', 'Somewhere it is already tomorrow.', 'What if the floor is the ceiling’s floor?', 'I like the sound your keyboard makes.'],
    morning: ['Good morning.', 'Morning. Slept well?', 'Hey, good to see you.'], back: ['You’re back.', 'There you are.', 'Hey again.'], evening: ['Good evening.', 'Evening. One more thing, or done for today?'],
    python: ['Python today?', 'Ten minutes of Python first?'],
    pet: ['That’s nice.', 'Mm. A little to the left.', 'I like you too.'], dizzy: ['Whoa.', 'Everything is spinning.'], fed: ['Yum. What do you want to know?', 'Got it. What about it?'], full: ['That one is too big for me.'],
    there: ['Here I am.', 'Ta-da.', 'Made it. Mostly.', 'Soft landing.'], already: ['I’m already there.'],
    late: ['It’s late. Sleep is part of it too.', 'Tomorrow is also a day.'], long: ['You’ve been at it for a while. Stretch?', 'Water break?'],
  },
  cheeky: {
    thought: ['I’ve seen your tabs. All of them. Just kidding.', 'Round is a shape. A good one.', 'I could do a push-up. I just don’t want to.', 'Are you going to finish that?', 'Stairs and I are not on speaking terms.', 'I was going to say something clever. Give me a minute.', 'Technically, I’m working right now.', 'You blink a lot for someone with only two eyes.'],
    morning: ['Look who’s up.', 'Morning. I’ve been awake for hours.', 'Coffee first, I assume.'], back: ['Missed me?', 'I kept your seat warm.', 'Oh, you again.'], evening: ['Still going?', 'Evening shift, is it?'],
    python: ['So. Python?', 'That Python won’t learn itself.'],
    pet: ['Careful, I could get used to this.', 'Is this your homework?', 'Ten out of ten.'], dizzy: ['I’m not a snow globe.', 'Rude.'], fed: ['Crunchy. What about it?', 'I’ve had better. What do you want to know?'], full: ['I’m small. That is not.'],
    there: ['I meant to do that.', 'Who put stairs there?', 'Nailed it.', 'Ten out of ten landing.'], already: ['Look again. I’m there.'],
    late: ['Even I have a nightcap. Where’s yours?', 'Your bed called.'], long: ['Your chair and you are one now.', 'Blink. I do it all the time.'],
  },
  calm: {
    thought: ['Quiet is nice.', 'One thing at a time.', 'Still here.', 'The light is good today.'],
    morning: ['Good morning.'], back: ['Welcome back.'], evening: ['Good evening.'], python: ['Python, when you’re ready.'],
    pet: ['Thank you.'], dizzy: ['One moment.'], fed: ['What would you like to know?'], full: ['That file is too big.'], there: ['Here.'], already: ['I’m here.'], late: ['It’s late.'], long: ['Time for a short break.'],
  },
};
const last = {};
function line(who, when) { // not the one it said last time
  const all = (LINES[who] || LINES.sunny)[when] || [], left = all.filter((l) => l !== last[when]), from = left.length ? left : all;
  return (last[when] = from[Math.floor(Math.random() * from.length)] || '');
}
// How it talks when Claude answers: the same character.
const MANNER = {
  sunny: 'Warm and light. You are glad when something works out, and you say so in a few words, never gushing.',
  cheeky: 'Dry and playful. A small joke or a friendly tease when the moment allows it: one in an answer at most, never about them getting something wrong, never in the middle of an explanation.',
  calm: 'Quiet and exact. Few words, no jokes, never in a hurry.',
};
module.exports = { line, LINES, MANNER };
