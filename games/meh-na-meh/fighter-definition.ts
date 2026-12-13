export type AttackButton = 'highPunch' | 'lowPunch' | 'highKick' | 'lowKick'
export type DirectionCommand = 'forward' | 'back' | 'down'
export type MoveCommand = AttackButton | DirectionCommand
export type ComboCommand = AttackButton | 'headbutt'
export type NormalMoveId =
  | AttackButton | 'upper' | 'crouchPunch' | 'knee' | 'crouchKick' | 'trip'
  | 'airPunch' | 'airKick' | 'flipPunch' | 'flipKick'

export type SignaturePose =
  | 'hiccup-ready' | 'hiccup-gasp' | 'hiccup-out' | 'hiccup-recoil'
  | 'serpent-guide' | 'serpent-lift' | 'serpent-toss'
  | 'serpent-pull' | 'serpent-backswing' | 'serpent-roll' | 'soaked' | 'swamp-melt' | 'swamp-pool'
  | 'anchor' | 'verdict' | 'scruff' | 'shoulder' | 'stone' | 'clipboard'
  | 'blink' | 'microphone'
  | 'rage-shout' | 'rage-idle' | 'rage-guard' | 'rage-jab' | 'rage-body-punch' | 'rage-kick' | 'rage-low-kick'
  | 'headbutt-windup' | 'headbutt' | 'headbutt-recover'
  | 'low-grip-back-right' | 'low-grip-back-left' | 'low-grip-held' | 'low-grip-shaken'
  | 'spit-up' | 'swamp-dive' | 'swamp-grab' | 'swamp-stomp'
  | 'swamp-plant' | 'swamp-rebound'
  | 'katana-reach' | 'katana-draw' | 'katana-load' | 'katana-release' | 'katana-raise' | 'katana-cut'
  | 'katana-swing' | 'katana-chop'
export type MovePose =
  | SignaturePose | 'jab' | 'kick' | 'cast' | 'hook' | 'upper' | 'sweep' | 'trip'
  | 'drive' | 'hiccup' | 'reek' | 'summon' | 'ouroboros' | 'wet-ritual' | 'grabLow' | 'katana-throw' | 'katana-slash'
  | 'body-punch' | 'low-kick' | 'crouch-punch' | 'crouch-knee' | 'crouch-kick' | 'throw-grab'

type AttackLevel = 'high' | 'mid' | 'low' | 'overhead'
type ImpactVisual = 'mire' | 'verdict' | 'scruff' | 'shag' | 'shoulder' | 'rule' | 'clipboard' | 'feedback' | 'microphone'
  | 'hiccup' | 'serpent' | 'katana' | 'thread-trip' | 'swamp-spit'
export type AssistAction = 'swipe' | 'dash' | 'leap' | 'roll'
export type ReachLimb = 'arm' | 'leg'

interface MoveTiming {
  readonly pose: MovePose
  readonly startup: number
  readonly active: number
  readonly recovery: number
}

interface HitDamage {
  readonly damage: number
  readonly force: number
  readonly level?: AttackLevel
  readonly chip?: number
  readonly visual?: ImpactVisual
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
  readonly swampDive?: boolean
  readonly swampFollowUp?: boolean
  readonly uppercut?: boolean
}

interface ProjectileMove extends MoveTiming, HitDamage {
  readonly projectile: number
  readonly projectileHeight: number
  readonly projectileRange?: number
  readonly projectileBand?: number
  readonly projectileToEdge?: boolean
  readonly lob?: { readonly riseSpeed: number; readonly gravity: number }
  readonly hitsProne?: boolean
  readonly charge?: { readonly max: number; readonly damage: number; readonly projectile: number;
    readonly lob: { readonly riseSpeed: number; readonly gravity: number } }
}

type SpawnMove = MoveTiming & (
  | { readonly spawn: 'cloud' | 'hiccup' | 'summon' | 'ouroboros' | 'wetBrood' | 'wetAnchor' | 'anchor' | 'arthur' | 'portal' }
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
}

export type FinisherAnimation = 'hiccup' | 'serpent' | 'thread' | 'scruff' | 'protocol' | 'broadcast'
type FinisherSound =
  | 'hiccup' | 'hiccupLow' | 'fall' | 'serpent' | 'serpentFire' | 'anchor' | 'catleap'
  | 'catswipe' | 'shag' | 'launcher' | 'lock' | 'stone' | 'rift' | 'verdict' | 'blink' | 'stageFeedback'

export interface FinisherDefinition {
  readonly name: string
  readonly description: string
  readonly input: readonly MoveCommand[]
  readonly duration: number
  readonly beats: readonly (readonly [progress: number, sound: FinisherSound])[]
  readonly animation: FinisherAnimation
}

export interface FighterDefinition {
  readonly id: string
  readonly name: string
  readonly line: string
  readonly lore: string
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
  readonly maxHealth?: number
  readonly specialPoses?: readonly SignaturePose[]
  readonly grabbedPose?: SignaturePose
  readonly poseRotation?: Readonly<Partial<Record<MovePose, number>>>
  readonly spark: string
  readonly throwStyle: 'shoulder' | 'heave' | 'hip' | 'slam' | 'redirect' | 'spin'

  readonly moves: Readonly<Record<NormalMoveId, ContactMove>>
  readonly abilities: readonly AbilityDefinition[]
  readonly combos: readonly ComboDefinition[]
  readonly reviveHealth?: number
  readonly finisher: FinisherDefinition
}
