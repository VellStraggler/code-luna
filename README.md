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

## TODOS:
- Earth to be on background camera that never moves
- Welding tool becomes mouse icon when equipped, leaving empty box
- Same with factory block
- Laser gun produces target icon for shooting.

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
### Implemented:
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
### Not Implemented:

## World Mechanics
### Implemented:
- Five meteorite landing sites are found across the world
- Meteorites go into mining mode when touching a player or bot
### Not Implemented:
- Multiple meteorite landing sites determined by player count
- Top-down player view that lazily follows the mouse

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