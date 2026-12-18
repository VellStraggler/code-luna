# Program Name: Code: Luna

## Dev Running Instructions:
Install dependencies with `npm install`, then start the game with `./bin/run.sh` or `./bin/run-debug.sh`.
Run unit tests with ```npm test``` and type checks with ```npm run typecheck```. Test files live in ```test/``` and are not included in the production bundle.
Debug mode uses the original spawn positions and starter robot. Production builds always use the normal starting layout.

## Current Design:
Typescript in Phaser on static GitHub Pages site with a local cache.

## Future Design: 
Typescript in Phaser, ported to desktop with Electron, backend server running in C# on AWS EC2

## Basic Description:
StarCraft but using programmable, modular robots. Collect gas and stone from meteorite sites and ship gas back to Earth.

## Basic Architecture: 
- Robot programs use a bounded, Python-like interpreter updated with the game loop.
- Web-based game at 60 fps. Simple graphics
- Write so that rendering and update information are entirely separate jobs (decoupled for future backend design with an EC2)

## Robot programs

The robot monitor lets you edit named, no-argument functions and run one with its play button.
Functions can call each other and return values. For example:

```python
# Function: travel
move(0, -100)
wait(2)
```

```python
# Function: patrol
travel()
if canMove():
    goHome()
```

The language supports numbers, strings, `True`, `False`, `None`, local assignments,
arithmetic, comparisons, `and`, `or`, `not`, `if`/`else`, `while`, and `return`.
It is a Python-like subset, not full Python. Indent blocks with spaces.

Commands are `move(x, y)` (relative meters; one block is 32 pixels), `aim(x, y)`, `shoot(x, y)`
(world coordinates), `selectBlock(name)`, `place(x, y, factoryIndex)` (factoryIndex
defaults to 0), `weld()`, `goToMine()`, `goHome()`, and `wait(seconds)`. Queries
include `canMove()`, `canMine()`, `hasCpu()`, `hasDrill()`, `getStone()`,
`getGas()`, `getFreeStorage()`, and `getMeterRange()` (estimated metres).
Movement sets a goal and does not wait for arrival; `wait` pauses the program.
Running another function replaces the current program; the monitor's Stop button
cancels it. Programs continue when the monitor closes. Robots and their function
edits are saved automatically in this browser's local storage and restored on
reload; running programs do not resume. Instruction and call-depth limits stop
runaway programs.

## BUGS:
- some images have outlines where there should be transparency
- Dark side of moon is just a circle, should be pretty arc.
- user can add more than capacity on a robot.
- the fading whiteness effect should be seen on all images of a given object when they are placed.

## TODOS:
- Earth to be on background camera that never moves
- Welding tool becomes mouse icon when equipped, leaving empty box
- Same with factory block
- equipped laser gun produces target mouse icon for shooting at.
- Create cloud-like smoke icon for use as rocket exhaust and crash-landing smoke.
- Rockets leave a line of exhaust clouds which start at full scale, then dissipate by expanding to 150% size and fading to 0 opacity by that point, a 3 second life span.
- Create meteorite icon, meteorites spawn out-of-map and fall at 30 degree angle, landing at a pre-determined location. When they land, emit many "exhaust clouds" in a circle around it who also expand and fade in the same way. The meteorite should immediately be despawned, with a cosmorite crystal area immediately being spawned in on impact. Ensure all robots are able to mine it from the moment it is created, and ensure that meteorites have the highest draw depth they can.
- Moon should fade in much sooner so that the user cannot easily see the whole map when fully zoomed out.
- dropped items should be given a life span of 3 minutes. If they are not picked up by that point they are to be deleted from Phaser and the game.
- in normal gameplay (not sandbox), 9 bots should be spawned on the edges of the map. 3 static bots, 3 wanderers, 2 fighters, and 1 medium fighter.
- Add a filter to the chat that the user can type in. Should appear below the top bar when expanded, looking like `| filter: [__________] |`. This filters the chat to all messages that include that text, ignoring case. Default to filter to "hints"
- stars and earth should be put on their own layer that does not move with the camera. Their positions should match where they are when the map is fully zoomed out. You could rename the uiLayer to the staticLayer with sublists uiLayer and spaceLayer.
- camera should have more flowy movement and follow where the player is going. If the player moves right, the camera moves with acceleration and goes a little past so the player is more left-aligned than centered. Store this general camera offset as in constants as 100 to start, will tweak later. If the player moves diagonally, the offset should also be diagonal.
- player should be able to create a base out of 8 blocks in this fashion: frame, skip, aluminum-with-radio-transmitter dish for row 1, aluminum, storage, aluminum for row 2, and aluminum, steel-with-cpu, aluminum for the bottom row. Make the check for whether a robot can become a base to simply be when it has only these specific 8 blocks.
- shrink the clickable area of an open monitor button to only be the size of the white rectangle.
- push speed currently matches the users walking speed. It should instead match driving speed if that robot were to be turned on.
- set up for gameplay music that plays on loop, but does not play in main menu, loading, or during the intro. Set up for main menu music too.
- Hints to be written in robot chat in this format: "[Hint]: You've been cut by sharp rocks. Use a robot to push you across rocky terrain instead." Hints are enabled by default. Add that as a hint that is triggered when the user first gets damaged by a rock. Store this in local cache as new section, HintsTriggered, so the user doesn't get the same hint twice. Add to this cache even if hints are not enabled.
- More hints: "[Hint]: An immobile enemy robot is nearby! Be cautious" for when a robot without wheels is nearby
    "[Hint]: A mobile enemy robot is nearby! Be wary" for when a robot with wheels is nearby
    "[Hint]: Place a factory block (item 3) to start building robots!" for when the factory block tool is first equipped.
    "[Hint]: You're very close to death! Get back to your base to get fixed up" for when the user has less than 50% health left
- Settings page clickable from main menu and pause menu, a new bottom button like the others. Settings page is one column of checkbox text and sliders. [ ] silly audio, [X] game hints, music volume from 0 to 100, and gameplay volume from 0 to 100. No fixed increments. Silly audio switches to use all the audio files found in assets/silly-audio (not made yet).
- Speed slider in sandbox has too much padding, reduce.

## NEED TO TEST:
- Add ability to scan with 360 camera, which returns a list of objects seen within a 15-block radius. Not robots specifically, but blocks and their parts, dropped items, rocky zones, bases, and crystals. In user code this will be a simple object class that contains a string name of the object and its location on the map. You already have a new part-camera image, but a scan should cost half as much as a laser shot.
- All robots should now store a team tag. Robots made by robots inherit their team. Start with three teams: player, neutral, and enemy. Any non-player-team robot cannot use energy and is always at empty storage capacity. You may do this by resetting the storage each frame. Add a button centered over the first monitor, which says CONVERT. This is the only way a user can gain access to the robots code as well, so there should be a green-transparent overlay over that monitor behind the convert button.
- Ensure a scan does not include any blocks/parts from the source robot doing the scan.
- If a user has a tool equipped, it currently does not get to see monitor open notifier buttons hovering over blocks. Instead, let’s have clicking on these override the tool behavior and open the monitor instead. This means clicks should be consumed, with open-monitor buttons and open screens taking precedence over tool actions. Let’s no longer un-equip tools when monitors are opened or anything is clicked either.

## Graphical Features
### Not Implemented
- Players, blocks, and parts can have idle animations
- Explosions when blocks/parts are destroyed

## Shooting Mechanics
- Shooting a robot breaks off a block
- Shooting a player damages the player
- Laser-mounted blocks can still fire after breaking off
- Players can take refuge in bases
- lasers have a cost and cannot be fired when you can't pay
- Lone blocks are destroyed when fired upon
- Health is taken into account for damage 2-fold
- Health is restored for newly-broken-off parts
- Lasers fire from the gun itself, not just the origin of the robot
- Blocks can be reduced to minerals

## World Mechanics
- Five meteorite landing sites are found across the world

## Robot Mechanics
### Warning to the Devs:
- Do NOT alter bounce or drag on any physics object. It will bounce into oblivion.
### Implemented:
- Robots are made of multiple modular pieces
- Robots maintain functionality of residual pieces and parts
- non-wheeled robots cannot be moved
- singular blocks have a high level of force resistance

## Asset Addition Protocol:
When adding an asset, add it to ```constants.ts``` as well.
If it has multiple frames, these must also be added.

## Next steps:
1. Minerals on top of meteor hole