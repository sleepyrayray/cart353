// Ray Hernaez

// Distances use AU, masses use Sun masses, and time uses years.
// G = 4π² makes a small body at 1 AU orbit a 1-Sun-mass star in about a year.
const gravityConstant = 4 * Math.PI ** 2;
const physicsStepYears = 1 / 480;
const simulatedYearsPerSecond = 1 / 8;

// NASA Sun/Earth mass ratio: https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html
const earthMassInSolarMasses = 1 / 332900;
// Model resolution: one material bundle is 0.01 Earth masses, not one literal grain.
// Four starting units = 0.04 Earth masses; 100 full bundles add one Earth mass.
const earthMassesPerMaterialUnit = 0.01;
// Numerical softening in AU, independent of the exaggerated drawing radii.
// https://rebound.hanno-rein.de/simulation/variables/#gravity
const planetGravitySoftening = 0.01;
const planetGravitySubsteps = 4;
// Stylized one-way pull so flybys are visible at the simulation's display scale.
const meteoroidFlybyGravityBoost = 300;

// Convert collected material to a mass in solar units.
function getBodyMass(seed) {
  // Use actual acquired material, never the eased visual size or colour milestone.
  return seed.material * earthMassesPerMaterialUnit * earthMassInSolarMasses;
}

// Calculate the Sun's pull and the pull from planets.
function getBodyAccelerations(bodies, starMass) {
  const accelerations = bodies.map(body => body.active
    ? getGravityAcceleration(body.position, starMass) : { x: 0, y: 0 });
  // Comets still have mass for mergers, but they don't pull on other bodies.
  const gravityMasses = bodies.map(body => body.isComet ? 0 : getBodyMass(body));
  // Newton: F = G m1 m2 / r²; vector acceleration is G m_other Δr / |Δr|³.
  // https://imagine.gsfc.nasa.gov/observatories/learning/swift/classroom/law_grav_guide.html
  // Planets pull on each other; comets only receive that pull.
  for (let i = 0; i < bodies.length; i++) {
    if (!bodies[i].active) continue;
    for (let j = i + 1; j < bodies.length; j++) {
      if (!bodies[j].active) continue;
      if (gravityMasses[i] === 0 && gravityMasses[j] === 0) continue;
      const dx = bodies[j].position.x - bodies[i].position.x;
      const dy = bodies[j].position.y - bodies[i].position.y;
      const distanceSquared = dx * dx + dy * dy + planetGravitySoftening ** 2;
      const factor = gravityConstant / distanceSquared ** 1.5;
      if (gravityMasses[j] !== 0) {
        accelerations[i].x += factor * gravityMasses[j] * dx;
        accelerations[i].y += factor * gravityMasses[j] * dy;
      }
      if (gravityMasses[i] !== 0) {
        accelerations[j].x -= factor * gravityMasses[i] * dx;
        accelerations[j].y -= factor * gravityMasses[i] * dy;
      }
    }
  }
  return accelerations;
}

// Check whether a body's path passes through the Sun.
function crossesStellarSurface(startX, startY, position, surfaceRadius) {
  if (Math.hypot(startX, startY) <= surfaceRadius) return true;
  const dx = position.x - startX;
  const dy = position.y - startY;
  const lengthSquared = dx * dx + dy * dy;
  const closest = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
    -(startX * dx + startY * dy) / lengthSquared));
  return Math.hypot(startX + closest * dx, startY + closest * dy) <= surfaceRadius;
}

// Find how the Sun and planets bend a meteoroid's path.
function getMeteoroidAcceleration(position, starMass, planets, positionKey) {
  const acceleration = getGravityAcceleration(position, starMass);
  for (const planet of planets) {
    if (planet.seed.isComet) continue;
    const center = planet[positionKey];
    const dx = center.x - position.x;
    const dy = center.y - position.y;
    const softening = Math.max(planetGravitySoftening, planet.radius);
    const distanceSquared = dx * dx + dy * dy + softening ** 2;
    const strength = gravityConstant * planet.mass * meteoroidFlybyGravityBoost / distanceSquared ** 1.5;
    acceleration.x += dx * strength;
    acceleration.y += dy * strength;
  }
  return acceleration;
}

// Find when a moving point first touches a circle during a step.
function getCircleContactFraction(startX, startY, endX, endY, radius) {
  const dx = endX - startX;
  const dy = endY - startY;
  const outside = startX * startX + startY * startY - radius * radius;
  if (outside <= 0) return 0;
  const speedSquared = dx * dx + dy * dy;
  const dot = startX * dx + startY * dy;
  const discriminant = dot * dot - speedSquared * outside;
  if (dot >= 0 || discriminant < 0) return Infinity;
  const fraction = outside / (-dot + Math.sqrt(discriminant));
  return fraction <= 1 ? fraction : Infinity;
}

// Move a meteoroid or stop it at its first impact.
function stepMeteoroid(meteoroid, starMass, timeStep, starRadius, coreRadius, planets) {
  const start = meteoroid.position;
  const before = getMeteoroidAcceleration(start, starMass, planets, "start");
  const end = {
    x: start.x + (meteoroid.velocity.x + before.x * timeStep / 2) * timeStep,
    y: start.y + (meteoroid.velocity.y + before.y * timeStep / 2) * timeStep,
  };
  // Check the entire step, including the planet's motion, for the first impact.
  let fraction = getCircleContactFraction(start.x, start.y, end.x, end.y, starRadius + coreRadius);
  let hitPlanet = null;
  for (const planet of planets) {
    const contact = getCircleContactFraction(start.x - planet.start.x, start.y - planet.start.y,
      end.x - planet.end.x, end.y - planet.end.y, planet.radius + coreRadius);
    if (contact < fraction) {
      fraction = contact;
      hitPlanet = planet;
    }
  }
  if (fraction <= 1) {
    meteoroid.position = {
      x: start.x + (end.x - start.x) * fraction,
      y: start.y + (end.y - start.y) * fraction,
    };
    return { planet: hitPlanet };
  }
  const after = getMeteoroidAcceleration(end, starMass, planets, "end");
  meteoroid.velocity.x += (before.x + after.x) * timeStep / 2;
  meteoroid.velocity.y += (before.y + after.y) * timeStep / 2;
  meteoroid.position = end;
  return null;
}

// Transfer the mass and dust count, then remove the absorbed body.
function absorbBody(survivor, absorbed) {
  survivor.material += absorbed.material;
  survivor.collected += absorbed.collected;
  // Mergers transfer physical mass. Dust collection sets the display radius.
  absorbed.active = false;
}

// Combine the two bodies' mass, position, and motion.
function mergeBodies(survivor, absorbed, surfaceRadius) {
  // Perfectly inelastic contact: conserve mass and linear momentum, not kinetic
  // energy. Real impacts can fragment; this model always sticks the bodies together.
  // https://rebound.hanno-rein.de/ipython_examples/User_Defined_Collision_Resolve/
  const firstMass = getBodyMass(survivor);
  const secondMass = getBodyMass(absorbed);
  const totalMass = firstMass + secondMass;
  const mergedPosition = {};
  for (const axis of ["x", "y"]) {
    mergedPosition[axis] = (firstMass * survivor.position[axis]
      + secondMass * absorbed.position[axis]) / totalMass;
    survivor.velocity[axis] = (firstMass * survivor.velocity[axis]
      + secondMass * absorbed.velocity[axis]) / totalMass;
  }
  // Our exaggerated contact radii can span a chord through the drawn star.
  // Recentring must not falsely count as a body travelling into that star.
  // In this visual-model edge case, keep the survivor's contact position.
  // Mass and momentum still combine normally; genuine surface crossings are
  // handled by stepSeeds, not by this instantaneous merger position adjustment.
  const bothOutsideStar = Math.hypot(survivor.position.x, survivor.position.y) > surfaceRadius
    && Math.hypot(absorbed.position.x, absorbed.position.y) > surfaceRadius;
  const recenteringInsideStar = surfaceRadius > 0 && bothOutsideStar
    && Math.hypot(mergedPosition.x, mergedPosition.y) <= surfaceRadius;
  if (!recenteringInsideStar) {
    survivor.position.x = mergedPosition.x;
    survivor.position.y = mergedPosition.y;
  }
  absorbBody(survivor, absorbed);
}

// Move all planets and comets together in small steps.
function stepOrbitingBodies(bodies, starMass, timeStep, surfaceRadius, resolveContacts, absorbPlanet) {
  // Synchronized Velocity Verlet: calculate all forces before moving any body.
  // Small substeps help close encounters and check visible contact more frequently.
  const substep = timeStep / planetGravitySubsteps;
  resolveContacts();
  for (let step = 0; step < planetGravitySubsteps; step++) {
    for (const body of bodies) {
      if (body.active && Math.hypot(body.position.x, body.position.y) <= surfaceRadius) {
        absorbPlanet(body);
      }
    }
    const before = getBodyAccelerations(bodies, starMass);
    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      if (!body.active) continue;
      const startX = body.position.x;
      const startY = body.position.y;
      // Comets take shorter motion steps so they move more slowly even near the star.
      const bodyStep = substep * (body.motionRate ?? 1);
      body.position.x += body.velocity.x * bodyStep + 0.5 * before[i].x * bodyStep ** 2;
      body.position.y += body.velocity.y * bodyStep + 0.5 * before[i].y * bodyStep ** 2;
      // Preserve existing absorption at the fixed star.
      if (crossesStellarSurface(startX, startY, body.position, surfaceRadius)) absorbPlanet(body);
    }
    const after = getBodyAccelerations(bodies, starMass);
    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      if (!body.active) continue;
      const bodyStep = substep * (body.motionRate ?? 1);
      body.velocity.x += 0.5 * (before[i].x + after[i].x) * bodyStep;
      body.velocity.y += 0.5 * (before[i].y + after[i].y) * bodyStep;
    }
    // Merge after both velocity kicks, so momentum uses the same instant for all bodies.
    resolveContacts();
  }
}

// Tuned for a visible transition, not measured gas density or real grain sizes.
const gasDragRate = 1.4;
const gasDensityScale = 5;
// Keep the gas slightly below circular orbital speed without excessive inward drift.
const gasOrbitSpeed = 0.995;

// Exaggerated seed attraction for this visual model, not a calibrated planet mass.
const seedInitialPull = 0.08;
const seedMaxPull = 0.4;
const seedMaxAcceleration = 4;
const seedPullSoftening = 0.06;
const dustGridCellSize = 1; // AU
const noNearbySeeds = [];

// Save a seed's settings in the grid cells it can affect.
function addSeedToDustGrid(grid, seed, radius, pixelsPerAu, maxDustRadius, materialRatio) {
  const growth = Math.max(0, materialRatio - 1);
  const amount = growth / (growth + 4);
  const pull = seedInitialPull + (seedMaxPull - seedInitialPull) * amount;
  const reach = 0.45 + 0.35 * amount;
  // At twice the reach, the pull falls to exp(-16), about one ten-millionth.
  const pullLimit = 2 * reach;
  const influence = Math.max(pullLimit, (radius + maxDustRadius) / pixelsPerAu);
  const { x, y } = seed.position;
  const entry = { seed, radius, pull, reach, pullLimitSquared: pullLimit ** 2 };
  // List the seed in every cell its pull or contact can reach. A dust point only
  // needs to look up its own cell, including when it is just across a boundary.
  const left = Math.floor((x - influence) / dustGridCellSize);
  const right = Math.floor((x + influence) / dustGridCellSize);
  const top = Math.floor((y - influence) / dustGridCellSize);
  const bottom = Math.floor((y + influence) / dustGridCellSize);
  if (![left, right, top, bottom].every(Number.isSafeInteger)) return;
  for (let column = left; column <= right; column++) {
    let rows = grid.get(column);
    if (!rows) {
      rows = new Map();
      grid.set(column, rows);
    }
    for (let row = top; row <= bottom; row++) {
      let cell = rows.get(row);
      if (!cell) {
        cell = [];
        rows.set(row, cell);
      }
      cell.push(entry);
    }
  }
}

// Use the dust particle's grid cell to find seeds worth checking.
function getNearbySeeds(grid, { x, y }) {
  const rows = grid.get(Math.floor(x / dustGridCellSize));
  if (!rows) return noNearbySeeds;
  return rows.get(Math.floor(y / dustGridCellSize)) ?? noNearbySeeds;
}

// Ease dust toward the motion of the surrounding gas.
function applyGasDrag(body, starMass, timeStep, gasAmount) {
  const distance = Math.max(0.000001, Math.hypot(body.position.x, body.position.y));
  const gasSpeed = gasOrbitSpeed * Math.sqrt(gravityConstant * starMass / distance);
  // Canvas y points down, so this tangent rotates clockwise on screen.
  const gasVelocityX = -body.position.y / distance * gasSpeed;
  const gasVelocityY = body.position.x / distance * gasSpeed;
  // An assumed gas disk extends smoothly outward, with weaker drag farther away.
  // Coupling stands for unresolved grain properties, not a force that steers by angle.
  // Fine, tightly coupled dust follows gas more readily than weakly coupled solids.
  const rate = gasDragRate * Math.exp(-distance / gasDensityScale) / body.size * body.dragCoupling * gasAmount;
  // Exact relaxation for a locally fixed flow prevents overshooting its velocity.
  const blend = -Math.expm1(-rate * timeStep);
  body.velocity.x += (gasVelocityX - body.velocity.x) * blend;
  body.velocity.y += (gasVelocityY - body.velocity.y) * blend;
}

// Apply the Sun's pull and add nearby seed pull for dust.
function getGravityAcceleration(position, starMass, dustSeedGrid) {
  const distance = Math.max(0.000001, Math.hypot(position.x, position.y));
  const strength = -gravityConstant * starMass / distance ** 3;
  const acceleration = { x: position.x * strength, y: position.y * strength };
  if (!dustSeedGrid) return acceleration;
  for (const { seed, pull, reach, pullLimitSquared } of getNearbySeeds(dustSeedGrid, position)) {
    const dx = seed.position.x - position.x;
    const dy = seed.position.y - position.y;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared === 0 || distanceSquared >= pullLimitSquared) continue;
    const separation = Math.hypot(dx, dy);
    const softened = separation ** 2 + seedPullSoftening ** 2;
    const force = Math.min(seedMaxAcceleration, pull * separation / softened ** 1.5)
      * Math.exp(-((separation / reach) ** 4));
    acceleration.x += dx / separation * force;
    acceleration.y += dy / separation * force;
  }
  return acceleration;
}

// Move one dust particle using gravity and gas drag.
function stepDustParticle(body, starMass, timeStep, surfaceRadius, dustSeedGrid, gasAmount) {
  // Split gas drag around the gravity step; gravity still uses Velocity Verlet.
  // Gas is an assumed background flow, not a full fluid or N-body simulation.
  const startX = body.position.x;
  const startY = body.position.y;
  if (Math.hypot(startX, startY) <= surfaceRadius) return false;
  applyGasDrag(body, starMass, timeStep / 2, gasAmount);
  const before = getGravityAcceleration(body.position, starMass, dustSeedGrid);
  body.position.x += body.velocity.x * timeStep + 0.5 * before.x * timeStep ** 2;
  body.position.y += body.velocity.y * timeStep + 0.5 * before.y * timeStep ** 2;

  // Absorb surface crossings before evaluating gravity near the central singularity.
  if (crossesStellarSurface(startX, startY, body.position, surfaceRadius)) return false;

  const after = getGravityAcceleration(body.position, starMass, dustSeedGrid);
  body.velocity.x += 0.5 * (before.x + after.x) * timeStep;
  body.velocity.y += 0.5 * (before.y + after.y) * timeStep;
  applyGasDrag(body, starMass, timeStep / 2, gasAmount);
  return true;
}
