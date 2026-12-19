/**
 * Graded English word packs for CORTEX: Last Light.
 * Organized by length and hand span so warheads teach real letter patterns
 * instead of falling back to random strings.
 */

export const WORDS_2: readonly string[] = (
  'an as at be by do go he hi if in is it me my no of oh on or so to up us we ' +
  'ad ah am ax ed el em en er ex ha ho id la lo ma mu nu ok op ow ox pa pi re ta ti un ya yo'
).split(' ');

export const WORDS_3: readonly string[] = (
  'the and for are but not you all can had her was one our out day get has him his ' +
  'how man new now old see two way who boy did its let put say she too use add ask ' +
  'big end far few got job lot map net red set sit tip top war yes age air ate bad ' +
  'bag bed bit box bus buy car cat cup cut dog dry ear eat egg eye fan fit fly fun ' +
  'gas hat hit hot ice key kid law leg low mix nap oil pen pet pig pot raw run sea ' +
  'sky sun tax tea toy try van web wet win act aim arc arm art ash bay bow cab cap ' +
  'cog cop cot cry dew dim dot due ear ego elm era eve fab fed fig fin fir fog fox ' +
  'fur gap gel gem gin gym ham hay hen hex hip hop hug ink ion ivy jam jar jaw jet ' +
  'jog joy jug kit lab lap lid lip log mad mat mob mud nag nip nod nut oar oat odd ' +
  'ore owl pad pan pat paw pea peg pew pie pin pit pod pop pro pub rag ram ran rat ' +
  'ray rib rid rig rim rip rob rod rot row rub rug sad sap sat saw say sew shy sip ' +
  'sir six ski sly sob sod son sow soy spa spy sub sum tab tag tan tap tar tat ten ' +
  'tie tin toe ton tow tub tug urn vat vet vex via vow wad wag wax wig wit woe wok ' +
  'won woo yak yam yap yaw yen yep yew zap zen zip zoo'
).split(' ');

export const WORDS_4: readonly string[] = (
  'able acid aged also area army away baby back ball band bank base bath bear beat ' +
  'been beer bell belt best bill bird blow blue boat body bomb bond bone book boom ' +
  'born boss both bowl bulk burn bush busy call calm came camp card care case cash ' +
  'cast cell chat chip city club coal coat code cold come cook cool cope copy core ' +
  'cost crew crop dark data date dawn days dead deal dear debt deep deny desk dial ' +
  'diet dirt disc disk does done door dose down draw drop drug dual duke dust duty ' +
  'each earn ease east easy edge else even ever evil exit face fact fail fair fall ' +
  'farm fast fate fear feed feel feet fell felt file fill film find fine fire firm ' +
  'fish five flat flow food foot ford form fort four free from fuel full fund gain ' +
  'game gate gave gear gene gift girl give glad goal goes gold golf gone good gray ' +
  'grew grey grow gulf hair half hall hand hang hard harm hate have head hear heat ' +
  'held hell help here hero high hill hire hold hole holy home hope host hour huge ' +
  'hung hunt hurt idea inch into iron item jack jane jean john join jump jury just ' +
  'keen keep kept kick kill kind king knee knew know lack lady laid lake land lane ' +
  'last late lead left less life lift like line link list live load loan lock logo ' +
  'long look lord lose loss lost love luck made mail main make male many mark mass ' +
  'matt meal mean meat meet menu mere mile milk mill mind mine miss mode mood moon ' +
  'more most move much must name navy near neck need news next nice nine none noon ' +
  'norm nose note okay once only onto open oral over pace pack page paid pain pair ' +
  'palm park part pass past path peak pick pink pipe plan play plot plug plus poll ' +
  'pool poor port post pull pure push race rail rain rank rare rate read real rear ' +
  'rely rent rest rice rich ride ring rise risk road rock role roll roof room root ' +
  'rose rule rush safe said sake sale salt same sand save seat seed seek seem seen ' +
  'self sell send sent sept ship shop shot show shut sick side sign site size skin ' +
  'slip slow snow soft soil sold sole some song soon sort soul spot star stay step ' +
  'stop such suit sure take tale talk tall tank tape task team tech tell tend term ' +
  'test text than that them then they thin this thus till time tiny told toll tone ' +
  'took tool tour town tree trip true tune turn twin type unit upon used user vary ' +
  'vast very vice view vote wage wait wake walk wall want ward warm wash wave ways ' +
  'weak wear week well went were west what when whom wide wife wild will wind wine ' +
  'wing wire wise wish with wood word wore work yard yeah year your zero zone'
).split(' ');

export const WORDS_BY_LEN: Record<number, readonly string[]> = {
  2: WORDS_2,
  3: WORDS_3,
  4: WORDS_4,
};

/** Common English same-hand and balanced syllables / n-grams for graceful fallback */
export const COMMON_BIGRAMS: readonly string[] = (
  'th he in er an re on at en nd ti es or te of ed is it al ar st to nt ng se ha as ou io le ve co me de hi ri ro ic ne ea ra ce li ch ll be ma si om ur'
).split(' ');

/** Dramatic two-hand Mothership words */
export const MOTHERSHIP_WORDS: readonly string[] = (
  'flight airship skyward starlight firelight stalwart outrider lighthouse shipwright ' +
  'daughter keyboard symphony mothership blackout backbone thunderbolt quicksilver ' +
  'avalanche breakpoint catapult daylight earthwork firestorm guardrail headwind ' +
  'ironclad keystone landmark midnight nightfall overdrive pathfinder quickstep ' +
  'raindrop satellite telescope underdog vanguard windmill yearling'
).split(' ');
