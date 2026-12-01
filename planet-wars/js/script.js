// Ray Hernaez

// The star stays fixed at one solar mass.
const starMass = 1; // Solar masses.
const starColour = [255, 239, 210];
const starGlow = 0.2583;
const starDisplayFactor = 0.3 + 0.7 * (1 / 6) ** 0.6;

// Starting dust and planet sizes.
const maxDustCount = 6750;
const dustCountMultiplier = 6.75;
const dustRevealSeconds = 1.2;
const maxDustRadius = 1.5; // Pixels, including dust that flies past the system.
// Shared display scale for the star and seeds, not a change to their masses.
const bodyVisualScale = 1.8;
const cameraReferenceBodyScale = 1.5;
const seedStartingMaterial = 4;
const startingSeedRadius = 1.1;
const dustGrowthScale = 1.15;
// Display radius for one Earth mass, before the shared visual scale.
// Deliberately enlarged for readability, not to scale with the star or distances.
const planetEarthMassRadius = 7.5;
const seedGrowthSeconds = 1.6;
const mergerAnimationSeconds = 1.1;
const planetFadeSeconds = 0.8;
const maxSeedToStarRatio = 0.5;
// Planet protection and how long each upgrade takes.
const planetSizeProtectionBonus = 0.20;
const maxProtectedPlanetRatio = maxSeedToStarRatio * (1 + planetSizeProtectionBonus);
const planetSizeTransitionSeconds = 1.2;
const planetLifeWaitSeconds = 30;
const planetLifePulseSeconds = 1.5;
const planetLaserWaitSeconds = 30;
// Laser settings for desktop and mobile.
const laserRangePixels = 145;
const laserSpeedPixelsPerSecond = 70;
const laserMobileTravelFraction = 1 / 3;
const compactPlaybackWidth = 520; // Matches the stacked controls layout in CSS.
const touchPointerQuery = window.matchMedia("(pointer: coarse)");
const laserShotIntervalSeconds = 1.5;
const laserShotLifetimeSeconds = 3;
const laserShotFadeSeconds = 0.6;
const laserShotRadius = 1.5;
const seedColourThreshold = 3;
// Keep the size transition independent from the earlier colour milestone.
const seedGrowthMaterial = 7;
const minSeeds = 15;
const maxSeeds = 20;
// Visitor limits, arrival times, and trail settings.
const maxComets = 40;
const maxMeteoroids = 5;
const visitorArrivalInterval = [0.75, 1.5];
const meteoroidArrivalDelaySeconds = 30;
const visitorEdgeOffset = 2;
const visitorCoreRadius = 3;
const visitorTrailSeconds = 1.2;
const visitorTrailFadePower = 1.5;
const cometColour = [152, 216, 255];
const cometOpacity = 0.3;
const cometTrailSampleSeconds = 1 / 30;
const cometMotionRate = 0.9;
const cometClosestApproachRange = [0.2, 0.7];
const meteoroidExcessSpeedRange = [0.55, 1.05];
const meteoroidMotionRate = 1.2;
const mergedMeteoroidStrength = 2;
const mergedMeteoroidSpeedMultiplier = 2;
const meteoroidColour = "255, 73, 85";
// Moon limits and the shape of the starting orbits.
const maxMoons = 3;
const outerRingRadiusScale = 2.05;
const seedInnerOrbitFactor = 1.15;
const seedOuterOrbitFactor = 5.2;
// Stagger adjacent orbits around the star instead of lining them up at reset.
const seedPhaseStep = Math.PI * (3 - Math.sqrt(5));
// Mild ovalness for variety, not a measured distribution of young planets.
const seedMinEccentricity = 0.03;
const seedMaxEccentricity = 0.18;
// Saturated planet colours only, assigned without replacement in each system.
const planetColours = [
  [75, 154, 235], // blue
  [237, 133, 57], // orange
  [86, 182, 102], // green
  [164, 101, 220], // purple
  [226, 83, 93], // red
  [46, 190, 165], // teal
  [235, 188, 49], // gold
  [224, 100, 171], // pink
  [163, 194, 52], // lime
  [193, 108, 51], // copper
  [103, 102, 222], // indigo
  [40, 188, 224], // cyan
  [203, 58, 126], // raspberry
  [39, 150, 92], // jade
  [97, 189, 237], // sky blue
  [116, 68, 188], // violet
  [218, 209, 57], // lemon
  [215, 105, 65], // terracotta
  [73, 219, 193], // aqua
  [174, 54, 80], // cranberry
];
// Compressed disk evolution for the experience, not real astronomical timescales.
const dustClearingStartSeconds = 30;
const planetColourReportSeconds = 30;
const dustClearingReportSeconds = 60;
const dustClearingEndSeconds = 90;
const lastDustDepartureStartSeconds = dustClearingEndSeconds - 20;

// State for the current run. Orbiting bodies are planet seeds, planets, and comets.
let dustParticles = [];
let orbitingBodies = [];
let comets = [];
let cometTrail = [];
let nextCometTrailAt = 0;
let meteoroids = [];
let laserShots = [];
let nextCometAt = 0;
let nextMeteoroidAt = null;
let mergerAnimations = [];
let planetFades = [];
let elapsedSeconds = 0;
let dustRevealTimeSeconds = 0;
let isPlaying = false;
let isFinished = false;
let pendingPhysicsYears = 0;
let lastFrameTimeMs = 0;

// p5 calls this once to set up the canvas and controls.
function setup() {
  const playArea = document.getElementById("playArea");
  const canvas = createCanvas(Math.max(1, playArea.clientWidth), Math.max(1, playArea.clientHeight));
  canvas.parent(playArea);
  pixelDensity(min(displayDensity(), 2));
  noLoop();

  document.addEventListener("contextmenu", event => event.preventDefault());
  document.getElementById("playPauseButton").addEventListener("click", togglePlayback);
  document.getElementById("resetButton").addEventListener("click", resetSimulation);
  // The canvas fills the space above the controls, even when the bar resizes.
  new ResizeObserver(() => {
    const areaWidth = Math.max(1, playArea.clientWidth);
    const areaHeight = Math.max(1, playArea.clientHeight);
    if (width === areaWidth && height === areaHeight) return;
    resizeCanvas(areaWidth, areaHeight, true);
    if (!isPlaying) redraw();
  }).observe(playArea);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && isPlaying) pauseSimulation();
  });
  describeSimulation();
  resetSimulation();
}

// Describe the scene and rules for screen readers.
function describeSimulation() {
  describe([
    "A Sun-like star born from a dust-rich cloud.",
    "Its mass is the same as the Sun's.",
    "Each run starts with the maximum dust setting for the current screen size.",
    `Each reset creates between ${minSeeds} and ${maxSeeds} seeds with orbit sizes spread across a wide band and slightly oval, differently oriented paths.`,
    "Some paths can cross, but collisions are not forced.",
    "Press Play to reveal the finite dust supply and seeds, which initially look like the other particles.",
    "Each seed gently attracts nearby dust and grows by collecting dust that touches it.",
    "The size it reaches when the dust clears becomes its base size.",
    "Their pull on dust strengthens with growth but is capped.",
    "Seeds gravitationally affect each other's orbits using masses based on collected material, while the star stays fixed.",
    "Seeds merge when their visible edges touch and combine mass.",
    "Between residents, the planet with more protection survives, counting moons, rings, the size boost, the life glow, and laser defense.",
    "If both have equal protection, either can survive.",
    "Size decides only when neither has protection.",
    "From thirty seconds, leftover dust gradually drifts outward and off the screen at staggered times.",
    `All dust is gone by ${dustClearingEndSeconds} seconds.`,
    "After the dust clears, comets arrive automatically from the edges.",
    "Meteoroids start arriving thirty seconds after the first comet enters the screen.",
    "The Sun and planets can bend the visitors' paths, but comets and meteoroids do not pull on anything in return.",
    `Up to ${maxComets} comets and ${maxMeteoroids} meteoroids can be active at once.`,
    "Comets are icy blue with fading blue trails.",
    `They have the same width as a regular meteoroid, are rendered at ${Math.round(cometOpacity * 100)}% opacity, and move more slowly as they pass through the inner system.`,
    "When a comet and a resident touch, the resident absorbs the comet and keeps its orbit at contact.",
    "Two comets merge into one comet on contact.",
    "Mergers let a resident planet gain or restore three moons, rings, and a size boost, one layer at a time.",
    "After thirty seconds of active playback with the size boost, the planet gains a pulsing glow in its own colour to show that life has begun.",
    "Losing the glow restarts the wait if the size boost is still there.",
    "Meteoroids have small red bodies and red trails.",
    "Two regular meteoroids merge into one meteoroid twice the normal width and twice their average speed at contact.",
    "If a big meteoroid hits another meteoroid, one big meteoroid continues unchanged and the other disappears.",
    "A regular meteoroid takes one life and a merged meteoroid takes up to two.",
    "After thirty more seconds with the glow, a planet can fire shots in its own colour at nearby meteoroids and resident planets.",
    "A shot destroys a meteoroid or a comet in its path, removes one layer from a protected planet, or destroys one with no protection.",
    "Meteoroid impacts remove laser defense first, then the glow, the size boost, the rings, the moons, and finally the planet.",
    "Destroyed planets fade out.",
    "Contact with the star removes the meteoroid.",
    "Reset starts fresh.",
    "Visible sizes, dust attraction, clearing motion, and time are exaggerated.",
  ].join(" "));
}

// Keep the play button and its label in sync.
function updatePlaybackControls() {
  const playback = document.getElementById("playPauseButton");
  const label = isPlaying ? "Pause" : "Play";
  playback.dataset.playing = String(isPlaying);
  playback.setAttribute("aria-label", label);
  playback.disabled = isFinished;
}

function togglePlayback() {
  if (isPlaying) pauseSimulation();
  else playSimulation();
}

function playSimulation() {
  if (isPlaying || isFinished) return;
  isPlaying = true;
  lastFrameTimeMs = performance.now();
  systemReporter.start();
  updatePlaybackControls();
  loop();
}

function pauseSimulation() {
  isPlaying = false;
  noLoop();
  updatePlaybackControls();
  redraw();
}

// Clear the old run and start a new one in the paused state.
function resetSimulation() {
  isPlaying = false;
  isFinished = false;
  noLoop();
  comets = [];
  cometTrail = [];
  nextCometTrailAt = 0;
  meteoroids = [];
  laserShots = [];
  nextCometAt = 0;
  nextMeteoroidAt = null;
  mergerAnimations = [];
  planetFades = [];
  const view = getSpaceView();
  // Generate the complete material supply once. Nothing replenishes it mid-run.
  dustParticles = createDustCloud(view);
  elapsedSeconds = 0;
  updateElapsedTime();
  systemReporter.reset();
  const startingPhase = random(TWO_PI);
  const seedCount = Math.floor(random(minSeeds, maxSeeds + 1));
  const availableColours = [...planetColours];
  orbitingBodies = [];
  for (let index = 0; index < seedCount; index++) {
    // Give each starting orbit a similar share of the band area, so the more
    // spacious outer part gets more planets than the crowded inner part.
    const fraction = index / (seedCount - 1);
    const innerSquared = view.innerSeedOrbit ** 2;
    const outerSquared = view.outerSeedOrbit ** 2;
    const semiMajorAxis = Math.sqrt(innerSquared + fraction * (outerSquared - innerSquared));
    const phase = startingPhase + index * seedPhaseStep;
    const eccentricity = random(seedMinEccentricity, seedMaxEccentricity);
    const orientation = random(TWO_PI);
    const anomaly = phase - orientation;
    const semiLatusRectum = semiMajorAxis * (1 - eccentricity ** 2);
    const distance = semiLatusRectum / (1 + eccentricity * Math.cos(anomaly));
    // Choose a starting velocity for the oval orbit, then let gravity take over.
    // https://orbital-mechanics.space/classical-orbital-elements/perifocal-frame.html
    const speedScale = Math.sqrt(gravityConstant * starMass / semiLatusRectum);
    const radialSpeed = speedScale * eccentricity * Math.sin(anomaly);
    const tangentialSpeed = speedScale * (1 + eccentricity * Math.cos(anomaly));
    orbitingBodies.push({
      position: { x: Math.cos(phase) * distance, y: Math.sin(phase) * distance },
      velocity: {
        x: Math.cos(phase) * radialSpeed - Math.sin(phase) * tangentialSpeed,
        y: Math.sin(phase) * radialSpeed + Math.cos(phase) * tangentialSpeed,
      },
      material: seedStartingMaterial,
      dustMaterial: seedStartingMaterial,
      visibleMaterial: seedStartingMaterial,
      opacity: random(0.45, 0.65),
      planetColour: availableColours.splice(Math.floor(random(availableColours.length)), 1)[0],
      colourProgress: 0,
      collected: 0,
      active: true,
    });
  }
  dustRevealTimeSeconds = 0;
  pendingPhysicsYears = 0;
  updatePlaybackControls();
  redraw();
}

function getVisitorScreenBounds() {
  // The canvas ends at the top of the controls bar.
  return { left: 0, right: width, top: 0, bottom: height };
}

// Pick an off-screen starting point and the direction into the canvas.
function getVisitorEntryPoint(radius) {
  const { left, right, top, bottom } = getVisitorScreenBounds();
  // Start with the entire disk hidden and only a two-pixel gap before it enters.
  const offset = radius + visitorEdgeOffset;
  const cornerInset = Math.min(Math.max(24, radius * 2), (right - left) / 4, (bottom - top) / 4);
  const edge = Math.floor(random(4));
  if (edge === 0 || edge === 1) {
    const fromLeft = edge === 0;
    return {
      x: fromLeft ? left - offset : right + offset,
      y: random(top + cornerInset, bottom - cornerInset),
      inwardX: fromLeft ? 1 : -1,
      inwardY: 0,
    };
  }

  const fromTop = edge === 2;
  return {
    x: random(left + cornerInset, right - cornerInset),
    y: fromTop ? top - offset : bottom + offset,
    inwardX: 0,
    inwardY: fromTop ? 1 : -1,
  };
}

// Set the visitor's starting position and flyby speed.
function getVisitorApproach(view, radius, activeBodies, {
  closestApproachRange = [0, 1.15],
  excessSpeedRange = [0.3, 0.7],
}) {
  const entry = getVisitorEntryPoint(radius);
  const position = {
    x: (entry.x - view.x) / view.pixelsPerAu,
    y: (entry.y - view.y) / view.pixelsPerAu,
  };
  const approachRadius = Math.hypot(position.x, position.y);
  if (approachRadius <= view.radius / view.pixelsPerAu) return null;
  const radial = { x: position.x / approachRadius, y: position.y / approachRadius };
  const systemRadius = Math.max(view.outerSeedOrbit,
    ...activeBodies.filter(body => !body.isComet)
      .map(body => Math.hypot(body.position.x, body.position.y)));
  // Unbound Keplerian approach: choose an encounter distance, NOT a target planet.
  // v² = v_infinity² + 2μ/r; h² = q² v_infinity² + 2μq.
  // https://orbital-mechanics.space/the-orbit-equation/hyperbolic-trajectories.html
  const mu = gravityConstant * starMass;
  // A viewport edge can be inside the outer orbits. Keep the planned closest
  // approach inside the spawn radius so the visitor still starts moving inward.
  const closestApproach = random(...closestApproachRange) * Math.min(systemRadius, approachRadius * 0.8);
  const excessSpeed = random(...excessSpeedRange) * Math.sqrt(mu / systemRadius);
  const angularMomentum = Math.sqrt((closestApproach * excessSpeed) ** 2 + 2 * mu * closestApproach);
  let tangentialSpeed = (random() < 0.5 ? -1 : 1) * angularMomentum / approachRadius;
  const inwardSpeed = -Math.sqrt(Math.max(0,
    excessSpeed ** 2 + 2 * mu / approachRadius - tangentialSpeed ** 2));
  // Avoid a grazing launch that barely moves across the entry edge.
  const normalInwardSpeed = inwardSpeed * (radial.x * entry.inwardX + radial.y * entry.inwardY);
  const tangentNormal = -radial.y * entry.inwardX + radial.x * entry.inwardY;
  if (tangentialSpeed * tangentNormal < -normalInwardSpeed * 0.5) tangentialSpeed *= -1;
  return {
    position,
    velocity: {
      x: radial.x * inwardSpeed - radial.y * tangentialSpeed,
      y: radial.y * inwardSpeed + radial.x * tangentialSpeed,
    },
    active: true,
    hasEnteredScreen: false,
  };
}

// Create a red meteoroid at the edge of the play area.
function addMeteoroid(view) {
  const approach = getVisitorApproach(view, visitorCoreRadius, orbitingBodies.filter(seed => seed.active), {
    excessSpeedRange: meteoroidExcessSpeedRange,
  });
  if (!approach) return;
  meteoroids.push({ ...approach, strength: 1, motionRate: meteoroidMotionRate, trail: [] });
}

function getMeteoroidRadius(meteoroid) {
  return visitorCoreRadius * meteoroid.strength;
}

// Create a blue comet and add it to the orbiting bodies.
function addComet(view) {
  // Give comets a mass for mergers and keep their drawn size fixed.
  const earthMasses = random(5, 30);
  const material = earthMasses / earthMassesPerMaterialUnit;
  const activeBodies = orbitingBodies.filter(body => body.active);
  const approach = getVisitorApproach(view, visitorCoreRadius, activeBodies, {
    closestApproachRange: cometClosestApproachRange,
  });
  if (!approach) return;
  const comet = {
    ...approach,
    material,
    visibleMaterial: material,
    isComet: true,
    motionRate: cometMotionRate,
    collected: 0,
    entering: true,
  };
  comets.push(comet);
  orbitingBodies = [...activeBodies, comet];
}

// Track when a visitor enters or leaves the play area.
function updateVisitorVisibility(body, position, radius, view) {
  const x = view.x + position.x * view.pixelsPerAu;
  const y = view.y + position.y * view.pixelsPerAu;
  const visible = x + radius >= 0 && x - radius <= width
    && y + radius >= 0 && y - radius <= height;
  body.visibleOnScreen = visible;
  if (visible) body.hasEnteredScreen = true;
  const outside = x + radius < -visitorEdgeOffset || x - radius > width + visitorEdgeOffset
    || y + radius < -visitorEdgeOffset || y - radius > height + visitorEdgeOffset;
  // A new arrival reserves a slot while crossing the tiny off-screen gap.
  const movingAwayFromScreen = (x + radius < 0 && body.velocity.x < 0)
    || (x - radius > width && body.velocity.x > 0)
    || (y + radius < 0 && body.velocity.y < 0)
    || (y - radius > height && body.velocity.y > 0);
  if (outside && (body.hasEnteredScreen || movingAwayFromScreen)) body.active = false;
}

// Clean up old trails and schedule new arrivals.
function updateVisitors(view, { allowArrivals }) {
  for (const body of comets) {
    updateVisitorVisibility(body, getBodyDrawPosition(body), getBodyRadius(body, view.radius), view);
  }
  for (const meteoroid of meteoroids) {
    if (meteoroid.active) updateVisitorVisibility(meteoroid, meteoroid.position, getMeteoroidRadius(meteoroid), view);
    meteoroid.trail = meteoroid.trail.filter(point => elapsedSeconds - point.time < visitorTrailSeconds);
  }
  comets = comets.filter(body => body.active);
  if (cometTrail.length) {
    cometTrail = cometTrail.filter(point => elapsedSeconds - point.time < visitorTrailSeconds);
  }
  meteoroids = meteoroids.filter(meteoroid => meteoroid.active || meteoroid.trail.length > 0);
  if (!allowArrivals || !isPlaying || elapsedSeconds < dustClearingEndSeconds || dustParticles.length > 0) return;

  systemReporter.intro("comets");
  if (!systemReporter.hasSeenIntro("meteoroids")
    && meteoroids.filter(meteoroid => meteoroid.active && meteoroid.visibleOnScreen).length >= 2) {
    systemReporter.intro("meteoroids");
  }
  if (elapsedSeconds >= nextCometAt && comets.length < maxComets) {
    addComet(view);
    nextCometAt = elapsedSeconds + random(...visitorArrivalInterval);
  }
  if (nextMeteoroidAt === null && comets.some(body => body.hasEnteredScreen)) {
    nextMeteoroidAt = elapsedSeconds + meteoroidArrivalDelaySeconds;
  }
  if (nextMeteoroidAt !== null && elapsedSeconds >= nextMeteoroidAt
    && meteoroids.filter(meteoroid => meteoroid.active).length < maxMeteoroids) {
    addMeteoroid(view);
    nextMeteoroidAt = elapsedSeconds + random(...visitorArrivalInterval);
  }
}

function recordCometTrails() {
  if (!comets.length || elapsedSeconds + 1e-9 < nextCometTrailAt) return;
  // Keep blue trails separate from the comet bodies so they can fade after a merger.
  // Sample at half the physics rate since up to 40 comets can be active at once.
  nextCometTrailAt = elapsedSeconds + cometTrailSampleSeconds;
  for (const comet of comets) {
    if (comet.active) cometTrail.push({ ...getBodyDrawPosition(comet), time: elapsedSeconds });
  }
}

// Move meteoroids, resolve impacts, and save trail points.
function advanceMeteoroids(view, surfaceRadius, planets) {
  const motions = [];
  for (const meteoroid of meteoroids) {
    if (!meteoroid.active) continue;
    const start = meteoroid.position;
    const radius = getMeteoroidRadius(meteoroid);
    const meteoroidStep = physicsStepYears * meteoroid.motionRate;
    const impact = stepMeteoroid(meteoroid, starMass, meteoroidStep, surfaceRadius, radius / view.pixelsPerAu, planets);
    meteoroid.trail.push({ ...meteoroid.position, radius, time: elapsedSeconds });
    if (!impact) {
      motions.push({ meteoroid, start });
      continue;
    }
    meteoroid.active = false;
    if (!impact.planet) continue;
    const { seed } = impact.planet;
    for (let damage = 0; damage < meteoroid.strength; damage++) {
      if (!removePlanetProtection(seed)) {
        destroyBody(seed, view);
        // Stop at destruction, even if the meteoroid had damage left over.
        planets.splice(planets.indexOf(impact.planet), 1);
        break;
      }
    }
    if (!seed.isComet) systemReporter.report(seed.active ? "meteoroidDamage" : "meteoroidDestroyedPlanet");
  }
  mergeTouchingMeteoroids(motions, view.pixelsPerAu);
  return motions;
}

// Combine meteoroids that touch during this step.
function mergeTouchingMeteoroids(motions, pixelsPerAu) {
  const contacts = [];
  for (let i = 0; i < motions.length; i++) {
    const { meteoroid: a, start: startA } = motions[i];
    for (let j = i + 1; j < motions.length; j++) {
      const { meteoroid: b, start: startB } = motions[j];
      const fraction = getCircleContactFraction(startA.x - startB.x, startA.y - startB.y,
        a.position.x - b.position.x, a.position.y - b.position.y,
        (getMeteoroidRadius(a) + getMeteoroidRadius(b)) / pixelsPerAu);
      if (fraction <= 1) contacts.push({ a, b, fraction });
    }
  }
  // Resolve the earliest contacts first. Recheck altered paths on the next step.
  contacts.sort((a, b) => a.fraction - b.fraction);
  const changedPaths = new Set();
  for (const { a, b } of contacts) {
    if (!a.active || !b.active || changedPaths.has(a) || changedPaths.has(b)) continue;
    const [survivor, absorbed] = a.strength >= b.strength ? [a, b] : [b, a];
    if (survivor.strength < mergedMeteoroidStrength) {
      // Only two regular meteoroids combine paths. An existing big meteoroid stays unchanged.
      const firstSpeed = Math.hypot(survivor.velocity.x, survivor.velocity.y);
      const secondSpeed = Math.hypot(absorbed.velocity.x, absorbed.velocity.y);
      const speed = (firstSpeed + secondSpeed) / 2 * mergedMeteoroidSpeedMultiplier;
      const combinedX = survivor.velocity.x + absorbed.velocity.x;
      const combinedY = survivor.velocity.y + absorbed.velocity.y;
      const combinedSpeed = Math.hypot(combinedX, combinedY);
      // Near head-on, keep the faster meteoroid's direction so they don't stall.
      const fallback = firstSpeed >= secondSpeed ? survivor.velocity : absorbed.velocity;
      const angle = combinedSpeed > (firstSpeed + secondSpeed) * 0.05
        ? Math.atan2(combinedY, combinedX)
        : Math.atan2(fallback.y, fallback.x);
      survivor.velocity.x = Math.cos(angle) * speed;
      survivor.velocity.y = Math.sin(angle) * speed;
      for (const axis of ["x", "y"]) {
        survivor.position[axis] = lerp(survivor.position[axis], absorbed.position[axis], 0.5);
      }
      survivor.strength = mergedMeteoroidStrength;
      survivor.hasEnteredScreen ||= absorbed.hasEnteredScreen;
      changedPaths.add(survivor);
      systemReporter.report("meteoroidMerger");
    }
    absorbed.active = false; // Its existing trail fades normally.
  }
}

// Find the nearest eligible target in range.
function findLaserThreat(shooter, origin, range) {
  let nearest = null;
  let closest = range * range;
  function consider(body, position, targetPlanet = null) {
    const dx = position.x - origin.x;
    const dy = position.y - origin.y;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared > 0 && distanceSquared < closest) {
      closest = distanceSquared;
      nearest = { dx, dy, velocity: body.velocity, motionRate: body.motionRate ?? 1, targetPlanet };
    }
  }
  for (const meteoroid of meteoroids) {
    if (meteoroid.active) consider(meteoroid, meteoroid.position);
  }
  for (const planet of orbitingBodies) {
    if (planet.active && !planet.isComet && planet !== shooter) {
      consider(planet, getBodyDrawPosition(planet), planet);
    }
  }
  return nearest;
}

// Let ready planets fire when a threat is nearby.
function firePlanetLasers(view) {
  const playAreaSize = Math.min(width, height);
  const range = Math.min(laserRangePixels, playAreaSize * 0.3) / view.pixelsPerAu;
  const isMobile = width <= compactPlaybackWidth || touchPointerQuery.matches;
  // Keep the same lifetime and fade; on phones, travel a shorter distance in that time.
  let speedPixels = laserSpeedPixelsPerSecond;
  if (isMobile) {
    const travelLimitPixels = playAreaSize * laserMobileTravelFraction;
    speedPixels = Math.min(speedPixels, travelLimitPixels / laserShotLifetimeSeconds);
  }
  const speed = speedPixels / view.pixelsPerAu;
  for (const planet of orbitingBodies) {
    if (!planet.active || !planet.laserDefense || elapsedSeconds < planet.nextLaserShotAt) continue;
    const origin = getBodyDrawPosition(planet);
    const threat = findLaserThreat(planet, origin, range);
    if (!threat) continue;
    // Lead moving targets a little. Once fired, the shot flies straight.
    const lead = Math.min(0.8, Math.hypot(threat.dx, threat.dy) / speed)
      * simulatedYearsPerSecond * threat.motionRate;
    const aimX = threat.dx + threat.velocity.x * lead;
    const aimY = threat.dy + threat.velocity.y * lead;
    const angle = aimX === 0 && aimY === 0
      ? Math.atan2(threat.dy, threat.dx)
      : Math.atan2(aimY, aimX);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const offset = (getBodyRadius(planet, view.radius) + laserShotRadius) / view.pixelsPerAu;
    laserShots.push({
      shooter: planet,
      position: { x: origin.x + dx * offset, y: origin.y + dy * offset },
      dx, dy, speed,
      colour: getBodyAppearance(planet).colour.join(","),
      expiresAt: elapsedSeconds + laserShotLifetimeSeconds,
    });
    // A fight needs actual shots aimed both ways, not just two nearby armed planets.
    const target = threat.targetPlanet;
    if (target?.lastLaserTarget === planet
      && elapsedSeconds - target.lastLaserShotAt <= laserShotLifetimeSeconds) {
      systemReporter.report("planetLaserExchange");
    }
    planet.lastLaserTarget = target;
    planet.lastLaserShotAt = elapsedSeconds;
    planet.nextLaserShotAt = elapsedSeconds + laserShotIntervalSeconds;
  }
}

function meteoroidThreatensPlanet(meteoroid, planet, view, surfaceRadius) {
  if (!planet.active) return false;
  // Only report a save if a short projection puts the meteoroid on course for its shooter.
  const origin = getBodyDrawPosition(planet);
  const lookahead = 2 * simulatedYearsPerSecond;
  const endX = meteoroid.position.x + meteoroid.velocity.x * meteoroid.motionRate * lookahead;
  const endY = meteoroid.position.y + meteoroid.velocity.y * meteoroid.motionRate * lookahead;
  const coreRadius = getMeteoroidRadius(meteoroid) / view.pixelsPerAu;
  const contact = getCircleContactFraction(
    meteoroid.position.x - origin.x, meteoroid.position.y - origin.y,
    endX - origin.x - planet.velocity.x * lookahead,
    endY - origin.y - planet.velocity.y * lookahead,
    coreRadius + getBodyRadius(planet, view.radius) / view.pixelsPerAu,
  );
  const starContact = getCircleContactFraction(meteoroid.position.x, meteoroid.position.y, endX, endY,
    surfaceRadius + coreRadius);
  return contact <= 1 && contact < starContact;
}

// Move shots and check what they hit before they fade.
function advanceLaserShots(view, surfaceRadius, planets, meteoroidMotions) {
  const dt = physicsStepYears / simulatedYearsPerSecond;
  const shotRadius = laserShotRadius / view.pixelsPerAu;
  const meteoroidTargets = meteoroidMotions.filter(({ meteoroid }) => meteoroid.active).map(({ meteoroid, start }) => ({
    meteoroid, start, end: meteoroid.position, radius: getMeteoroidRadius(meteoroid) / view.pixelsPerAu,
  }));
  laserShots = laserShots.filter(shot => {
    if (elapsedSeconds >= shot.expiresAt) return false;
    const start = shot.position;
    const end = { x: start.x + shot.dx * shot.speed * dt, y: start.y + shot.dy * shot.speed * dt };
    let fraction = getCircleContactFraction(start.x, start.y, end.x, end.y, surfaceRadius + shotRadius);
    let hit = null;
    function consider(target) {
      const contact = getCircleContactFraction(start.x - target.start.x, start.y - target.start.y,
        end.x - target.end.x, end.y - target.end.y, target.radius + shotRadius);
      if (contact < fraction) {
        fraction = contact;
        hit = target;
      }
    }
    for (const target of meteoroidTargets) {
      if (target.meteoroid.active) consider(target);
    }
    for (const target of planets) {
      if (target.seed.active && target.seed !== shot.shooter) consider(target);
    }
    if (fraction <= 1) {
      if (hit?.meteoroid) {
        hit.meteoroid.active = false;
        if (systemReporter.canReport("interceptedMeteoroid")
          && meteoroidThreatensPlanet(hit.meteoroid, shot.shooter, view, surfaceRadius)) {
          systemReporter.report("interceptedMeteoroid");
        }
      } else if (hit?.seed && (hit.seed.isComet || !removePlanetProtection(hit.seed))) {
        destroyBody(hit.seed, view);
        if (!hit.seed.isComet) systemReporter.report("planetShotDown");
      }
      return false;
    }
    shot.position = end;
    return true;
  });
}

// Run the physics in fixed steps between drawn frames.
function updateSimulation(frameSeconds) {
  // Fixed physics steps keep the orbits independent of drawing speed.
  pendingPhysicsYears += frameSeconds * simulatedYearsPerSecond;
  const view = getSpaceView();
  const surfaceRadius = view.radius / view.pixelsPerAu;
  const heatRadius = getDustHeatRadius(view);
  const dustExitRadius = Math.hypot(Math.max(view.x, width - view.x),
    Math.max(view.y, height - view.y)) / view.pixelsPerAu;
  while (pendingPhysicsYears + 1e-12 >= physicsStepYears) {
    elapsedSeconds += physicsStepYears / simulatedYearsPerSecond;
    const clearing = Math.max(0, Math.min(1,
      (elapsedSeconds - dustClearingStartSeconds)
        / (dustClearingEndSeconds - dustClearingStartSeconds)));
    const gasAmount = 1 - smoothProgress(clearing);
    const hasActiveMeteoroids = meteoroids.some(meteoroid => meteoroid.active);
    const planetStarts = hasActiveMeteoroids || laserShots.length > 0
      ? orbitingBodies.filter(seed => seed.active).map(seed => ({ seed, start: { ...getBodyDrawPosition(seed) } }))
      : null;
    // Planets pull on each other and on comets. The Sun stays fixed.
    stepOrbitingBodies(orbitingBodies, starMass, physicsStepYears, surfaceRadius,
      () => mergeTouchingBodies(view), seed => destroyBody(seed, view));
    if (planetStarts) {
      const planets = planetStarts.filter(({ seed }) => seed.active).map(({ seed, start }) => ({
        seed, start, end: getBodyDrawPosition(seed), mass: getBodyMass(seed),
        radius: getBodyRadius(seed, view.radius) / view.pixelsPerAu,
      }));
      const meteoroidMotions = hasActiveMeteoroids ? advanceMeteoroids(view, surfaceRadius, planets) : [];
      if (laserShots.length > 0) advanceLaserShots(view, surfaceRadius, planets, meteoroidMotions);
    }
    const hasDust = dustParticles.some(particle => particle.remaining > 0);
    // Seed positions and visible radii stay fixed until this tick's dust is done.
    const dustSeedGrid = hasDust ? new Map() : null;
    if (dustSeedGrid) {
      for (const seed of orbitingBodies) {
        if (!seed.active || seed.isComet) continue;
        addSeedToDustGrid(dustSeedGrid, seed, getBodyRadius(seed, view.radius), view.pixelsPerAu,
          maxDustRadius, seed.visibleMaterial / seedStartingMaterial);
      }
    }
    for (const particle of dustParticles) {
      if (particle.remaining <= 0) continue;
      if (elapsedSeconds >= particle.departureStart) {
        moveDepartingDust(particle, dustExitRadius);
        if (particle.remaining > 0) collectDust(particle, view.pixelsPerAu, dustSeedGrid);
        continue;
      }
      if (!stepDustParticle(particle, starMass, physicsStepYears, surfaceRadius, dustSeedGrid, gasAmount)) {
        particle.remaining = 0;
        continue;
      }
      const distance = Math.hypot(particle.position.x, particle.position.y);
      const heat = Math.max(0, 1 - distance / heatRadius);
      particle.remaining = Math.max(0, particle.remaining - heat * physicsStepYears / simulatedYearsPerSecond / 0.6);
      if (particle.remaining > 0) collectDust(particle, view.pixelsPerAu, dustSeedGrid);
    }
    // Ease toward dust collected by this planet. When the disk clears, the body
    // stays at the size it reached during formation.
    const growthBlend = -Math.expm1(-physicsStepYears / simulatedYearsPerSecond / seedGrowthSeconds);
    // Colour is a visual milestone, not a scientific planet-formation threshold.
    const colourBlend = -Math.expm1(-physicsStepYears / simulatedYearsPerSecond / 2);
    for (const seed of orbitingBodies) {
      if (!seed.active || seed.isComet) continue;
      updatePlanetEvolution(seed);
      if (hasDust) seed.visibleMaterial += (seed.dustMaterial - seed.visibleMaterial) * growthBlend;
      const colourTarget = seed.collected >= seedColourThreshold ? 1 : 0;
      seed.colourProgress += (colourTarget - seed.colourProgress) * colourBlend;
    }
    firePlanetLasers(view);
    recordCometTrails();
    pendingPhysicsYears = Math.max(0, pendingPhysicsYears - physicsStepYears);
  }
  dustParticles = dustParticles.filter(particle => particle.remaining > 0);
  updateElapsedTime();
}

// Display active simulation time as minutes and seconds.
function updateElapsedTime() {
  // Use the same active-playback clock as clearing; paused time is excluded.
  const seconds = Math.floor(elapsedSeconds);
  const elapsed = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const timer = document.getElementById("elapsedTime");
  if (timer.textContent !== elapsed) timer.textContent = elapsed;
}

// Ease an animation in and out using a value from 0 to 1.
function smoothProgress(amount) {
  const progress = Math.max(0, Math.min(1, amount));
  return progress * progress * (3 - 2 * progress);
}

// Drift leftover dust outward until it leaves the scene.
function moveDepartingDust(particle, exitRadius) {
  // Clear on loose outward arcs, with no slowdown or waypoints at the screen edges.
  const exitDistance = exitRadius * particle.departureReach;
  if (!particle.departure) {
    const { x, y } = particle.position;
    const radius = Math.max(0.000001, Math.hypot(x, y));
    particle.departure = {
      radius,
      angle: Math.atan2(y, x),
      angularSpeed: (x * particle.velocity.y - y * particle.velocity.x) / radius ** 2 * simulatedYearsPerSecond,
      startedAt: elapsedSeconds,
      exitDistance: Math.max(radius + 1, exitDistance),
    };
  }
  const path = particle.departure;
  path.exitDistance = Math.max(path.exitDistance, exitDistance);
  const elapsed = elapsedSeconds - path.startedAt;
  const progress = Math.min(1, elapsed / (particle.departureEnd - path.startedAt));
  const drift = progress * progress * (0.55 + 0.45 * progress);
  const radius = path.radius + (path.exitDistance - path.radius) * drift;
  const angle = path.angle + path.angularSpeed * elapsed * (1 - 0.5 * progress);
  particle.position.x = Math.cos(angle) * radius;
  particle.position.y = Math.sin(angle) * radius;
  if (progress >= 1) particle.remaining = 0;
}

function getDustHeatRadius(view) {
  // A deliberately simplified heat zone, not a calculated sublimation temperature.
  return Math.max(view.radius / view.pixelsPerAu * 2, 0.12 * starMass ** 1.75);
}

function getPlanetSizeProtectionProgress(seed) {
  const transition = seed.sizeProtection;
  if (!transition) return 0;
  const blend = smoothProgress((elapsedSeconds - transition.startedAt) / planetSizeTransitionSeconds);
  const target = transition.active ? 1 : 0;
  return transition.from + (target - transition.from) * blend;
}

function setPlanetSizeProtection(seed, active) {
  seed.sizeProtection = { active, from: getPlanetSizeProtectionProgress(seed), startedAt: elapsedSeconds };
  seed.lifeReadyAt = active ? elapsedSeconds + planetLifeWaitSeconds : null;
}

// Give the planet its next layer of protection after a merge.
function addPlanetProtection(seed) {
  if (seed.isComet) return;
  seed.moons ??= [];
  if (seed.moons.length < maxMoons) {
    seed.moons.push({ angle: random(TWO_PI), startedAt: elapsedSeconds });
    return "moon";
  }
  if (!seed.hasRings) {
    seed.hasRings = true;
    return "rings";
  }
  if (!seed.sizeProtection?.active) {
    setPlanetSizeProtection(seed, true);
    return "sizeBoost";
  }
}

// Unlock the glow and lasers after the planet survives long enough.
function updatePlanetEvolution(seed) {
  if (seed.lifeReadyAt != null && elapsedSeconds >= seed.lifeReadyAt) {
    seed.lifeReadyAt = null;
    seed.lifeStartedAt = elapsedSeconds;
    seed.laserReadyAt = elapsedSeconds + planetLaserWaitSeconds;
    systemReporter.report("life");
  }
  if (seed.laserReadyAt != null && elapsedSeconds >= seed.laserReadyAt) {
    seed.laserReadyAt = null;
    seed.laserDefense = true;
    seed.nextLaserShotAt = elapsedSeconds;
    systemReporter.report("lasers");
  }
}

// Take away the outermost layer first.
function removePlanetProtection(seed) {
  if (seed.laserDefense) {
    seed.laserDefense = false;
    seed.laserReadyAt = elapsedSeconds + planetLaserWaitSeconds;
    systemReporter.report("laserTechDamaged");
  } else if (seed.lifeStartedAt != null) {
    seed.lifeStartedAt = null;
    seed.laserReadyAt = null;
    seed.lifeReadyAt = elapsedSeconds + planetLifeWaitSeconds;
  } else if (seed.sizeProtection?.active) {
    setPlanetSizeProtection(seed, false);
  } else if (seed.hasRings) {
    seed.hasRings = false;
  } else if (seed.moons?.length) {
    seed.moons.pop();
  } else {
    return false;
  }
  return true;
}

function getPlanetProtectionCount(seed) {
  return (seed.moons?.length ?? 0) + Number(Boolean(seed.hasRings))
    + Number(Boolean(seed.sizeProtection?.active)) + Number(seed.lifeStartedAt != null)
    + Number(Boolean(seed.laserDefense));
}

// Return the drawn radius used for display and contact checks.
function getBodyRadius(seed, starRadius) {
  if (seed.isComet) return visitorCoreRadius;
  // Cube-root scaling is a simple common-density assumption, not a composition model.
  // Give collected dust a small visual boost without changing its physical mass.
  const acquired = Math.max(0, seed.visibleMaterial - seedStartingMaterial) * dustGrowthScale;
  const visibleEarthMasses = (seedStartingMaterial + acquired) * earthMassesPerMaterialUnit;
  const massRadius = planetEarthMassRadius * Math.cbrt(visibleEarthMasses) * bodyVisualScale;
  // Start the same size as a dust dot, then smoothly reveal the mass-based scale
  // as it collects its first few bundles of dust.
  const emergence = smoothProgress(acquired / seedGrowthMaterial);
  const grownRadius = startingSeedRadius + (massRadius - startingSeedRadius) * emergence;
  const radius = Math.min(grownRadius, starRadius * maxSeedToStarRatio);
  if (!seed.sizeProtection) return radius;
  return radius * (1 + planetSizeProtectionBonus * getPlanetSizeProtectionProgress(seed));
}

// Ease the visible position after a merger without moving its orbit.
function getBodyDrawPosition(seed) {
  const offset = seed.mergeDisplayOffset;
  if (!offset) return seed.position;
  const remaining = 1 - smoothProgress((elapsedSeconds - offset.startedAt) / mergerAnimationSeconds);
  return {
    x: seed.position.x + offset.x * remaining,
    y: seed.position.y + offset.y * remaining,
  };
}

function getBodyAppearance(seed) {
  if (seed.isComet) return { opacity: cometOpacity, colour: cometColour };
  const acquired = seed.visibleMaterial - seedStartingMaterial;
  return {
    opacity: seed.opacity + (1 - seed.opacity) * acquired / (acquired + 4),
    colour: [218, 204, 181].map((channel, index) =>
      Math.round(channel + (seed.planetColour[index] - channel) * seed.colourProgress)),
  };
}

// Remove the body from play and keep a copy to fade out.
function destroyBody(seed, view) {
  planetFades.push({
    position: { ...getBodyDrawPosition(seed) },
    radius: getBodyRadius(seed, view.radius),
    appearance: getBodyAppearance(seed),
    hasRings: seed.hasRings,
    moons: seed.moons,
    lifeStartedAt: seed.lifeStartedAt,
    startedAt: elapsedSeconds,
  });
  seed.active = false;
}

function drawMergerAnimations(context, view, dustOpacity) {
  // Merger remnants are visual only; they no longer affect gravity or dust collection.
  mergerAnimations = mergerAnimations.filter(animation => animation.target.active
    && elapsedSeconds - animation.startedAt < mergerAnimationSeconds);
  for (const animation of mergerAnimations) {
    const progress = (elapsedSeconds - animation.startedAt) / mergerAnimationSeconds;
    const blend = smoothProgress(progress);
    const target = getBodyDrawPosition(animation.target);
    const x = animation.position.x + (target.x - animation.position.x) * blend;
    const y = animation.position.y + (target.y - animation.position.y) * blend;
    const radius = Math.min(animation.radius, view.radius * maxProtectedPlanetRatio) * (1 - blend);
    const opacity = animation.opacity * dustOpacity * (1 - smoothProgress((progress - 0.65) / 0.35));
    context.fillStyle = `rgba(${animation.colour.join(",")}, ${opacity})`;
    context.beginPath();
    context.arc(view.x + x * view.pixelsPerAu, view.y + y * view.pixelsPerAu,
      radius, 0, Math.PI * 2);
    context.fill();
  }
}

// Choose which body survives a collision.
function firstBodySurvives(first, second, firstRadius, secondRadius) {
  if (first.isComet && second.isComet) return first.material >= second.material;
  if (first.isComet || second.isComet) return !first.isComet;

  const firstProtection = getPlanetProtectionCount(first);
  const secondProtection = getPlanetProtectionCount(second);
  if (firstProtection !== secondProtection) return firstProtection > secondProtection;
  return firstProtection === 0 ? firstRadius >= secondRadius : random() < 0.5;
}

// Find touching planets and comets and resolve each merger.
function mergeTouchingBodies(view) {
  // Contact uses the drawn edges, not the larger dust-attraction reach.
  // Restart after a merge: the new centre of mass might touch a third body.
  let merged;
  do {
    merged = false;
    for (let i = 0; i < orbitingBodies.length && !merged; i++) {
      if (!orbitingBodies[i].active) continue;
      for (let j = i + 1; j < orbitingBodies.length; j++) {
        if (!orbitingBodies[j].active) continue;
        const first = orbitingBodies[i];
        const second = orbitingBodies[j];
        const firstRadius = getBodyRadius(first, view.radius);
        const secondRadius = getBodyRadius(second, view.radius);
        const contactDistance = (firstRadius + secondRadius) / view.pixelsPerAu;
        if (Math.hypot(first.position.x - second.position.x,
          first.position.y - second.position.y) > contactDistance) continue;
        const bothComets = first.isComet && second.isComet;
        const bothResidents = !first.isComet && !second.isComet;
        const firstSurvives = firstBodySurvives(first, second, firstRadius, secondRadius);
        const survivor = firstSurvives ? first : second;
        const absorbed = survivor === first ? second : first;
        const absorbedPosition = { ...getBodyDrawPosition(absorbed) };
        const absorbedAppearance = getBodyAppearance(absorbed);
        if (absorbed.isComet && !survivor.isComet) {
          // Feeding a resident transfers material while keeping its orbit at contact.
          absorbBody(survivor, absorbed);
        } else {
          const survivorPosition = { ...getBodyDrawPosition(survivor) };
          mergeBodies(survivor, absorbed, view.radius / view.pixelsPerAu);
          // Ease the survivor's display position after physical recentering.
          survivor.mergeDisplayOffset = {
            x: survivorPosition.x - survivor.position.x,
            y: survivorPosition.y - survivor.position.y,
            startedAt: elapsedSeconds,
          };
        }
        const protection = addPlanetProtection(survivor);
        if (bothResidents && protection === "moon" && dustParticles.some(particle => particle.remaining > 0)) {
          systemReporter.report("dustMoonMerger");
        } else {
          if (bothResidents) systemReporter.report("planetMerger");
          if (protection) systemReporter.report(protection);
        }
        // Retarget ongoing absorptions if their host is itself eaten in a chain.
        for (const animation of mergerAnimations) {
          if (animation.target === absorbed) animation.target = survivor;
        }
        mergerAnimations.push({
          target: survivor,
          position: absorbedPosition,
          radius: getBodyRadius(absorbed, view.radius),
          ...absorbedAppearance,
          startedAt: elapsedSeconds,
        });
        if (bothComets) {
          survivor.entering = first.entering && second.entering;
          survivor.hasEnteredScreen = first.hasEnteredScreen || second.hasEnteredScreen;
        }
        if (Math.hypot(survivor.position.x, survivor.position.y)
          <= view.radius / view.pixelsPerAu) destroyBody(survivor, view);
        merged = true;
        break;
      }
    }
  } while (merged);
}

// Transfer dust only when it touches a seed.
function collectDust(particle, pixelsPerAu, dustSeedGrid) {
  // Contact uses exactly the radii drawn on screen, converted to world units.
  // Each dot is one material bundle; heat loss reduces what it can contribute.
  // If contacts overlap, choose the closest seed instead of favouring array order.
  let collector = null;
  let closest = Infinity;
  for (const { seed, radius } of getNearbySeeds(dustSeedGrid, particle.position)) {
    const collectionRadius = (radius + particle.size) / pixelsPerAu;
    const dx = particle.position.x - seed.position.x;
    const dy = particle.position.y - seed.position.y;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared <= collectionRadius ** 2 && distanceSquared < closest) {
      collector = seed;
      closest = distanceSquared;
    }
  }
  if (!collector) return;
  // Heat loss reduces the material contributed. Collection doesn't change the seed's velocity.
  collector.material += particle.remaining;
  collector.dustMaterial += particle.remaining;
  collector.collected++;
  particle.remaining = 0;
}

// Fit and centre the simulation in the canvas above the controls.
function getSpaceView() {
  // Centre the system in the canvas above the console.
  const availableSpace = Math.min(width, height);
  const basePixelsPerAU = Math.max(12, Math.min(112, availableSpace * 0.144));
  const baseRadius = Math.min(100, availableSpace * 0.16) * starDisplayFactor / 2.5 * bodyVisualScale;
  const heatRadius = Math.max(baseRadius / basePixelsPerAU * 2, 0.12 * starMass ** 1.75);
  const seedOrbitBase = Math.max(1.3, heatRadius * 1.25 + 0.15);
  // Use a fixed framing reference to leave room for the outer orbits.
  const cameraReferenceMass = 5;
  const maxBaseRadius = Math.min(100, availableSpace * 0.16) / 2.5 * cameraReferenceBodyScale;
  const maxHeatRadius = Math.max(maxBaseRadius / basePixelsPerAU * 2, 0.12 * cameraReferenceMass ** 1.75);
  const maxSeedOrbitBase = Math.max(1.3, maxHeatRadius * 1.25 + 0.15);
  const cameraReferenceOrbit = maxSeedOrbitBase * 2
    * (1 + seedMaxEccentricity) * 1.04;
  const pixelsPerAu = Math.max(1, Math.min(basePixelsPerAU, availableSpace * 0.4 / cameraReferenceOrbit));
  const radius = baseRadius * pixelsPerAu / basePixelsPerAU;
  // Use the free area up to the edge, reserving room for the oval's farthest
  // point and a fully grown planet. Keep a usable band in very small views.
  const visibleOrbitLimit = (availableSpace * 0.5 - radius * maxSeedToStarRatio - 4)
    / (pixelsPerAu * (1 + seedMaxEccentricity));
  const outerSeedOrbit = Math.min(seedOrbitBase * seedOuterOrbitFactor,
    Math.max(seedOrbitBase * 2, visibleOrbitLimit));
  return {
    x: width / 2,
    y: height / 2,
    pixelsPerAu,
    radius,
    innerSeedOrbit: seedOrbitBase * seedInnerOrbitFactor,
    outerSeedOrbit,
  };
}

// Give one dust particle its starting size, direction, and speed.
function createDustParticle(position) {
  const distance = Math.hypot(position.x, position.y);
  const angle = Math.atan2(position.y, position.x);
  const circularSpeed = Math.sqrt(gravityConstant * starMass / distance);
  // A rotating disk should mostly share a direction, even before it settles.
  // These population fractions are design choices, not measured disk statistics.
  const passingChance = 0.025 + 0.015 * (1 - Math.exp(-distance / 5));
  const population = random();
  const passing = population < passingChance;
  const counterclockwise = !passing && population < passingChance + 0.005 && distance > 1;
  const unsettled = !passing && !counterclockwise && random() < 0.5;
  let direction = angle + HALF_PI + random(-0.08, 0.08);
  let speed = circularSpeed * random(0.97, 1.03);
  let dragCoupling = random(1, 3);
  let size = random(0.7, maxDustRadius);
  if (passing) {
    // Fast, weakly coupled material can leave instead of being forced into orbit.
    // A small flyby population has varied directions, not an outward-only bias.
    direction = random(TWO_PI);
    speed = circularSpeed * random(1.5, 1.8);
    dragCoupling = random(0.05, 0.25);
    size = random(1.1, maxDustRadius);
  } else if (counterclockwise) {
    // Rare fine grains respond quickly enough to gas to have a chance to turn.
    // They can still lose angular momentum and fall inward; survival is not forced.
    direction = angle - HALF_PI + random(-0.2, 0.2);
    speed = circularSpeed * random(0.7, 0.95);
    dragCoupling = random(25, 50);
    size = random(0.7, 0.9);
  }
  let velocity = { x: Math.cos(direction) * speed, y: Math.sin(direction) * speed };
  if (unsettled) {
    // A positive clockwise component and modest radial motion keep initial energy
    // below escape energy, without sending most grains straight toward the star.
    // These begin on mildly eccentric bound paths; drag can gradually settle them.
    const tangentialSpeed = circularSpeed * random(0.94, 1.04);
    const radialSpeed = circularSpeed * random(-0.2, 0.2);
    velocity = {
      x: -Math.sin(angle) * tangentialSpeed + Math.cos(angle) * radialSpeed,
      y: Math.cos(angle) * tangentialSpeed + Math.sin(angle) * radialSpeed,
    };
    dragCoupling = random(3, 8);
  }
  // Stagger both ends of the outward drift so the disk never moves as one sheet.
  const departureStart = random(dustClearingStartSeconds, lastDustDepartureStartSeconds);
  const departureEnd = random(Math.max(60, departureStart + 18), dustClearingEndSeconds);
  return {
    position,
    velocity,
    size,
    dragCoupling,
    opacity: random(0.25, 0.75),
    remaining: 1,
    departureStart,
    departureEnd,
    departureReach: random(1.03, 1.16),
    departure: null,
  };
}

// Scatter dust across the canvas and a little beyond it.
function createDustCloud(view) {
  const padding = Math.max(width, height) * 0.5;
  const bounds = {
    left: (-padding - view.x) / view.pixelsPerAu,
    right: (width + padding - view.x) / view.pixelsPerAu,
    top: (-padding - view.y) / view.pixelsPerAu,
    bottom: (height + padding - view.y) / view.pixelsPerAu,
  };
  const dustDensity = view.pixelsPerAu ** 2 / 1300;
  // Scale the initial dust supply by sampling area, up to the particle cap.
  const referenceCount = Math.min(1000,
    (bounds.right - bounds.left) * (bounds.bottom - bounds.top) * dustDensity);
  const count = Math.min(maxDustCount,
    Math.round(referenceCount * dustCountMultiplier));
  const particles = [];
  for (let i = 0; i < count; i++) {
    const position = { x: random(bounds.left, bounds.right), y: random(bounds.top, bounds.bottom) };
    // No solid dust starts inside the exaggerated stellar surface.
    if (Math.hypot(position.x, position.y) <= view.radius / view.pixelsPerAu) continue;
    particles.push(createDustParticle(position));
  }
  return particles;
}

// Draw old comet positions as smaller, fainter dots.
function drawCometTrails(context, { x, y, pixelsPerAu }) {
  const colour = cometColour.join(",");
  for (const point of cometTrail) {
    const remaining = 1 - (elapsedSeconds - point.time) / visitorTrailSeconds;
    if (remaining <= 0) continue;
    context.fillStyle = `rgba(${colour}, ${cometOpacity * 0.38 * remaining ** visitorTrailFadePower})`;
    context.beginPath();
    context.arc(x + point.x * pixelsPerAu, y + point.y * pixelsPerAu,
      visitorCoreRadius * remaining, 0, Math.PI * 2);
    context.fill();
  }
}

function drawMeteoroids(context, x, y, pixelsPerAu) {
  for (const meteoroid of meteoroids) {
    for (const point of meteoroid.trail) {
      const remaining = 1 - (elapsedSeconds - point.time) / visitorTrailSeconds;
      context.fillStyle = `rgba(${meteoroidColour}, ${0.6 * remaining ** visitorTrailFadePower})`;
      context.beginPath();
      context.arc(x + point.x * pixelsPerAu, y + point.y * pixelsPerAu,
        point.radius * remaining, 0, Math.PI * 2);
      context.fill();
    }
    if (meteoroid.active) {
      context.fillStyle = `rgb(${meteoroidColour})`;
      context.beginPath();
      context.arc(x + meteoroid.position.x * pixelsPerAu, y + meteoroid.position.y * pixelsPerAu,
        getMeteoroidRadius(meteoroid), 0, Math.PI * 2);
      context.fill();
    }
  }
}

// Draw each laser and fade it near the end of its flight.
function drawLaserShots(context, view) {
  if (!laserShots.length) return;
  context.save();
  context.lineWidth = laserShotRadius * 2;
  context.lineCap = "round";
  for (const shot of laserShots) {
    const x = view.x + shot.position.x * view.pixelsPerAu;
    const y = view.y + shot.position.y * view.pixelsPerAu;
    const opacity = smoothProgress((shot.expiresAt - elapsedSeconds) / laserShotFadeSeconds);
    context.strokeStyle = `rgba(${shot.colour}, ${opacity})`;
    context.beginPath();
    context.moveTo(x - shot.dx * 7, y - shot.dy * 7);
    context.lineTo(x, y);
    context.stroke();
  }
  context.restore();
}

function drawMoons(context, moons, x, y, planetRadius, hasRings, opacity) {
  if (!moons?.length) return;
  context.fillStyle = `rgba(168, 173, 184, ${opacity})`;
  const radius = Math.min(2, Math.max(0.8, planetRadius * 0.25));
  // Leave room for the outer ring's stroke and the moon's full disk.
  const firstOrbit = hasRings
    ? Math.max(planetRadius + 5, planetRadius * (outerRingRadiusScale + 0.05) + radius + 2)
    : planetRadius + 5;
  for (const [index, moon] of moons.entries()) {
    const angle = moon.angle + (elapsedSeconds - moon.startedAt) * 1.8;
    const distance = firstOrbit + index * 5;
    context.beginPath();
    context.arc(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, radius, 0, Math.PI * 2);
    context.fill();
  }
}

function drawRingHalf(context, x, y, planetRadius, front, opacity) {
  // The planet disk covers the back half. Draw the front half over the disk.
  const startAngle = front ? 0 : Math.PI;
  const endAngle = startAngle + Math.PI;
  const tilt = -Math.PI / 8;
  context.save();
  context.globalAlpha = opacity;
  context.strokeStyle = "#d9c49e";
  context.lineWidth = Math.max(0.7, planetRadius * 0.18);
  context.beginPath();
  context.ellipse(x, y, planetRadius * 1.65, planetRadius * 0.55, tilt, startAngle, endAngle);
  context.stroke();
  context.strokeStyle = "#a99677";
  context.lineWidth = Math.max(0.55, planetRadius * 0.09);
  context.beginPath();
  context.ellipse(x, y, planetRadius * outerRingRadiusScale, planetRadius * 0.68, tilt, startAngle, endAngle);
  context.stroke();
  context.restore();
}

function drawPlanetLifeGlow(context, x, y, radius, colour, opacity, startedAt) {
  if (radius <= 0 || opacity <= 0) return;
  const phase = (elapsedSeconds - startedAt) / planetLifePulseSeconds * TWO_PI;
  const pulse = (1 - Math.cos(phase)) / 2;
  const haloRadius = radius * (2.5 + 0.8 * pulse);
  const glow = context.createRadialGradient(x, y, radius * 0.7, x, y, haloRadius);
  const rgb = colour.join(",");
  glow.addColorStop(0, `rgba(${rgb}, ${opacity * (0.24 + 0.46 * pulse)})`);
  glow.addColorStop(1, `rgba(${rgb}, 0)`);
  context.fillStyle = glow;
  context.fillRect(x - haloRadius, y - haloRadius, haloRadius * 2, haloRadius * 2);
}

// Draw the glow, rings, planet, and moons in order.
function drawPlanetBody(context, x, y, radius, appearance, planet, visibility) {
  const opacity = appearance.opacity * visibility;
  if (planet.lifeStartedAt != null) {
    drawPlanetLifeGlow(context, x, y, radius, appearance.colour, opacity, planet.lifeStartedAt);
  }
  if (planet.hasRings) drawRingHalf(context, x, y, radius, false, opacity);
  context.fillStyle = `rgba(${appearance.colour.join(",")}, ${opacity})`;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  if (planet.hasRings) drawRingHalf(context, x, y, radius, true, opacity);
  drawMoons(context, planet.moons, x, y, radius, planet.hasRings, visibility);
}

function drawPlanetFades(context, view, visibility) {
  planetFades = planetFades.filter(planet => elapsedSeconds - planet.startedAt < planetFadeSeconds);
  for (const planet of planetFades) {
    const progress = (elapsedSeconds - planet.startedAt) / planetFadeSeconds;
    const x = view.x + planet.position.x * view.pixelsPerAu;
    const y = view.y + planet.position.y * view.pixelsPerAu;
    const radius = Math.min(planet.radius, view.radius * maxProtectedPlanetRatio);
    drawPlanetBody(context, x, y, radius, planet.appearance, planet, visibility * (1 - smoothProgress(progress)));
  }
}

function drawStar(context, { x, y, radius }) {
  const rgb = starColour;
  const brightness = starGlow;

  // Draw a soft halo around the star.
  const glow = context.createRadialGradient(x, y, radius * 0.5, x, y, radius * 3);
  glow.addColorStop(0, `rgba(${rgb.join(",")}, ${brightness})`);
  glow.addColorStop(0.4, `rgba(${rgb.join(",")}, ${brightness * 0.3})`);
  glow.addColorStop(1, `rgba(${rgb.join(",")}, 0)`);
  context.fillStyle = glow;
  context.fillRect(x - radius * 3, y - radius * 3, radius * 6, radius * 6);

  const surface = context.createRadialGradient(x, y, 0, x, y, radius);
  const core = rgb.map(channel => round(lerp(channel, 255, 0.55)));
  surface.addColorStop(0, `rgb(${core.join(",")})`);
  surface.addColorStop(1, `rgb(${rgb.join(",")})`);
  context.fillStyle = surface;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}

// Draw dust and orbiting objects under the Sun.
function drawSpaceBodies(context, view, dustOpacity) {
  const { x, y, radius, pixelsPerAu } = view;
  for (const particle of dustParticles) {
    const particleX = x + particle.position.x * pixelsPerAu;
    const particleY = y + particle.position.y * pixelsPerAu;
    if (particleX < -2 || particleX > width + 2 || particleY < -2 || particleY > height + 2) continue;
    if (Math.hypot(particleX - x, particleY - y) <= radius + particle.size) continue;
    context.fillStyle = `rgba(218, 204, 181, ${particle.opacity * dustOpacity * particle.remaining})`;
    context.beginPath();
    context.arc(particleX, particleY, particle.size, 0, Math.PI * 2);
    context.fill();
  }
  // Draw the smaller remnants underneath the survivors, so they slide into the disk.
  drawCometTrails(context, view);
  drawMergerAnimations(context, view, dustOpacity);
  drawPlanetFades(context, view, dustOpacity);
  drawMeteoroids(context, x, y, pixelsPerAu);
  drawLaserShots(context, view);
  const entryBounds = comets.some(body => body.entering) ? getVisitorScreenBounds() : null;
  for (const seed of orbitingBodies) {
    if (!seed.active) continue;
    const position = getBodyDrawPosition(seed);
    const seedX = x + position.x * pixelsPerAu;
    const seedY = y + position.y * pixelsPerAu;
    const seedRadius = getBodyRadius(seed, radius);
    if (seed.entering) {
      const { left, right, top, bottom } = entryBounds;
      seed.entering = seedX - seedRadius < left || seedX + seedRadius > right
        || seedY - seedRadius < top || seedY + seedRadius > bottom;
      if (seed.entering) {
        // Reveal only the part that has crossed into the simulation area.
        context.save();
        context.beginPath();
        context.rect(left, top, right - left, bottom - top);
        context.clip();
      }
    }
    drawPlanetBody(context, seedX, seedY, seedRadius, getBodyAppearance(seed), seed, dustOpacity);
    if (seed.entering) context.restore();
  }
}

// Queue messages when enough colourful planets are visible.
function reportFormationMessages(view) {
  const first = !systemReporter.hasSeenIntro("firstPlanets");
  const colours = elapsedSeconds >= planetColourReportSeconds
    && dustParticles.length > 0
    && !systemReporter.hasSeenIntro("planetColours");
  const clearing = elapsedSeconds >= dustClearingReportSeconds
    && elapsedSeconds < dustClearingEndSeconds
    && !systemReporter.hasSeenIntro("dustClearing");
  if (!first && !colours && !clearing) return;
  const visible = orbitingBodies.filter(seed => {
    if (!seed.active || seed.isComet || seed.colourProgress < 0.25) return false;
    const position = getBodyDrawPosition(seed);
    const x = view.x + position.x * view.pixelsPerAu;
    const y = view.y + position.y * view.pixelsPerAu;
    return x >= 0 && x <= width && y >= 0 && y <= height;
  });
  if (first && visible.length >= 3) systemReporter.intro("firstPlanets");
  if (colours && visible.length >= 2) systemReporter.intro("planetColours");
  if (clearing && visible.length >= 2) systemReporter.intro("dustClearing");
}

// Freeze the run after the last planet fades.
function finishSimulation() {
  // Let the last planet fade out before freezing the scene and timer.
  if (planetFades.some(planet => elapsedSeconds - planet.startedAt < planetFadeSeconds)) return;
  isFinished = true;
  isPlaying = false;
  noLoop();
  updatePlaybackControls();
  systemReporter.finish();
}

// p5 calls this to update the run and draw the next frame.
function draw() {
  if (isPlaying) {
    const now = performance.now();
    // Limit catch-up after a stall instead of making the simulation jump ahead.
    const frameSeconds = Math.min((now - lastFrameTimeMs) / 1000, 0.25);
    updateSimulation(frameSeconds);
    dustRevealTimeSeconds = Math.min(dustRevealSeconds, dustRevealTimeSeconds + frameSeconds);
    lastFrameTimeMs = now;
  }
  const view = getSpaceView();
  const remaining = isPlaying ? orbitingBodies.filter(seed => seed.active && !seed.isComet).length : null;
  if (!isFinished) updateVisitors(view, { allowArrivals: remaining !== 0 });
  if (remaining === 0) {
    finishSimulation();
  } else if (isPlaying) {
    if (remaining === 1) systemReporter.intro("lastPlanet", { priority: true });
    reportFormationMessages(view);
    systemReporter.update(elapsedSeconds);
  }
  background("#0b0d16");
  if (view.radius <= 0) return;

  // Fade reveals material that's already moving.
  const dustOpacity = smoothProgress(dustRevealTimeSeconds / dustRevealSeconds);
  const context = drawingContext;
  if (dustOpacity > 0) drawSpaceBodies(context, view, dustOpacity);
  // Draw the star last, so bodies and their fade animations pass behind it.
  drawStar(context, view);
}
