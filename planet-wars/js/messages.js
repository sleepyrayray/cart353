// Ray Hernaez

// One-time lines for the start and major milestones.
const introMessages = {
  welcome: "Welcome! You're here to observe and watch planets grow from dust. Press Play to start!",
  start: "Dust is circling the Sun. Let’s see what happens.",
  firstPlanets: "Look, planets are popping up all around the Sun. See them picking up dust?",
  planetColours: "Look at all those colours. Hard to believe those planets started out as dust.",
  dustClearing: "The leftover dust is drifting away.",
  comets: "Here come the icy-blue comets. Let’s see what they bump into.",
  meteoroids: "The meteoroids are here! They can destroy a planet's protection until there's nothing left to save it.",
  lastPlanet: "Only one planet left. That’s one tough survivor!",
};

// Lines triggered by events in the simulation.
const liveReports = {
  dustMoonMerger: "Nice! Two planets collided, and the one that survived now has a moon.",
  planetMerger: "Those two planets just became one.",
  moon: "Look, a new moon is orbiting that planet.",
  rings: "That planet’s got rings now.",
  sizeBoost: "That planet just got a little bigger.",
  life: "See that glow? That planet has life.",
  lasers: "That planet’s tech is online. It can shoot now.",
  laserTechDamaged: "That planet’s tech took a hit. It needs repairs before it can fire again.",
  meteoroidMerger: "Those meteoroids just merged into one bigger, faster meteoroid.",
  meteoroidDamage: "That meteoroid knocked out some protection.",
  meteoroidDestroyedPlanet: "That meteoroid hit a planet and took it out.",
  interceptedMeteoroid: "That planet shot a meteoroid before getting hit. Way to go!",
  planetShotDown: "One planet just took out another with a shot.",
  planetLaserExchange: "Those two planets are firing at each other. Who do you think will win?",
};

// Tips to show when there is nothing new to report.
const systemTips = [
  "Planets get bigger by picking up dust. Once the dust is gone, that’s their base size.",
  "Those icy-blue trails belong to comets. If one hits a planet, the planet absorbs it.",
  "Moons come first. Once a planet has three, its next merger can give it rings.",
  "When two planets bump into each other, the one with more protection wins. If neither has any, the bigger one wins.",
  "After a planet gets its size boost, it has to survive 30 seconds before it starts to glow.",
  "Keep that glow going for another 30 seconds and the planet can start firing.",
  "Big meteoroids can take out two layers of protection in one hit.",
  "Planets don’t aim at comets, but a stray shot can still hit one.",
];

const messageCharacterDelayMs = 30;
const messageMinReadSeconds = 8;
const reportRepeatSeconds = 30;
const reportMaxAgeSeconds = 12;
const tipIdleSeconds = 15;
const tipRepeatSeconds = 90;

// Queue messages and reveal them one letter at a time.
class SystemReporter {
  constructor(visual, announcement) {
    this.visual = visual;
    this.announcement = announcement;
  }

  // Clear the last run's messages and put the welcome back.
  reset() {
    this.elapsed = 0;
    this.started = false;
    this.intros = [];
    this.reports = [];
    this.seenIntros = new Set();
    this.lastReportAt = new Map();
    this.tips = [...systemTips];
    this.tipsEnabled = false;
    this.lastTipAt = new Map();
    this.show("welcome", introMessages.welcome);
  }

  start() {
    if (this.started) return;
    this.started = true;
    this.show("start", introMessages.start);
  }

  finish() {
    this.intros = [];
    this.reports = [];
    this.show("finished", "All the planets are gone. Press Reset to start a new run!");
  }

  hasSeenIntro(key) {
    return this.seenIntros.has(key);
  }

  // Queue a milestone only once per run.
  intro(key, { priority = false } = {}) {
    if (this.hasSeenIntro(key)) return;
    this.seenIntros.add(key);
    const message = { key, text: introMessages[key] };
    if (priority) this.intros.unshift(message);
    else this.intros.push(message);
  }

  canReport(key) {
    const last = this.lastReportAt.get(key) ?? -Infinity;
    return this.elapsed - last >= reportRepeatSeconds
      && !this.reports.some(report => report.key === key);
  }

  // Queue an event report and avoid repeating it too soon.
  report(key) {
    if (!this.canReport(key)) return;
    const expiresAt = this.elapsed + reportMaxAgeSeconds;
    this.reports.push({ key, text: liveReports[key], expiresAt });
  }

  // Type the message on screen, then announce the full line.
  show(key, text) {
    clearTimeout(this.revealTimer);
    this.announcement.textContent = "";
    const active = { key, shownAt: this.elapsed, readUntil: Infinity };
    this.active = active;
    let revealed = 0;
    const reveal = () => {
      if (this.active !== active) return;
      this.visual.textContent = text.slice(0, ++revealed);
      if (revealed < text.length) {
        this.revealTimer = setTimeout(reveal, messageCharacterDelayMs);
      } else {
        // Announce once, after typing. Reading time starts with the whole line on screen.
        this.announcement.textContent = text;
        if (key !== "welcome") {
          active.readUntil = this.elapsed + Math.max(messageMinReadSeconds, text.split(/\s+/).length * 0.45);
        }
      }
    };
    reveal();
  }

  // Advance the queue after the current message has had time to be read.
  update(elapsed) {
    this.elapsed = elapsed;
    // Old events expire even while a different message is on screen.
    while (this.reports[0]?.expiresAt <= elapsed) this.reports.shift();
    if (!this.active || elapsed < this.active.readUntil) return;
    if (this.active.key === "meteoroids") this.tipsEnabled = true;
    // Leave the finished line up until there is something new to say.
    const intro = this.intros.shift();
    if (intro) {
      this.show(intro.key, intro.text);
      return;
    }
    const report = this.reports.shift();
    if (report) {
      this.lastReportAt.set(report.key, elapsed);
      this.show(report.key, report.text);
    } else if (this.tipsEnabled && elapsed - this.active.shownAt >= tipIdleSeconds) {
      if (this.tips.length === 0) this.tips = [...systemTips];
      const available = this.tips.filter(tip => elapsed - (this.lastTipAt.get(tip) ?? -Infinity) >= tipRepeatSeconds);
      if (available.length === 0) return;
      const tip = available[Math.floor(Math.random() * available.length)];
      this.tips.splice(this.tips.indexOf(tip), 1);
      this.lastTipAt.set(tip, elapsed);
      this.show("tip", tip);
    }
  }
}

const systemReporter = new SystemReporter(
  document.getElementById("systemMessageText"),
  document.getElementById("systemMessageAnnouncement"),
);
