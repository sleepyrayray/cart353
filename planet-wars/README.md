# Planet Wars 🪐

Ray Hernaez

[Link to Project](https://sleepyrayray.github.io/cart353/planet-wars/)

## Description

A 2D p5.js simulation where you watch planets grow from dust around a star. Once the dust clears, blue comets and red meteoroids fly in. Planets can merge, gain protection, or get destroyed, so each run can play out differently.

### Controls & Interaction

- **Play / Pause:** Start, pause, or resume the simulation.
- **Reset:** Start a fresh run. Press Play to begin again.
- **Timer:** Shows how long the simulation has been running.
- **System messages:** Point out what’s happening during the run.

### Gameplay Screenshot

![Planets with moons and rings orbit a star as blue comets and red meteoroids pass by](assets/gameplay.png)

### Protection Layers

Planets gain protection in this order:

1. **Moons:** Each merger adds one moon, up to three. Each moon counts as its own layer.
2. **Rings:** The next merger adds rings once all three moons are in place.
3. **Size boost:** Another merger makes the planet 20% bigger.
4. **Life glow:** Keep the size boost for 30 seconds and the planet starts to glow.
5. **Laser defense:** Keep the glow for another 30 seconds and the planet starts firing at nearby threats.

Hits take layers away in reverse order, starting with lasers and ending with moons. Any damage left after the protection is gone destroys the planet. Lost layers can be earned back the same way.

### How Things Interact

- **Star:** Stays in the centre and pulls on dust, planets, comets, and meteoroids. Objects that hit it disappear.
- **Dust:** Orbits the star and sticks to planet seeds on contact, making them grow. Leftover dust drifts off-screen.
- **Planets:** Pull on each other and merge when they touch. The planet with more protection survives. If neither has protection, bigger wins. If both are protected and tied, either can win.
- **Blue comets:** Can merge with each other or be absorbed by planets. Absorbing a comet can add protection without knocking the planet off course.
- **Red meteoroids:** A regular hit does one point of damage. Two regular meteoroids can merge into a bigger, faster one that does double damage. Meteoroids can also destroy comets on contact.
- **Lasers:** Planets aim at nearby meteoroids or other planets. A shot destroys a meteoroid, damages a planet, or destroys a comet if it gets in the way.

The star and planets can bend the paths of comets and meteoroids.
