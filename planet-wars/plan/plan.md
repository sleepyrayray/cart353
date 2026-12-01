# Planet Wars — project notes

For CART 353, I'm making a 2D p5.js simulation where someone watches planets grow around a Sun-like star. The star always has the same mass as our Sun, but the planets can turn out differently each run.

The idea is still based on real planet formation and gravity, but I don't need to follow every detail exactly. I want it to feel more stylized, with sizes, timing, and interactions adjusted so things are actually interesting to watch. Keep the research as a starting point and note anything that's simplified or exaggerated.

## How I picture it

Press Play and watch the planets form. Dust is already moving around the star, both on-screen and off-screen. Start with 15–20 seeds across a wide band, with more orbits in the roomier outer area. Neighbouring orbits start at different angles so they don't bunch up right away. They start dust-sized and grow smoothly as material actually touches them. Gravity can change their slightly oval orbits, and they can merge on contact or fall into the star, leaving fewer planets. No breaking apart or separate crash effects yet.

Keep the planets that form from dust colourful, each with its own colour. Colour starts appearing after three dust particles are collected. Give each bit of dust a small boost to visible growth so planets are easier to see before clearing ends. Ease the growth a little more slowly, with the same dust growth cap of half the star's size. Once the dust clears, that's the planet's base size. Draw the Sun and grown planets a little larger, but keep seeds dust-sized at the start. Draw the Sun in front so anything that hits it disappears behind it.

Start every run at the maximum dust setting for the current screen size, capped at 6,750 particles. Dust starts across the screen and beyond its edges because concentrating it on-screen made the simulation laggy. From about 0:30, leftover particles ease out of their orbits in loose outward arcs and keep moving past the edges. Stagger the exits so the last dust can stay visible close to 1:30. Keep the same growth per bit of dust. Pausing stops the timer too.

Use an invisible grid so each bit of dust only checks nearby seeds. List each seed in every square it can reach so dust can still touch it across a grid line. Save each seed's collection radius once per physics tick. Keep the Sun pulling on all the dust.

At 1:30, the dust is gone and comets start arriving automatically. Meteoroids wait until 30 seconds of active playback after the first comet enters the screen, so expect them just after 2:00. Both slide in from a random edge of the simulation. The top of the controls bar is the bottom edge. Up to 40 comets and 5 meteoroids can be active at once, including arrivals still entering. Each type has its own 0.75–1.5 second arrival timer when slots are open. A visitor frees its slot when it leaves the screen, hits the star, or is removed in an encounter. Pause freezes the encounters and arrival timers. Reset starts everything over.

Meteoroids have small red cores and red trails that shrink and fade. Let both the red and blue trails linger for 1.2 seconds so they’re easier to see. Their speeds vary, and I exaggerate planetary gravity so their flybys are easier to see. When two regular meteoroids touch, they merge into one that's twice the normal width and starts at twice their average speed at contact. If a big meteoroid hits another meteoroid, big or small, one big meteoroid keeps going with the same size, path, and damage. The other disappears and frees a meteoroid slot.

A regular meteoroid takes one life and a bigger one takes up to two. Take away protection in reverse order: laser defense, the glow, the size boost, the rings, each moon, then the planet itself. A bigger meteoroid can take out a planet with just one moon or no protection. A meteoroid destroys a comet in one hit. When a meteoroid hits a planet, a comet, or the star, its core disappears and its trail fades. Destroyed planets fade over 0.8 seconds.

Mergers can add or restore three little grey moons one at a time, then Saturn-style rings, then a 20% size boost. That's as far as mergers go for protection. The size boost eases in and out without changing the planet's mass. Eating a comet works the same way. Two comets combine into a single comet without defenses.

Once a planet gets the size boost, keep it alive for 30 seconds of active playback and it starts to pulse in its own colour every 1.5 seconds, with a glow that spreads well beyond the planet. That's the sign that life has begun, and the glow counts as one layer of protection. If a meteoroid takes only the glow, start another 30-second wait. If it also takes the size boost, start the timer again only after the planet earns the boost back. More mergers don't rush the timer.

Keep the glow for another 30 seconds of active playback to earn laser defense. The planet fires slow shots in its own colour at nearby meteoroids or resident planets. Shots travel at 70 pixels per second on desktop and fade out at the end of a 3-second flight. On mobile, slow them down so they travel at most a third of the play area's shorter side without changing when they fade. Each planet waits 1.5 seconds between shots. Comets aren't targeted, but a stray shot still destroys them. A shot destroys a meteoroid or strips one layer from a resident planet. A planet with no protection is destroyed. If the planet loses just its laser defense, it can earn it back after another 30 seconds with the glow.

The Sun and planets pull on comets and meteoroids, but neither visitor pulls back. Give comets an exaggerated mass of 5–30 Earth masses for mergers only. Draw them icy blue, with a 6 px body like a regular meteoroid, at 30% opacity. Give them a matching trail that shrinks and fades. Their speeds vary, and their starting paths favour the inner system, giving them more chances to cross resident orbits. A resident planet absorbs a comet on contact, even when the comet looks bigger. When two comets touch, the more massive one absorbs the other and frees one visitor slot.

Make mergers look like one planet is eating the other. Between residents, the planet with more layers of protection survives. If both have protection and the same number of layers, give each an even chance. If neither has protection, the bigger one wins. The absorbed body slides into the moving survivor and shrinks away over about a second. The survivor gains physical mass at contact but only gets visibly bigger if the merger unlocked the size boost. Mergers between planets of the same type also combine momentum. Eating a comet keeps the resident's position and velocity at contact. Pause freezes the animation, and Reset clears it.

A merger shouldn't delete the resulting planet just because it gets bigger. If both centres were outside the star, don't let the merger's position adjustment put the survivor inside it. Keep its contact position in that case, while still combining mass and momentum. Actually moving into the star can still remove it.

Then just watch what happens. Planets might change orbits, crash, merge, or get sent away. Not every encounter needs to cause a disaster. The point is to see how the system reacts. No black holes or anything too complicated for now.

Call out the last planet standing once per run. Comets don’t count. Once the last planet fades out, freeze the timer and scene, disable Play, and leave a message asking for Reset.

Keep the screen-reader description short: say what’s on the screen and what happens after pressing Play.

Keep the welcome focused on watching planets grow from dust, then ask for Play. Report the first few planets once three colourful ones are visible. Call out their colours at 0:30 or later, once at least two are visible while there’s still dust. Queue the leftover-dust line at 1:00 or later, once two colourful planets are visible, before 1:30. Queue the comet line at 1:30 when arrivals start. Wait for at least two meteoroids on screen before announcing them.

Keep the live reports tied to what happens. During formation, report a merger and the new moon together if the survivor gains one. Later, call out planets trading shots, a hit that knocks out a planet's laser tech, or a shot that takes out a resident planet. Leave out the swallowed-comet report because it happens so often. A planet that just loses protection isn't a takedown. Drop live reports that have been waiting for 12 seconds. The same report can repeat after 30 seconds if the event happens again.

Keep the lines short, conversational, and centred. Type them in letter by letter, one at a time. Give each full message at least eight seconds to read, and leave it up until the next one starts typing. Pause keeps the current line on screen. After the meteoroid intro, show a random tip after 15 seconds without a new message. Show all eight before repeating any, and wait at least 90 seconds before showing the same tip again.

## To do

1. Research as needed. The research notes are saved outside the repo. Refer back to them when adding something new, especially the incoming objects and what they can do.

2. Keep the screen simple. Centre the Sun above the bottom controls bar. Keep the message screen on the left and Play/Pause, Reset, and the timer close to it on the right. On narrow windows, stack the message screen above the buttons and timer. Reset goes back to 0:00, shows the welcome message, and waits for Play. Cap the screen at 580 px and centre the whole group on wide windows. Use flat navy colours and Silkscreen for the retro look. Block the right-click menu across the page. Stick to normal playback speed.

3. Make formation easier to follow. Growing seeds, shared dust, gravity, and mergers are working. Keep adjusting the pacing and visuals without making it laggy.

4. Keep encounters tied to dust clearing. Comets start arriving at 1:30 once all dust is gone. Give them 30 seconds on their own before meteoroids arrive.

5. Try the encounters. Check that the glow and laser defense each take 30 seconds to earn, that meteoroids strip layers in reverse, and that lasers can hit comets without targeting them.

6. Polish the visuals and controls where needed.

7. Get it ready to present. Check the GitHub Pages version, organize the sources, and prepare the final presentation. Leave the README alone until I'm ready to update it.
