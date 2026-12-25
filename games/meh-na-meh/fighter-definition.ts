export type AttackButton = 'highPunch' | 'lowPunch' | 'highKick' | 'lowKick'
export type DirectionCommand = 'forward' | 'back' | 'down'
export type MoveCommand = AttackButton | DirectionCommand | 'backHighKick'
export type ComboCommand = AttackButton | 'headbutt' | 'backHighKick'
export type NormalMoveId =
  | AttackButton | 'upper' | 'crouchPunch' | 'knee' | 'crouchKick' | 'trip'
  | 'airPunch' | 'airKick' | 'flipPunch' | 'flipKick'

export type SignaturePose =
  | 'hiccup-ready' | 'hiccup-gasp' | 'hiccup-out' | 'hiccup-recoil'
  | 'serpent-guide' | 'serpent-lift' | 'serpent-toss'
  | 'serpent-pull' | 'serpent-backswing' | 'serpent-roll' | 'soaked' | 'swamp-melt' | 'swamp-pool'
  | 'anchor' | 'verdict' | 'scruff' | 'shoulder' | 'stone' | 'clipboard'
  | 'blink' | 'microphone' | 'inhale' | 'exhale'
  | 'rage-shout' | 'rage-idle' | 'rage-guard' | 'rage-jab' | 'rage-body-punch' | 'rage-kick' | 'rage-low-kick'
  | 'headbutt-windup' | 'headbutt' | 'headbutt-recover'
  | 'low-grip-back-right' | 'low-grip-back-left' | 'low-grip-held' | 'low-grip-shaken'
  | 'spit-up' | 'swamp-dive' | 'swamp-grab' | 'swamp-stomp'
  | 'swamp-plant' | 'swamp-rebound'
  | 'katana-reach' | 'katana-draw' | 'katana-load' | 'katana-release' | 'katana-raise' | 'katana-cut'
  | 'katana-swing' | 'katana-chop'
  | 'bottle-windup' | 'bottle-swing' | 'bottle-recover' | 'point-shout' | 'drink'
  | 'puddle-fall' | 'puddle-prone' | 'bottle-rise' | 'hangover-hook'
  | 'spine-draw' | 'spine-swing' | 'spine-turn' | 'tea-drink' | 'tea-reveal'
  | 'rope-coil' | 'rope-cast' | 'rope-pull' | 'wood-toss' | 'apple-toss'
  | 'tea-sit' | 'wedding-return' | 'bike-mount' | 'bike-ram' | 'bike-skid'
  | 'memory-wipe' | 'taunt-turn' | 'taunt-back' | 'coach-windup' | 'coach-slap' | 'coach-recover'
  | 'headphones' | 'headphones-lost' | 'pot-rage' | 'rap-charge' | 'candy' | 'friendly-turn'
  | `spin-ground-${1|2|3|4|5|6|7|8}` | `spin-air-${1|2|3|4|5|6|7|8}`
  | `spin-low-${1|2|3|4|5|6}` | 'spin-rush-hit' | 'spin-rush-recover'
export type MovePose =
  | SignaturePose | 'jab' | 'kick' | 'cast' | 'hook' | 'upper' | 'sweep' | 'trip'
  | 'drive' | 'hiccup' | 'reek' | 'summon' | 'ouroboros' | 'wet-ritual' | 'grabLow' | 'katana-throw' | 'katana-slash'
  | 'body-punch' | 'low-kick' | 'crouch-punch' | 'crouch-knee' | 'crouch-kick' | 'throw-grab'

type AttackLevel = 'high' | 'mid' | 'low' | 'overhead'
type ImpactVisual = 'mire' | 'verdict' | 'scruff' | 'shag' | 'shoulder' | 'rule' | 'clipboard' | 'feedback' | 'microphone'
  | 'hiccup' | 'serpent' | 'katana' | 'thread-trip' | 'swamp-spit' | 'bottle' | 'beer' | 'spine' | 'bike' | 'wood' | 'apple' | 'spinKick' | 'bass'
export type AssistAction = 'swipe' | 'dash' | 'leap' | 'roll'
export type ReachLimb = 'arm' | 'leg'

interface MoveTiming {
  readonly pose: MovePose
  readonly startup: number
  readonly active: number
  readonly recovery: number
  readonly provocation?: boolean
}

interface HitDamage {
  readonly damage: number
  readonly force: number
  readonly level?: AttackLevel
  readonly chip?: number
  readonly visual?: ImpactVisual
  readonly beer?: number
}

export interface ContactMove extends MoveTiming, HitDamage {
  readonly reach: number
  readonly reachLimb?: ReachLimb | 'fixed'
  readonly height: number
  readonly band: number
  readonly launch?: number
  readonly travel?: number
  readonly hitStun?: number
  readonly lightDisorientation?: number
  readonly strongDisorientation?: number
  readonly knockdown?: boolean
  readonly groundOnly?: boolean
  readonly throw?: boolean
  readonly grip?: boolean
  readonly airOnly?: boolean
  readonly airAllowed?: boolean
  readonly swampDive?: boolean
  readonly swampFollowUp?: boolean
  readonly uppercut?: boolean
  readonly hitsProne?: boolean
  readonly secondBottle?: boolean
  readonly beerBurst?: boolean
  readonly respectRush?: boolean
  readonly edGrapple?: 'rope' | 'ropeEx' | 'wedding'
  readonly staminaCost?: number
  readonly edBikeObstacle?: boolean
  readonly potKick?: 'ground' | 'air' | 'low' | 'rush'
  readonly potRap?: boolean
  readonly potSlap?: boolean
}

interface ProjectileMove extends MoveTiming, HitDamage {
  readonly projectile: number
  readonly projectileHeight: number
  readonly projectileRange?: number
  readonly projectileBand?: number
  readonly projectileToEdge?: boolean
  readonly launch?: number
  readonly lob?: { readonly riseSpeed: number; readonly gravity: number }
  readonly hitsProne?: boolean
  readonly charge?: { readonly max: number; readonly damage: number; readonly projectile: number;
    readonly lob: { readonly riseSpeed: number; readonly gravity: number } }
}

type SpawnMove = MoveTiming & (
  | { readonly spawn: 'cloud' | 'hiccup' | 'summon' | 'ouroboros' | 'wetBrood' | 'wetAnchor' | 'anchor' | 'arthur' | 'portal'
      | 'kosyakShout' | 'kosyakGeyser' | 'edTea' | 'potMemory' | 'potTaunt' | 'potBan' | 'sanyaSmoke' | 'sanyaRewind' }
  | { readonly spawn: 'blink'; readonly distance: number }
  | { readonly spawn: 'rage'; readonly damageThreshold: number; readonly duration: number;
      readonly damageMultiplier: number; readonly speedMultiplier: number; readonly headbutt?: ContactMove;
      readonly burst?: { readonly reach: number; readonly damage: number; readonly pushDistance: number;
        readonly disorientation?: number };
      readonly combos?: readonly ComboDefinition[] }
)

type AbilityMove = { readonly cooldown: number } & (
  | (ContactMove & { readonly spawn?: never; readonly projectile?: never })
  | (ProjectileMove & { readonly spawn?: never })
  | (SpawnMove & { readonly projectile?: never })
)

export type AbilityDefinition = {
  readonly name: string
  readonly description: string
  readonly input: readonly MoveCommand[]
  readonly move: AbilityMove
  readonly hitLines?: Readonly<Record<string, string>>
} & (
  | { readonly onlyAgainst?: never; readonly unavailableMessage?: never }
  | { readonly onlyAgainst: string; readonly unavailableMessage: string }
)

export interface ComboDefinition {
  readonly name: string
  readonly description: string
  readonly input: readonly ComboCommand[]
  readonly finish: Partial<ContactMove>
  readonly damageLimit?: number
  readonly catSteps?: Readonly<Partial<Record<number, AssistAction>>>
  readonly steps?: Readonly<Partial<Record<number, Partial<ContactMove>>>>
  readonly furyOnly?: boolean
  readonly respectRoute?: boolean
  readonly teaOnly?: boolean
  readonly potMemoryOnly?: boolean
}

export type FinisherAnimation = 'hiccup' | 'serpent' | 'thread' | 'scruff' | 'protocol' | 'broadcast'
  | 'kosyakFatality' | 'kosyakKeg' | 'kosyakBrutality' | 'kosyakFriendship'
  | 'edFatality' | 'edBrutality' | 'edFriendship'
  | 'potFatality' | 'potBrutality' | 'potFriendship'
  | 'nikBrutality' | 'nikFriendship' | 'shuBrutality' | 'shuFriendship'
  | 'katBrutality' | 'katFriendship' | 'tanBrutality' | 'tanFriendship'
  | 'lyoBrutality' | 'lyoFriendship' | 'sanBrutality' | 'sanFriendship' | 'animality' | 'babality'
type FinisherSound =
  | 'hiccup' | 'hiccupLow' | 'fall' | 'serpent' | 'serpentFire' | 'anchor' | 'catleap'
  | 'catswipe' | 'shag' | 'launcher' | 'lock' | 'stone' | 'rift' | 'verdict' | 'blink' | 'stageFeedback'
  | 'heavy' | 'trip' | 'mire' | 'pick' | 'potKickWhoosh' | 'victory' | 'land' | 'swampStomp' | 'headbutt' | 'katana' | 'rule' | 'micLift'
  | 'animalMorph' | 'animalCroak' | 'animalHiss' | 'animalGrowl' | 'animalHoot' | 'animalWing' | 'animalBoar' | 'animalStag'
  | 'babyPoof' | 'babyChime' | 'babyGiggle' | 'kegSplash' | 'kegBubble'

export interface FinisherDefinition {
  readonly name: string
  readonly description: string
  readonly input: readonly MoveCommand[]
  readonly duration: number
  readonly beats: readonly (readonly [progress: number, sound: FinisherSound])[]
  readonly animation: FinisherAnimation
  readonly kind?: 'Fatality' | 'Brutality' | 'Friendship' | 'Animality' | 'Babality'
  readonly line?: string
}

export interface BarVariant {
  readonly name: string
  readonly description: string
  readonly pour: number
  readonly fury: number
}

export interface LocomotionClip {
  readonly cycleDistance: number
  readonly pivot: number
  readonly frames: readonly {
    readonly pose: `walk-forward-${number}` | `walk-backward-${number}` | `run-forward-${number}`
    readonly distance: number
    readonly pivot?: number
  }[]
  readonly settle?: readonly {
    readonly pose: `walk-settle-${number}` | `walk-backward-settle-${number}` | `run-settle-${number}`
    readonly pivot: number
  }[]
}

export interface StanceTransitions {
  readonly crouch: readonly {
    readonly pose: `crouch-transition-${number}`
    readonly pivot: number
  }[]
  readonly turn: { readonly pose: 'stance-turn'; readonly pivot: number }
}

export type JumpPose = 'jump-anticipate' | 'jump-push' | 'jump-rise' | 'jump-apex' | 'jump-fall'
  | 'jump-land' | 'jump-windup' | 'jump-punch' | 'jump-kick'

export type GroundCombatPose = 'jab-windup' | 'jab-extend' | 'jab-retract' | 'jab-settle'
  | 'kick-shift' | 'kick-chamber' | 'kick-retract' | 'kick-settle'
  | 'guard-high-enter' | 'guard-high-impact' | 'guard-low-enter' | 'guard-low-impact'

export type ReactionPose = 'reaction-light' | 'reaction-light-recover' | 'reaction-heavy' | 'reaction-heavy-recover'
  | 'reaction-air-rise' | 'reaction-air-fall' | 'reaction-trip-drop'
  | 'reaction-getup-seated' | 'reaction-getup-kneel' | 'reaction-rise'

export interface FighterDefinition {
  readonly id: string
  readonly name: string
  readonly shortName?: string
  readonly title?: string
  readonly line: string
  readonly lore: string
  readonly guideLore?: readonly string[]
  readonly style: string
  readonly specialName: string

  readonly heightCm: number
  readonly weightKg: number
  readonly armLengthCm: number
  readonly legLengthCm: number
  readonly width: number
  readonly height: number
  readonly speed: number
  readonly airSpeed: number
  readonly jump: number

  readonly art?: string
  readonly artVariant?: string
  readonly artVariants?: Readonly<Record<string, Readonly<Partial<Record<string, string>>>>>
  readonly maxHealth?: number
  readonly walkForward?: LocomotionClip
  readonly walkBackward?: LocomotionClip
  readonly runForward?: LocomotionClip
  readonly stanceTransitions?: StanceTransitions
  readonly jumpPivots?: Readonly<Record<JumpPose, number>>
  readonly groundCombatPivots?: Readonly<Record<GroundCombatPose, number>>
  /** Travel of the planted boot during the high kick, relative to idle sprite width. */
  readonly kickSupportShift?: number
  readonly reactionPivots?: Readonly<Record<ReactionPose, number>>
  readonly specialPoses?: readonly SignaturePose[]
  readonly grabbedPose?: SignaturePose
  readonly poseRotation?: Readonly<Partial<Record<MovePose, number>>>
  readonly spark: string
  readonly throwStyle: 'shoulder' | 'heave' | 'hip' | 'slam' | 'redirect' | 'spin'

  readonly moves: Readonly<Record<NormalMoveId, ContactMove>>
  readonly abilities: readonly AbilityDefinition[]
  readonly combos: readonly ComboDefinition[]
  readonly reviveHealth?: number
  readonly barVariants?: readonly BarVariant[]
  readonly provocativeCostume?: boolean
  readonly alternateFinishers?: readonly FinisherDefinition[]
  readonly finisher: FinisherDefinition
}
