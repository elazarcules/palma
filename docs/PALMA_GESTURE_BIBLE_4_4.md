# Palma Gesture Bible — 4.4 / Proposed expansion

23 December 2026 · Product/design specification, not a runtime release.
Baseline: user-approved Motion 4.3 lab; 15 existing gesture IDs. The following 45 additional entries are proposed, not implemented or visually accepted. Preserve the existing engine and artwork as a regression baseline. No production integration, merge, or deploy in this change.

## 1. Character and visual grammar
Palma is a palm tree that acts like hands: professional, welcoming, intelligent, lightly playful. Not a human mascot or filled hand illustration. The canonical mark is packages/design-system/mark-24.svg; exactly restore its original five rounded lines and width at rest and completion. Four fingers share a knuckle region; the thumb is lower and independently placed. Maintain finger ordering, useful negative space and coordinated curl. The 4.3 outline alternative may intentionally separate paths when a readable silhouette requires it; no accidental discontinuities. Split into two hands through emerging connected paths, with separate wrists and deliberate contact; recombine through shared geometry. Prayer/thanks is upright with fingers pointing up; a heart closes top and bottom; a bow is a separate gesture.
 
## 2. Research translated to design (not validation of our library)
- AnimSchool, Hand Posing 101: group fingers, avoid generic parallel poses, use finger arcs and meaningful silhouette. https://blog.animschool.edu/2018/07/17/hand-posing-101/
- Animation Mentor, Nathaniel Seymour: act/reference, wrist-led arcs, staggered secondary motion, asymmetry except when the meaning needs symmetry. https://www.animationmentor.com/blog/tutorial-how-to-animate-hand-gestures/
- Laban/Bartenieff: describe Body, Effort, Space, Shape and phrasing; use weight (light/strong), time (sudden/sustained), space (direct/indirect), flow (bound/free) as separate motion parameters. https://labaninstitute.org/about-lims/ ; https://www.laban-eurolab.org/lbms/
- American Ballet Theatre, port de bras: flowing transitions through rounded arm positions, graceful hands; translate to an uninterrupted trunk/wrist line and coordinated tips. https://www.abt.org/explore%20/learn/ballet-dictionary/
- Bharatanatyam: single- and double-handed hastas provide a study of hand articulation, pairing and composition. Meanings are culturally/contextually specific; do not relabel sacred gestures as generic feedback or claim authenticity. https://abhinayaperformingarts.wordpress.com/2017/04/01/hastas-hand-gestures/
- Gesture studies: distinguish pointing, depiction, metaphor, rhythmic beats and culturally conventional emblems; classify geometry separately from semantic intent. https://pmc.ncbi.nlm.nih.gov/articles/PMC4721265/ ; https://doi.org/10.1093/9780198951377.003.0003
- Hostetter (2011), meta-analysis of 63 samples: gesture moderately improved comprehension alongside speech; not evidence that Palma animations improve UI. https://pubmed.ncbi.nlm.nih.gov/21355631/
- Emily Post: consideration, respect and honesty underpin etiquette; manners vary across cultures. Avoid excessive gesturing and accusatory pointing. https://emilypost.com/advice/the-principles-of-etiquette ; https://emilypost.com/advice/good-conversation-the-basics-video
- Tex Avery-inspired contrast, anticipation, squash/stretch, sudden action, hold and return are creative direction established for Palma, not a mandate for every screen.
- WCAG 2.3.3 (AAA) interaction animation: optional motion can be disabled. https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions

## 3. Catalogue structure
Stable lowercase kebab-case IDs for additions; keep all existing IDs exactly as exported by gestures-43.mjs (including fingerheart, thumbs, you). A semantic alias is not a new animation. A variation shares a geometry family but may have a different timing/trajectory; count entries as clips, not 60 unique hand poses. Every entry has family, hand count, semantic role, motion prescription, context, tier, risk and status. Tier A = next implementation candidate, B = subsequent expansion, C = expressive lab / DM only until reviewed. Risk L/M/H = design estimate, not universal interpretation. H never auto-plays. All proposed entries require acceptance. Directions are physical, not mirrored automatically in RTL.

### Existing 15 — implemented in 4.3 lab
| ID | Meaning | Context / constraint |
|---|---|---|
| thanks | תודה / upright joined palms | gratitude, not religious assertion |
| heart | לב / two hands | DM, warm welcome |
| thumbs | אהבתי | feedback or DM; cultural review |
| strong | כוח | celebration, optional |
| wave | שלום | first arrival |
| raised | יד מורמת | explicit pause, not denial alone |
| fingerheart | לב באצבעות | DM, opt-in |
| victory | וי | celebration; palm orientation matters |
| left | שמאלה | physical direction |
| right | ימינה | physical direction |
| up | למעלה | physical direction |
| call | נדבר | DM, never fake call state |
| handshake | לחיצת יד | invitation accepted only if confirmed; not legal assent |
| clap | מחיאות כפיים | confirmed milestone or DM |
| you | אתה | opt-in DM only; no accusatory UI |

### A. Social and courtesy — 8 additions
| ID | Hebrew / meaning | Hands | Acting / peak | Surface | Tier/risk |
|---|---|---:|---|---|---|
| soft-wave | שלום עדין | 1 | small wrist sweep, grouped fingers | return welcome | A/L |
| grand-wave | שלום נלהב | 1 | stretch, two broad sweeps, settle | first-time opt-in welcome | B/L |
| farewell | להתראות | 1 | outward sweep then relaxed curl | explicit exit, never delay logout | A/L |
| welcome-in | ברוך הבא | 1 | palm up, open invitation arc | onboarding | A/M |
| double-welcome | ברוכים הבאים | 2 | rounded opening, palms present space | new workspace | B/L |
| hand-to-heart | הערכה | 1 | inward curved palm to implied chest | gratitude / DM | B/M |
| courtesy-bow | קידה | 1 | trunk inclines, fingers together, rise | formal courtesy, separate from thanks | B/M |
| excuse-me | סליחה רגע | 1 | small raise, relaxed thumb, brief hold | attention request / DM | B/M |

### B. Guidance and spatial interaction — 8 additions
| ID | Hebrew / meaning | Hands | Acting / peak | Surface | Tier/risk |
|---|---|---:|---|---|---|
| down | למטה | 1 | index downward, other digits curled | guided navigation | A/L |
| present | הנה | 1 | palm-up offer, fingers grouped, wrist sweeps | empty state / guidance | A/L |
| double-present | להציג | 2 | hands frame area without occluding | onboarding | B/L |
| beckon | בואו | 1 | inward curl and release | explicit guidance; culture review | C/H |
| reveal | לפנות מקום | 1 | open palm sweeps sideways | tutorial for panel | A/L |
| select | זה | 1 | index aims then controlled tap in air | guided choice, not automatic selection | B/M |
| expand | להרחיב | 2 | mirrored outward stretch, fingers relax | layout tutorial | A/L |
| gather | לכנס | 2 | inward scoop then settle | organization tutorial | A/L |

### C. Feedback, timing and counting — 8 additions
| ID | Hebrew / meaning | Hands | Acting / peak | Surface | Tier/risk |
|---|---|---:|---|---|---|
| okay | מדויק / OK | 1 | thumb/index ring, remaining three relaxed | opt-in reactions only | C/H |
| snap | נקישה | 1 | thumb/middle contact and recoil | explicit playful reaction | C/M |
| hold | רגע | 1 | vertical palm, slow brake, no repeated shake | optional waiting cue, text required | A/L |
| retry | נסו שוב | 1 | wrist traces a short arc and reopens | recoverable failure, user initiated | A/L |
| relief | הקלה | 1 | clenched to relaxed palm, long release | confirmed task completion | A/L |
| count-three | שלוש | 1 | three fingers extend, no ambiguous offensive transition | tutorial step; numeric text | B/M |
| count-four | ארבע | 1 | four fingers open, thumb tucked | tutorial step; numeric text | B/M |
| celebrate | חגיגה | 2 | squash, paired upward stretch, brief hold | confirmed major milestone | A/L |

### D. Collaboration and professional relations — 8 additions
| ID | Hebrew / meaning | Hands | Acting / peak | Surface | Tier/risk |
|---|---|---:|---|---|---|
| high-five | כיף | 2 | palms approach, single contact, recoil | collaboration celebration / DM | A/L |
| fist-bump | אגרוף ידידותי | 2 | two compact fists touch softly | opt-in DM, never confrontational | B/M |
| pass | למסור | 2 | one hand extends, other cups, transfer | confirmed share / tutorial | A/L |
| receive | לקבל | 2 | receiving hand scoops then closes softly | confirmed receipt | A/L |
| link | לחבר | 2 | curved index/thumb hooks meet | confirmed connection, not legal signature | A/L |
| build | לבנות יחד | 2 | supporting palm plus shaping palm | workspace creation after success | A/L |
| shield | להגן | 2 | hands form protective arch | privacy explanation only; not proof of security | A/L |
| support | לתמוך | 2 | cupped hand supports open second palm | help / assistance | A/L |

### E. Emotion and recovery — 7 additions
| ID | Hebrew / meaning | Hands | Acting / peak | Surface | Tier/risk |
|---|---|---:|---|---|---|
| search | לחפש | 1 | fingers group into visor; two directional scans | 404 only, optional motion | A/L |
| shrug | לא מצאנו | 2 | palms up, modest outward lift | noncritical empty state | A/M |
| concern | תשומת לב | 1 | slight inward curl, still hold | low-risk notice only | B/M |
| apology | מצטערים | 1 | hand-to-chest, small dip, release | noncritical failure; text explicit | B/M |
| encourage | אפשר להמשיך | 1 | palm up rises then relaxes | onboarding, not legal advice | B/L |
| settle | שקט | 2 | palms gently lower and pause | optional calm state, no claim data is safe | A/L |
| listen | מקשיבים | 1 | relaxed cupped hand turns toward implied speaker | opt-in DM; no microphone-state claim | C/M |

### F. Choreographic/abstract — 6 additions
These use dance principles, not a claim to reproduce classical sign or ritual meanings.
| ID | Hebrew / meaning | Hands | Acting / peak | Surface | Tier/risk |
|---|---|---:|---|---|---|
| bloom | פריחה | 2 | palms open from central bud, staged finger spread | celebratory brand moment | A/L |
| bud | ניצן | 2 | fingertips gather upward, controlled opening | expressive brand lab | B/L |
| wings | כנפיים | 2 | symmetrical opening into rounded lateral arcs | expressive reaction | B/L |
| conduct | ניצוח | 1 | prepare, downbeat, soft release | optional rhythm demo, not loading progress | C/M |
| balance | איזון | 2 | complementary palm heights, settle together | comparison tutorial, not justice verdict | B/L |
| ripple | גל | 1 | sequential flex from wrist to tips | expressive lab/DM | C/L |

Total: 15 implemented + 45 proposed = 60 clips. Tier A shortlist: 24 (soft-wave, farewell, welcome-in, down, present, reveal, expand, gather, hold, retry, relief, celebrate, high-five, pass, receive, link, build, shield, support, search, shrug, settle, bloom; plus double-welcome promoted as the final A candidate). Promote double-welcome from B to A for implementation planning. No current claim of visual approval for additions.

## 4. Motion specification
Separate hand pose, action path, timing, meaning, render style. Each clip: canonical rest → preparation → articulation/split → action → readable hold → recovery → exact canonical rest. Keyframes at 24fps for authoring; deterministic evaluation at display refresh. Stagger digit motion initially 15–40ms within group, with thumb independent; tune by gesture, not rigid delay. Use differing curves for anticipation, snap, follow-through, hold; no gratuitous oscillation. Suggested durations: micro 0.6–1.0s, social 1.2–2.0s, dual-hand 1.8–2.6s, lab choreography up to 3s. Start with hold 250–450ms; do not delay actions. Bounds, collision, contact, direction and topology checked across intermediates; intentional contact only. Avoid any intermediate unintended middle-finger-only pose. For split use a single underlying geometry state until branching; paths may coincide or grow from a shared root, never pop in. For heart verify both contact points; for applause verify actual palms contact; for pass/receive show source and destination in correct order.

Suggested record: id, family, status, variants, semanticIntent, hands, poseIds, timing, effort {weight,time,space,flow}, contactPairs, allowedSurfaces, risk, mirrorPolicy, materialPreset, reducedMotionFallback, accessibleLabel, durationMs. No UI state inferred from gesture. Existing API compatibility; optional new registry, pose authoring, evaluator, controller, renderer; no external runtime required.

## 5. Material and accessibility
4.3 approved look is the reference. Keep rounded vector strokes, mint gradient, restrained rim light, soft local glow and ground light on large dedicated brand surfaces. Day uses darker greens, limited ambient shadow; night true black uses brighter mint. Small (32/48px) uses fewer layers, sufficient contrast and strong silhouette; avoid tiny highlights, floor effects and glow that obscures tips. Routine professional screens use Flat/Satin; Luminous opt-in or special celebratory events only. Respect OS reduced-motion plus Palma preference; immediate static canonical mark with equivalent text/status; no sound/haptic automatically, no infinite loops. Pause/cancel on hidden or protected, no replay on rerender; one-shot on meaningful event, one active clip per surface. Static 404/error fallback independent of JS. Motion never blocks task or focus, never communicates by color alone.

## 6. Context matrix
| Surface | Allowed candidates | Avoid |
|---|---|---|
| hi.palma | wave, soft-wave, welcome-in, double-welcome | repetitive welcome; gating login |
| onboarding | present, down, reveal, expand, gather, encourage | pointing at user; automatic actions |
| DM / reaction picker | user-selected full reviewed catalogue | auto-send, unsolicited animations, culturally risky default |
| successful share/invitation | handshake, link, pass, receive, build | showing success before verified result; legal assent implication |
| task completion | relief, thumbs, clap, celebrate | legal-deadline or filing assurance without verification |
| 404 | search; optional shrug | jokes if data loss suspected |
| 400/422 | present or static; explicit field errors | blame/pointing at person |
| 401/403 | static mark + next action | stop gesture as sole access signal |
| 408/429/502/503/504/offline | static status, optional hold/retry if harmless | false progress, repeated motion, false retry safety |
| 409/412, unknown save state, 500 | static + recovery steps | celebration, reassurance, implied saved data |
| privacy/security/critical legal events | static mark and factual status | comic gestures, glow, false safety assurance |
| watch/small widgets | static or brief explicit optional motion | large transforms, distracting glow |

## 7. Quality gates / review
For each addition: capture or study human reference; 3–10 monochrome thumbnail alternatives, select pose; stepped blocking; timing/spacing; interpolation; contact review; material polish; compare to approved board; inspect at 32/48/96/160px, day/night, RTL/LTR, slow and real time. Test endpoint equality and width, finite coordinates, within viewbox including effects, continuity, tip spacing, expected contact and no unintended intersections, cancellation/reduced motion, event dedup, mobile and desktop, screen reader semantics. Record clips and review status separately. Test with target users without labels first, then in context; proposed gate ≥85% correct intended meaning on core gestures (define acceptable synonyms; record sample size, confusion matrix and uncertainty; not scientific standard). Require no offensive interpretation in exploratory review; culture-specific validation where necessary. No auto-deployment. A passing geometry test does not prove a gesture is understood. Human recognition, physical-device performance and final visual acceptance pending.

## 8. Delivery
1. Freeze 4.3 as baseline; add registry and lab filters (category, single/dual, risk, status, material, size, side-by-side).
2. Build six high-value first clips: welcome-in, present, search, high-five, pass, bloom. Use human reference and contact sheet before animation. Then remaining A candidates.
3. Add B, C after visual review; keep risky emblems opt-in. Wire only approved clips to semantic states; error fallback independent; verify actual product and CI.
4. Review and merge separately only with explicit acceptance. No changes to current UI or production state in this specification.
