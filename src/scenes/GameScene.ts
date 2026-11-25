import Phaser from 'phaser';
import { ART, COACH, COMBO, DEBUG, DEBUG_ONLY_OBSTACLE, DEPTH, PALETTE, REDUCED_MOTION, SCENES, SCORE, TUNING } from '../config';
import { t } from '../i18n';
import { leaderboard, type Entry } from '../online/leaderboard';
import { WORLD_TEX } from '../art/worldTextures';
import type { Pt } from '../art/coffeeSurface';
import { audio } from '../audio/AudioEngine';
import { MilestoneFlag } from '../objects/MilestoneFlag';
import { Milo } from '../objects/Milo';
import { SpillFx } from '../objects/SpillFx';
import { StreetWorld } from '../objects/StreetWorld';
import { createObstacle } from '../objects/obstacles/createObstacle';
import type { Obstacle, ObstacleCue, ObstacleHost } from '../objects/obstacles/Obstacle';
import { BalanceInput } from '../systems/BalanceInput';
import { Combo } from '../systems/combo';
import { MILO_ZONES } from '../systems/contacts';
import { dailySeed, localDateKey } from '../systems/daily';
import { ENVIRONMENTS, envAt, type EnvDef } from '../systems/environments';
import { runWobble, spillRate, stepCup, type CupInfluence, type CupState } from '../systems/cupPhysics';
import type { Direction, Side } from '../systems/DirectionStack';
import { HAPTIC, haptic } from '../systems/haptics';
import { isObstacleType, type ObstacleType } from '../systems/obstacleCatalog';
import { ObstaclePlanner } from '../systems/ObstaclePlanner';
import type { AwardKind, CoachRequest, EndReason, MistakeKind, RunConfig, RunMode, RunResult, TipCause } from '../systems/run';
import { save, type TaughtKind } from '../systems/saveData';
import { runSpeedAt } from '../systems/waves';
import { Button } from '../ui/Button';
import { Coach } from '../ui/Coach';
import { CoffeeMeter } from '../ui/CoffeeMeter';
import { ComboBadge } from '../ui/ComboBadge';
import { Feedback } from '../ui/Feedback';
import { TouchPads } from '../ui/TouchPads';
import { bodyText, displayText } from '../ui/textStyles';
import { hex } from '../utils/color';
import { mulberry32 } from '../utils/random';
import { applyView, viewSize } from '../ui/view';

const PPM = TUNING.pxPerMeter;

const AWARD_WORDS: Record<AwardKind, string> = {
  perfect: 'PERFECT',
  steady: 'STEADY',
  close: 'SO CLOSE',
};

/** Screen shake presets: duration ms and intensity (fraction of the view). */
const SHAKE = {
  hit: [160, 0.006],
  land: [110, 0.003],
  drop: [320, 0.012],
} as const;

/**
 * Gameplay. Milo runs on a distance-based speed curve, obstacles are planned ahead and spawned
 * off-screen, and the cup is a damped spring the player balances. Tilting past the safe angle
 * spills coffee; obstacles kick the cup, knock coffee out or end the run.
 */
export class GameScene extends Phaser.Scene {
  private world!: StreetWorld;
  private milo!: Milo;
  private balance!: BalanceInput;
  private pads!: TouchPads;
  private meter!: CoffeeMeter;
  private spillFx!: SpillFx;
  private planner!: ObstaclePlanner;
  private obstacles: Obstacle[] = [];
  private distanceText!: Phaser.GameObjects.Text;
  private debugText?: Phaser.GameObjects.Text;
  private debugZones?: Phaser.GameObjects.Graphics;
  private endButton?: Button;
  private feedback!: Feedback;
  private badge!: ComboBadge;
  private combo = new Combo();
  private bestText!: Phaser.GameObjects.Text;
  private modeTag?: Phaser.GameObjects.Text;
  private pauseButton?: Button;
  private confetti!: Phaser.GameObjects.Particles.ParticleEmitter;
  private flags: MilestoneFlag[] = [];
  private nextFlagM = 100;
  private coach!: Coach;
  /** Most urgent coaching request seen this frame. */
  private coachReq: CoachRequest | null = null;
  private coachSlow = false;
  /** Smoothed gameplay time scale (slow motion eases in and out). */
  private timeScaleNow = 1;
  private taught: Record<TaughtKind, number> = { dog: 0, bird: 0, carDoor: 0 };
  private lastMistake: { kind: MistakeKind; at: number } | null = null;
  /** #1 on the online board for this mode when the run started (null: unknown or empty). */
  private leader: Entry | null = null;
  private topText!: Phaser.GameObjects.Text;
  private passedLeader = false;
  /** Changes every run, so a late answer from the board never lands in a newer run. */
  private runToken = 0;

  private mode: RunMode = 'normal';
  private date = '';
  private previousBest = 0;
  private newBestShown = false;
  /** Slow motion after a new best: seconds left. */
  private slowMo = 0;
  private envId = '';

  private distanceM = 0;
  private speed = 0;
  private shownScore = -1;
  private cup: CupState = { tilt: 0, vel: 0 };
  private coffee = 100;
  private bonusM = 0;
  private perfects = 0;
  private steadies = 0;
  private closes = 0;
  private lastAward = '';
  /** Direction held and for how long (near-miss timing). */
  private holdDir: Direction = 0;
  private holdTime = 0;
  /** Seconds left during which spilling does not count against the combo (pad hint, recovery). */
  private hintGrace = 0;
  private spillSoundIn = 0;
  private milestone = 0;
  private runTime = 0;
  private hintSide: Side | 0 = 0;
  /** Set when the run is lost; the overlay follows after a short beat. */
  private failReason: EndReason | null = null;
  private failTime = 0;
  private ended = false;

  /** Live view of the run for obstacles. Layout fields are refreshed on resize. */
  private readonly host = {
    miloX: 0,
    groundY: 0,
    roadTop: 0,
    walkFarTop: 0,
    pavingTop: 0,
    tiltDeg: 0,
    input: 0 as Direction,
    holdTime: 0,
    coffee: 100,
    speed: 0,
    time: 0,
    fail: (reason: EndReason) => this.fail(reason),
    hint: (side: Side) => {
      this.hintSide = side;
    },
    kick: (degPerSec: number) => this.kick(degPerSec),
    spill: (pct: number) => this.spillNow(pct),
    award: (kind: AwardKind, source: ObstacleType) => this.award(kind, source),
    cupPoint: (local: Pt) => this.milo.cupPointWorld(local),
    cue: (event: ObstacleCue) => this.cue(event),
    refill: (pct: number) => this.refillNow(pct),
    coach: (req: CoachRequest) => {
      if (!this.coachReq || req.lead < this.coachReq.lead) this.coachReq = req;
    },
    mistake: (kind: MistakeKind) => this.mistake(kind),
    learned: (kind: TaughtKind) => this.learned(kind),
  } satisfies ObstacleHost;

  constructor() {
    super(SCENES.game);
  }

  init(data: Partial<RunConfig>): void {
    this.mode = data.mode ?? 'normal';
  }

  create(): void {
    this.date = localDateKey();
    this.previousBest = this.mode === 'daily' ? save.dailyBest(this.date) : save.best;
    this.newBestShown = false;
    this.slowMo = 0;
    this.flags = [];
    this.nextFlagM = 100;
    this.envId = '';
    this.distanceM = 0;
    this.speed = TUNING.speedStart;
    this.shownScore = -1;
    this.cup = { tilt: 0, vel: 0 };
    this.coffee = 100;
    this.bonusM = 0;
    this.perfects = 0;
    this.steadies = 0;
    this.closes = 0;
    this.lastAward = '';
    this.holdDir = 0;
    this.holdTime = 0;
    this.hintGrace = 0;
    this.spillSoundIn = 0;
    this.milestone = 0;
    this.combo = new Combo();
    this.runTime = 0;
    this.hintSide = 0;
    this.failReason = null;
    this.failTime = 0;
    this.ended = false;
    this.obstacles = [];
    this.coachReq = null;
    this.coachSlow = false;
    this.timeScaleNow = 1;
    this.taught = { dog: save.taught('dog'), bird: save.taught('bird'), carDoor: save.taught('carDoor') };
    this.lastMistake = null;
    this.passedLeader = false;
    this.runToken++;

    const only = isObstacleType(DEBUG_ONLY_OBSTACLE) ? DEBUG_ONLY_OBSTACLE : null;
    // The daily route is the same for everyone today; normal runs are random.
    const seed = this.mode === 'daily' ? dailySeed(this.date) : (Math.random() * 2 ** 32) >>> 0;
    this.planner = new ObstaclePlanner(mulberry32(seed), {
      onlyType: only,
      firstAtM: only ? 20 : TUNING.firstObstacleM,
    });

    this.world = new StreetWorld(this);
    this.milo = new Milo(this, 0, 0).setRunning(true).setDepth(DEPTH.milo);
    this.milo.onStep = () => audio.play('step');
    this.milo.onLand = (air) => {
      audio.play('thud', 0.5 + air);
      if (air > 0.4) this.shake(SHAKE.land);
    };
    this.spillFx = new SpillFx(this);
    this.balance = new BalanceInput(this);
    this.pads = new TouchPads(this);

    this.distanceText = this.add
      .text(0, 0, '0 m', displayText(64))
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud);
    this.meter = new CoffeeMeter(this);
    this.badge = new ComboBadge(this);
    this.feedback = new Feedback(this);
    this.coach = new Coach(this);
    this.bestText = this.add
      .text(0, 0, '', { ...bodyText(24, ART.white), stroke: hex(ART.ink), strokeThickness: 6 })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud);
    this.bestText.setText(this.previousBest > 0 ? `BEST ${this.previousBest} m` : '');
    this.topText = this.add
      .text(0, 0, '', { ...bodyText(22, PALETTE.courier), stroke: hex(ART.ink), strokeThickness: 6 })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud);
    this.loadLeader();
    if (this.mode === 'daily') {
      this.modeTag = this.add
        .text(0, 0, 'DAILY', { ...displayText(28, PALETTE.courier) })
        .setOrigin(1, 0)
        .setDepth(DEPTH.hud);
    }
    if (save.playedOnce) {
      this.pauseButton = new Button(
        this,
        0,
        0,
        'II',
        { width: 76, height: 64, fontSize: 30, fill: ART.white, shade: 0xd6d9e0, textColor: PALETTE.text },
        () => this.pauseRun(),
      ).setDepth(DEPTH.hud);
      this.input.keyboard?.on('keydown-ESC', this.pauseRun, this);
      this.input.keyboard?.on('keydown-P', this.pauseRun, this);
    }
    // Switching apps or tabs mid-run pauses it, so the run never continues before the player is back.
    this.game.events.on(Phaser.Core.Events.HIDDEN, this.pauseRun, this);
    this.confetti = this.add
      .particles(0, 0, WORLD_TEX.confetti, {
        emitting: false,
        lifespan: 1200,
        speed: { min: 180, max: 420 },
        angle: { min: -150, max: -30 },
        gravityY: 700,
        rotate: { min: 0, max: 360 },
        tint: [PALETTE.cta, PALETTE.success, PALETTE.courier, 0x3ee6ff, 0xff4fd8],
        scale: { start: 1, end: 0.6 },
      })
      .setDepth(DEPTH.air);
    audio.duckMusic(false);
    this.enterEnvironment(ENVIRONMENTS[0], true);

    if (DEBUG) this.createDebug();

    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);

    this.cameras.main.fadeIn(160, 168, 216, 240);
  }

  update(_time: number, deltaMs: number): void {
    if (this.ended) return;
    // Clamp the step so a long frame (tab switch, GC) cannot teleport the run. Slow motion after a
    // new best scales gameplay time, not the real clock.
    const realDt = Math.min(deltaMs, 50) / 1000;
    this.slowMo = Math.max(0, this.slowMo - realDt);
    // NEW BEST slow motion, or the short coaching slow motion for learners; eased so it never jerks.
    const target = Math.min(this.slowMo > 0 ? 0.6 : 1, this.coachSlow && !this.failReason ? COACH.slowScale : 1);
    this.timeScaleNow += (target - this.timeScaleNow) * Math.min(1, realDt * 10);
    const timeScale = this.timeScaleNow;
    this.tweens.timeScale = timeScale;
    const dt = realDt * timeScale;
    this.runTime += dt;

    if (this.failReason) {
      // Skid to a stop, then show Game Over.
      this.failTime += dt;
      this.speed = Math.max(0, this.speed * (1 - dt * 7));
      if (this.failTime * 1000 >= TUNING.failDelayMs) this.endRun(this.failReason);
    } else {
      this.speed = runSpeedAt(this.distanceM, this.planner.waves);
    }
    this.world.update(dt);
    this.updateEnvironment();
    this.updateFlags();

    const prevM = this.distanceM;
    this.distanceM += this.speed * dt;
    this.world.scroll(this.speed * PPM * dt);
    this.spawnAhead();

    if (!this.failReason) {
      this.updateCup(dt);
      this.updateSpill(dt);
    }

    const dir = this.failReason ? 0 : this.balance.direction;
    if (dir !== this.holdDir) {
      this.holdDir = dir;
      this.holdTime = 0;
    } else {
      this.holdTime += dt;
    }
    this.host.tiltDeg = this.cup.tilt;
    this.host.input = dir;
    this.host.holdTime = this.holdTime;
    this.host.coffee = this.coffee;
    this.host.speed = this.speed;
    this.host.time = this.runTime;
    this.hintSide = 0;
    this.coachReq = null;

    let motionY = 0;
    for (const ob of this.obstacles) {
      ob.sync(this.distanceM, this.host);
      if (!this.failReason) ob.checkContacts(prevM, this.distanceM, this.host);
      motionY += ob.miloOffsetY(this.distanceM - ob.atM);
    }
    this.cullBehind();

    if (!this.failReason && this.coffee <= 0) {
      this.coffee = 0;
      this.fail('spilled');
    }

    this.milo
      .setTilt(this.cup.tilt, this.cup.vel)
      .setHold(this.host.input)
      .setCoffee(this.coffee)
      .setMotion(motionY);
    this.milo.tick(dt, this.speed);
    this.meter.setLevel(this.coffee);
    this.updateCoach();
    this.pads.setDirection(this.failReason ? 0 : this.balance.direction);
    // Set by obstacles during sync() above (TypeScript cannot see that through the callback).
    const req = this.coachReq as CoachRequest | null;
    const coachSide = req && req.lead <= COACH.nowLeadS ? req.side : 0;
    this.pads.setHint(this.failReason ? 0 : this.hintSide || coachSide);
    if (this.balance.touched && this.runTime > 2.5) this.pads.hideHints();

    const score = this.score();
    if (score !== this.shownScore) {
      this.shownScore = score;
      this.distanceText.setText(`${score} m`);
      this.placeBadge();
      this.checkLeader(score);
    }
    this.hintGrace = this.hintSide !== 0 ? COMBO.hintGraceS : Math.max(0, this.hintGrace - dt);
    this.checkMilestone();
    this.checkNewBest();

    if (DEBUG) this.drawDebug();
  }

  /** Meters run plus bonus meters (one number, GAME_DESIGN section 8). */
  private score(): number {
    return Math.floor(this.distanceM + this.bonusM);
  }

  /** Steps the cup spring with player input, running wobble and obstacle influences. */
  private updateCup(dt: number): void {
    const influence: CupInfluence = {
      torque: runWobble(this.distanceM, this.speed),
      inputScale: 1,
      springScale: 1,
    };
    for (const ob of this.obstacles) {
      const inf = ob.cupInfluence(this.distanceM - ob.atM, this.host);
      if (!inf) continue;
      influence.torque += inf.torque ?? 0;
      influence.inputScale *= inf.inputScale ?? 1;
      influence.springScale *= inf.springScale ?? 1;
    }
    this.cup = stepCup(this.cup, this.balance.direction, dt, influence);
  }

  /** Coffee pours out of the low rim while the cup leans past the safe angle. */
  private updateSpill(dt: number): void {
    const rate = spillRate(this.cup.tilt);
    this.spillSoundIn -= dt;
    if (rate <= 0) return;
    const lost = rate * dt;
    this.coffee = Math.max(0, this.coffee - lost);
    this.spillFx.pour(this.milo.lowRimWorld(), this.cup.tilt >= 0 ? 1 : -1, rate, dt);
    if (this.spillSoundIn <= 0) {
      this.spillSoundIn = 0.15;
      audio.play('spill', 0.4 + rate / 35);
    }
    // Spilling while doing what a pad hint asks (ducking, pulling away), and while recovering
    // right after, is free for the combo.
    if (this.hintGrace <= 0 && this.combo.spill(lost)) this.comboBroken();
  }

  private kick(degPerSec: number): void {
    if (this.failReason) return;
    this.cup = { tilt: this.cup.tilt, vel: this.cup.vel + degPerSec };
    this.milo.splash(Math.abs(degPerSec) / 40);
  }

  /** Instant coffee loss from an impact. */
  private spillNow(pct: number): void {
    if (this.failReason || pct <= 0) return;
    this.coffee = Math.max(0, this.coffee - pct);
    const at = this.milo.cupPointWorld({ x: 0, y: -100 });
    this.spillFx.burst(at, pct);
    this.milo.splash(pct / 2);
    this.milo.impact(0.7);
    this.meter.pop();
    this.shake(SHAKE.hit);
    audio.play('splash', 0.6 + pct / 25);
    haptic(HAPTIC.hit);
    if (pct >= 5) this.feedback.pop(at.x, at.y - 40, `-${Math.round(pct)}%`, 'loss', 40);
    if (this.combo.hit()) this.comboBroken();
  }

  private award(kind: AwardKind, source: ObstacleType): void {
    if (this.failReason) return;
    const { applied, multiplier, leveledUp } = this.combo.award();
    const bonus = SCORE[kind] * applied;
    this.bonusM += bonus;
    if (kind === 'perfect') this.perfects++;
    else if (kind === 'steady') this.steadies++;
    else this.closes++;
    this.lastAward = `${AWARD_WORDS[kind]} ${source} +${bonus}`;

    const at = this.milo.cupPointWorld({ x: 0, y: -150 });
    this.feedback.pop(at.x, at.y, `${AWARD_WORDS[kind]} +${bonus}`, kind, kind === 'steady' ? 36 : 44);
    audio.play(kind);
    if (kind === 'close') haptic(HAPTIC.tick);
    if (leveledUp) {
      this.feedback.showBanner(`COMBO x${multiplier}`, viewSize(this).w / 2, viewSize(this).h * 0.3);
      audio.play('combo', 1 + (multiplier - 2) * 0.5);
      haptic(HAPTIC.tick);
    }
    this.badge.setMultiplier(multiplier);
  }

  private comboBroken(): void {
    this.badge.setMultiplier(1);
    audio.play('comboLost');
  }

  private cue(event: ObstacleCue): void {
    switch (event) {
      case 'dogCrouch':
        audio.play('bark');
        break;
      case 'doorAlert':
        audio.play('alert');
        break;
      case 'birdLand':
        audio.play('coo');
        break;
      case 'leap':
        audio.play('whoosh');
        break;
      case 'coneTap':
        audio.play('thud', 0.35);
        break;
    }
  }

  private learning(kind: TaughtKind): boolean {
    return this.taught[kind] < COACH.learnCount;
  }

  /**
   * Shows this frame's coaching and decides on the slow motion for the next frame. Only while the
   * player is still learning that obstacle; after that only the small pad ring remains.
   */
  private updateCoach(): void {
    const req = this.failReason ? null : (this.coachReq as CoachRequest | null);
    const learning = req ? this.learning(req.kind) : false;
    this.coach.update(learning ? req : null, this.time.now);
    this.coachSlow = !!req && learning && req.lead <= COACH.slowLeadS && req.lead > -COACH.slowHoldS;
  }

  private mistake(kind: MistakeKind): void {
    this.lastMistake = { kind, at: this.runTime };
    // The run goes on after these two, so explain right away (only while still learning). Door and
    // manhole end the run and get their tip on the Game Over screen.
    if (kind === 'dog' && this.learning('dog')) this.coach.explain('dogMiss', null, this.time.now);
    if (kind === 'bird' && this.learning('bird')) this.coach.explain('birdMiss', null, this.time.now);
  }

  private learned(kind: TaughtKind): void {
    this.taught[kind]++;
    save.markTaught(kind);
  }

  /** What ended the run, for the Game Over tip. */
  private tipCause(reason: EndReason): TipCause {
    const m = this.lastMistake;
    if (reason === 'dropped') return m && (m.kind === 'carDoor' || m.kind === 'manhole') ? m.kind : 'spill';
    // A dog or bird shortly before the cup ran dry most likely caused it.
    if (m && (m.kind === 'dog' || m.kind === 'bird') && this.runTime - m.at < 6) return m.kind;
    return 'spill';
  }

  /** #1 of the board for this mode, from the cache (Home fetched it) or fetched now. */
  private loadLeader(): void {
    const board = this.mode === 'daily' ? 'daily' : 'all';
    const show = (leader: Entry | null): void => {
      this.leader = leader;
      this.refreshTopText(this.score());
    };
    show(leaderboard.cachedLeader(board, this.date));
    if (this.leader) return;
    const token = this.runToken;
    void leaderboard.top(board, this.date, 1).then((top) => {
      // The run may have ended or restarted meanwhile.
      if (token !== this.runToken || this.ended || !this.topText.active) return;
      show(top?.[0] ?? null);
    });
  }

  private refreshTopText(score: number): void {
    const leader = this.leader;
    if (!leader) {
      this.topText.setText('');
      return;
    }
    const mine = leader.uid === leaderboard.uid;
    if (this.passedLeader) this.topText.setText(t('topScorerShort', { name: t('you'), score }));
    else this.topText.setText(t('topScorerShort', { name: mine ? t('you') : leader.name, score: leader.score }));
  }

  /** Passing the #1 score of someone else: NEW TOP SCORER! (once per run). */
  private checkLeader(score: number): void {
    const leader = this.leader;
    if (!leader || this.failReason) return;
    if (!this.passedLeader && leader.uid !== leaderboard.uid && score > leader.score) {
      this.passedLeader = true;
      this.newBestShown = true;
      this.slowMo = 0.8;
      this.feedback.showBanner(t('newTopScorer'), viewSize(this).w / 2, viewSize(this).h * 0.3);
      this.confetti.explode(50, viewSize(this).w / 2, viewSize(this).h * 0.32);
      audio.play('newBest');
      haptic(HAPTIC.drop);
    }
    if (this.passedLeader) this.refreshTopText(score);
  }

  /** Every 100 m: Milo passes a flag, confetti flies, a chime and a pop. */
  private checkMilestone(): void {
    const reached = Math.floor(this.distanceM / 100);
    if (reached <= this.milestone || this.failReason) return;
    this.milestone = reached;
    this.feedback.pop(viewSize(this).w / 2, 200, `${reached * 100} m!`, 'milestone', 46);
    const flag = this.flags.find((f) => f.atM === reached * 100);
    if (flag) this.confetti.explode(36, flag.x + 30, flag.y - 110);
    audio.play('milestone');
    haptic(HAPTIC.tick);
  }

  /** Places 100 m flags just off-screen and removes passed ones. */
  private updateFlags(): void {
    const aheadM = (viewSize(this).w - this.host.miloX) / PPM + 4;
    while (this.nextFlagM < this.distanceM + aheadM) {
      this.flags.push(new MilestoneFlag(this, this.nextFlagM));
      this.nextFlagM += 100;
    }
    for (const f of this.flags) f.sync(this.distanceM, this.host.miloX, this.host.walkFarTop);
    const behind = this.flags.filter((f) => f.x < -120);
    if (behind.length) {
      behind.forEach((f) => f.destroy());
      this.flags = this.flags.filter((f) => f.x >= -120);
    }
  }

  /** Passing the previous best: NEW BEST! with a short slow motion (once per run). */
  private checkNewBest(): void {
    if (this.newBestShown || this.failReason || this.previousBest <= 0) return;
    if (this.score() <= this.previousBest) return;
    this.newBestShown = true;
    this.slowMo = 0.8;
    this.feedback.showBanner('NEW BEST!', viewSize(this).w / 2, viewSize(this).h * 0.3);
    this.confetti.explode(40, viewSize(this).w / 2, viewSize(this).h * 0.32);
    audio.play('newBest');
    haptic(HAPTIC.drop);
  }

  /** Switches scenery, music and weather when Milo enters a new environment. */
  private updateEnvironment(): void {
    const { env } = envAt(this.distanceM);
    if (env.id !== this.envId) this.enterEnvironment(env, false);
  }

  private enterEnvironment(env: EnvDef, instant: boolean): void {
    this.envId = env.id;
    this.world.setEnvironment(env, instant);
    audio.setMusicVariant(env.music);
    audio.setAmbient(env.weather);
    if (!instant) this.feedback.showArea(env.name, viewSize(this).w / 2, 250);
  }

  private refillNow(pct: number): void {
    if (this.failReason) return;
    const before = this.coffee;
    this.coffee = Math.min(100, this.coffee + pct);
    const at = this.milo.cupPointWorld({ x: 0, y: -150 });
    this.feedback.pop(at.x, at.y, `REFILL +${Math.round(this.coffee - before)}%`, 'perfect', 40);
    this.milo.splash(4);
    this.meter.pop();
    audio.play('refill');
    haptic(HAPTIC.tick);
  }

  private pauseRun(): void {
    if (this.failReason || this.ended || !this.scene.isActive()) return;
    this.balance.releaseAll();
    audio.duckMusic(true);
    this.scene.launch(SCENES.pause);
    this.scene.pause();
  }

  private shake([duration, intensity]: readonly [number, number]): void {
    // Reduced motion: no screen shake (the hit still shows with squash, text and sound).
    if (REDUCED_MOTION) return;
    this.cameras.main.shake(duration, intensity);
  }

  /** Keeps the combo badge just right of the distance number. */
  private placeBadge(): void {
    this.badge.setPosition(viewSize(this).w / 2 + this.distanceText.width / 2 + 46, 64);
  }

  /** Ends the run after a short beat so the cause is readable. */
  private fail(reason: EndReason): void {
    if (this.failReason || this.ended) return;
    this.failReason = reason;
    this.failTime = 0;
    this.balance.releaseAll();
    if (reason === 'dropped') {
      this.milo.dropCup();
      this.milo.impact(1);
      this.shake(SHAKE.drop);
      audio.play('drop');
      haptic(HAPTIC.drop);
      const at = this.milo.cupPointWorld({ x: 0, y: -120 });
      this.feedback.pop(at.x, at.y, 'BONK!', 'loss', 52);
    } else {
      this.milo.setShocked();
    }
    this.milo.setRunning(false);
    this.badge.setMultiplier(1);
    this.coach.hideAll();
  }

  /** Shows the Game Over overlay on top of the frozen street. */
  private endRun(reason: EndReason): void {
    if (this.ended) return;
    this.ended = true;
    this.balance.releaseAll();
    audio.play('gameOver');
    audio.duckMusic(true);
    haptic(HAPTIC.gameOver);
    const score = this.score();
    const isNewBest = this.mode === 'daily' ? save.submitDaily(this.date, score) : save.submitBest(score);
    save.markPlayed();
    const result: RunResult = {
      distance: score,
      reason,
      meters: Math.floor(this.distanceM),
      perfects: this.perfects,
      steadies: this.steadies,
      closes: this.closes,
      bestCombo: this.combo.bestMultiplier,
      mode: this.mode,
      date: this.date,
      previousBest: this.previousBest,
      isNewBest,
      cause: this.tipCause(reason),
    };
    this.scene.launch(SCENES.gameOver, result);
    this.scene.pause();
  }

  /** Plans and creates obstacles just beyond the right edge of the screen. */
  private spawnAhead(): void {
    const aheadM = (viewSize(this).w - this.host.miloX) / PPM + 8;
    for (const planned of this.planner.planUntil(this.distanceM + aheadM)) {
      const ob = createObstacle(this, planned.type, planned.atM);
      ob.sync(this.distanceM, this.host);
      this.obstacles.push(ob);
    }
  }

  private cullBehind(): void {
    if (!this.obstacles.some((ob) => ob.isPast(this.distanceM, this.host))) return;
    this.obstacles = this.obstacles.filter((ob) => {
      if (!ob.isPast(this.distanceM, this.host)) return true;
      ob.destroy();
      return false;
    });
  }

  private layout(): void {
    const { w, h } = applyView(this);
    this.world.layout(w, h);
    this.host.miloX = Math.round(Phaser.Math.Clamp(w * 0.26, 150, 480));
    this.host.groundY = this.world.groundY;
    this.host.roadTop = this.world.roadTop;
    this.host.walkFarTop = this.world.walkFarTop;
    this.host.pavingTop = this.world.pavingTop;
    this.milo.setGround(this.host.miloX, this.world.groundY);
    for (const ob of this.obstacles) ob.sync(this.distanceM, this.host);
    this.distanceText.setPosition(w / 2, 28);
    this.meter.setPosition(w / 2 + 20, 124);
    this.bestText.setPosition(w / 2 + 20, 146);
    this.topText.setPosition(w / 2 + 20, 176);
    this.modeTag?.setPosition(w - 24, 26);
    this.pauseButton?.setPosition(56, 58);
    this.placeBadge();
    this.pads.layout(w, this.world.pavingTop, this.world.pavingBottom);
    this.coach.layout(w, h, 206, this.pads.y, this.pads.inset);
    this.debugText?.setPosition(16, 16);
    this.endButton?.setPosition(w - 90, 60);
  }

  private createDebug(): void {
    this.debugZones = this.add.graphics().setDepth(DEPTH.debug);
    this.debugText = this.add
      .text(0, 0, '', { ...bodyText(22, PALETTE.text), align: 'left', backgroundColor: '#ffffffcc' })
      .setPadding(8, 6, 8, 6)
      .setDepth(DEPTH.debug);
    this.endButton = new Button(
      this,
      0,
      0,
      'END',
      { width: 140, height: 64, fontSize: 30, fill: PALETTE.danger },
      () => this.fail('spilled'),
    ).setDepth(DEPTH.debug);
    this.input.keyboard?.on('keydown-K', this.debugEnd, this);
  }

  /** Hit zones: green = Milo body, blue = cup, orange = obstacle zone, red = touching. */
  private drawDebug(): void {
    const g = this.debugZones;
    if (!g || !this.debugText) return;
    g.clear();
    const x0 = this.host.miloX;
    const feet = this.host.groundY;
    const bands = { body: { top: feet - 60, h: 60 }, cup: { top: feet - 180, h: 100 } };
    // Outlines only, so the cup and coffee stay readable underneath.
    g.lineStyle(3, PALETTE.success, 0.9);
    g.strokeRect(x0 + MILO_ZONES.body.from * PPM, bands.body.top, (MILO_ZONES.body.to - MILO_ZONES.body.from) * PPM, bands.body.h);
    g.lineStyle(3, 0x3b82f6, 0.9);
    g.strokeRect(x0 + MILO_ZONES.cup.from * PPM, bands.cup.top, (MILO_ZONES.cup.to - MILO_ZONES.cup.from) * PPM, bands.cup.h);
    for (const ob of this.obstacles) {
      for (const z of ob.spec.zones) {
        const band = bands[z.target];
        g.lineStyle(4, ob.isTouching(z.id) ? PALETTE.danger : PALETTE.cta, 1);
        g.strokeRect(ob.x + z.from * PPM, band.top, (z.to - z.from) * PPM, band.h);
      }
    }
    const next = this.obstacles.find((ob) => ob.atM > this.distanceM);
    this.debugText.setText(
      [
        `fps ${this.game.loop.actualFps.toFixed(0)}  speed ${this.speed.toFixed(2)} m/s`,
        `tilt ${this.cup.tilt.toFixed(1)}  vel ${this.cup.vel.toFixed(0)}  dir ${this.balance.direction}`,
        `coffee ${this.coffee.toFixed(1)}%  spill ${spillRate(this.cup.tilt).toFixed(1)}%/s`,
        `bonus ${this.bonusM} (P ${this.perfects} / S ${this.steadies} / C ${this.closes})  x${this.combo.multiplier} streak ${this.combo.count}`,
        `last ${this.lastAward}`,
        `next ${next ? `${next.kind} in ${(next.atM - this.distanceM).toFixed(1)} m` : 'none'}`,
      ].join('\n'),
    );
  }

  private debugEnd(): void {
    this.fail('spilled');
  }

  private onShutdown(): void {
    this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.input.keyboard?.off('keydown-K', this.debugEnd, this);
    this.input.keyboard?.off('keydown-ESC', this.pauseRun, this);
    this.game.events.off(Phaser.Core.Events.HIDDEN, this.pauseRun, this);
    this.input.keyboard?.off('keydown-P', this.pauseRun, this);
    this.tweens.timeScale = 1;
    this.obstacles = [];
  }
}
