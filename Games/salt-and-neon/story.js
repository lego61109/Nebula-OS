// SALT & NEON — Season One: "The Long Way Out"
// An original interactive drama. All characters, places and events are fictional.
//
// Beat types:
//   say(who, text)            dialogue line
//   nar(text)                 narration
//   C(time, [opts], {big})    timed choice. opt = [text, fx, beats?, setFlag?, cond?]
//   Q({...})                  quick-time event
//   P({...})                  puzzle
//   IF(fn, then, else)        branch on state
//   FX(fx, note?)             change flags directly
//   SET(flag)                 set a story flag
//   POV('WADE'|'MARISOL')     switch point of view
// fx keys: T=TRUST, H=HEAT, L=LOYALTY, F=FREEDOM

export const say = (who, text) => ({ t: 'say', who, text });
export const nar = text => ({ t: 'nar', text });
export const C = (time, opts, extra = {}) => ({ t: 'choice', time, opts: opts.map(o => Array.isArray(o) ? { text: o[0], fx: o[1] || {}, beats: o[2] || [], set: o[3], cond: o[4], note: o[5] } : o), ...extra });
export const Q = q => ({ t: 'qte', ...q });
export const P = p => ({ t: 'puzzle', ...p });
export const IF = (cond, then, els = []) => ({ t: 'if', cond, then, els });
export const FX = (fx, note) => ({ t: 'fx', fx, note });
export const SET = (flag, val = true) => ({ t: 'set', flag, val });
export const POV = who => ({ t: 'pov', who });
const has = f => s => !!s.story[f];

export const CAST = {
  WADE:      { name: 'Wade',        col: '#ff8a3d', skin: '#c48a64', hair: '#2b1a10', style: 'crop',  top: '#23404f', extra: ['stubble'] },
  MARISOL:   { name: 'Marisol',     col: '#ff2e88', skin: '#b77854', hair: '#170c0a', style: 'long',  top: '#f1e3c8', extra: ['hoops'] },
  BENNY:     { name: 'Benny',       col: '#2ad1c9', skin: '#e0b08f', hair: '#8a5a2b', style: 'messy', top: '#7b3f2b', extra: ['cap'] },
  INES:      { name: 'Inés',        col: '#ffc53d', skin: '#8d5a3b', hair: '#3a1f14', style: 'curls', top: '#2c2f6b', extra: ['hoops'] },
  DUTCH:     { name: 'Dutch',       col: '#7fb2ff', skin: '#d9a07e', hair: '#d8d1c4', style: 'slick', top: '#3c3c3c', extra: ['beard'] },
  CALLA:     { name: 'Señora Calla',col: '#e0344a', skin: '#c99272', hair: '#0f0a0a', style: 'bun',   top: '#5a0f1c', extra: ['pearls'] },
  AUGUSTIN:  { name: 'Augustin Valcourt', col: '#e9e4d8', skin: '#d3a585', hair: '#cfcac0', style: 'slick', top: '#f4f1ea', extra: ['tie'] },
  LYLE:      { name: 'Lyle',        col: '#d9b04a', skin: '#e6bd9c', hair: '#5a4b2f', style: 'bald',  top: '#6b6b3a', extra: ['glasses'] },
  PRUITT:    { name: 'Doc Pruitt',  col: '#b9f2e3', skin: '#efcdb4', hair: '#9b9b9b', style: 'crop',  top: '#e8eef0', extra: ['glasses'] },
  HALE:      { name: 'Agent Hale',  col: '#8aa0ff', skin: '#6e4b36', hair: '#141414', style: 'crop',  top: '#1c2340', extra: ['tie'] },
  POCKET:    { name: 'Pocket',      col: '#fff05a', skin: '#a66d4a', hair: '#1b120c', style: 'messy', top: '#e2552d', extra: ['cap'] },
  COUNSELOR: { name: 'Counselor Ames', col: '#b8b8c8', skin: '#e2c0a4', hair: '#6c5848', style: 'bun', top: '#5d6470', extra: ['glasses'] },
  SALLOW:    { name: 'Rook Sallow', col: '#a7b45a', skin: '#caa07a', hair: '#3b2e1a', style: 'mohawk', top: '#3f4426', extra: ['scar'] },
  DEALER:    { name: 'Dealer',      col: '#c79bff', skin: '#9c6a4c', hair: '#101010', style: 'slick', top: '#191919', extra: ['tie'] },
  REALTOR:   { name: 'Gwen Marsh',  col: '#ffd0e0', skin: '#efc6aa', hair: '#e8c25a', style: 'long',  top: '#f7a1c0', extra: ['pearls'] },
  SCOUT:     { name: 'Valcourt Scout', col: '#ff9e9e', skin: '#7a4a30', hair: '#0d0d0d', style: 'braids', top: '#272727', extra: [] },
  TEO:       { name: 'Teo Brandt',  col: '#9ef0ff', skin: '#e8c7ad', hair: '#3c2a1c', style: 'crop',  top: '#cfd8dc', extra: ['glasses', 'tie'] },
  RAMON:     { name: 'Ramón',       col: '#ffb86b', skin: '#8f5d3e', hair: '#1a1210', style: 'crop',  top: '#ffffff', extra: ['beard'] },
  GUARD:     { name: 'Guard',       col: '#9a9a9a', skin: '#b78869', hair: '#111', style: 'bald', top: '#111', extra: [] },
};

export const PROTAGS = ['WADE', 'MARISOL'];

// ---------------------------------------------------------------- EPISODES

export const EPISODES = [
// ================================================================ EP 0
{
  title: 'Release Date',
  recap: ['Gulf Verde. A state of sawgrass, salt water and neon.', 'Marisol Reyes has served four years.', 'Wade Castell has spent them running cargo through the swamp, waiting.'],
  preview: ['Wade owes Benny a rescue.', 'Marisol\'s release date is set.', 'And someone is watching the marina.'],
  scenes: [
  { loc: 'Gulf Verde Women\'s Correctional — Interview Room 4', bg: 'prison', mood: 'calm', pov: 'MARISOL', beats: [
    nar('Fluorescent light hums. A form slides across a steel table.'),
    say('COUNSELOR', 'Marisol. Before we talk release, I need to hear a plan. Not a wish. A plan.'),
    C(6, [
      ['"I have a sister in Port Solano. A job at her salon. A way out."', { F: 1 }],
      ['"I have Wade."', { T: 1 }, [say('COUNSELOR', 'Wade Castell. That name keeps coming up in your file.')]],
      ['"I have nothing. That\'s the honest answer."', {}, [say('COUNSELOR', '…That\'s the first true thing anyone\'s said to me today.')], 'honest_with_counselor'],
    ]),
    say('COUNSELOR', 'Parole board meets Thursday. Whatever you\'re walking out to — make sure it\'s not walking you back in here.'),
    nar('Marisol doesn\'t blink. The counselor writes something down and underlines it twice.'),
  ]},
  { loc: 'The Sawgrass — 2:14 AM', bg: 'swamp_night', mood: 'tense', pov: 'WADE', beats: [
    nar('A flat-bottom boat cuts through black water. No lights. Just the motor and the frogs.'),
    say('BENNY', '(radio) Wade, the Sallow brothers are sweeping the channel. Kill it. Kill everything.'),
    Q({ prompt: 'CUT THE ENGINE', keys: ['E'], time: 2.4,
      ok: [nar('The motor dies. The boat drifts. A searchlight slides across the reeds — a foot from the hull — and moves on.')],
      fail: [nar('The motor coughs once too loud. The searchlight snaps back, lingers… then the Sallows move on. They\'ll remember the sound.')] }),
    say('BENNY', '(radio) …You still breathing?'),
    say('WADE', 'Barely. Where\'s the drop?'),
  ]},
  { loc: 'Hidden Inlet — 2:40 AM', bg: 'inlet_night', mood: 'calm', pov: 'WADE', beats: [
    nar('Wade pries the crate open. Sealed medical cases, stamped with three symbols. And on top, wrapped in a towel: a child\'s tin rocket ship.'),
    say('WADE', 'Benny. Why is there a toy in my crate?'),
    say('BENNY', '(radio) Ain\'t my manifest, man. Just match the cases to the drops before sunrise.'),
    P({ kind: 'match', title: 'Cargo manifest', hint: 'Match each case symbol to the drop it belongs to.',
      left: ['✚ Red cross', '⚓ Anchor', '☾ Crescent'], right: ['Marina, slip 9', 'Night clinic on Route 27', 'Moonrise Motel'],
      answer: [1, 0, 2] }),
    nar('Wade turns the rocket over. It\'s heavier than tin should be.'),
    C(5, [
      ['Keep the rocket. "Some kid\'s going to want this back."', { T: 1 }, [], 'kept_rocket'],
      ['Toss it overboard. "No extra weight."', { H: 1 }, [nar('It hits the water with a heavy plunk and is gone.')], 'dumped_rocket'],
      ['Give it to Benny. "Call it interest on what you owe me."', { L: 1 }, [say('BENNY', '(radio) Aw, man. My niece is gonna lose her mind.')], 'gave_rocket_benny'],
    ]),
  ]},
  { loc: 'Saltmarsh Channel — 3:55 AM', bg: 'channel_night', mood: 'action', pov: 'WADE', beats: [
    nar('A speedboat roars out of the dark and cuts across the bow. Rook Sallow stands up in it, rifle on his hip.'),
    say('SALLOW', 'Wrong channel, fisherman.'),
    Q({ prompt: 'SWERVE — THEN FIRE THE FLARE', keys: ['A', 'F'], time: 3.2,
      ok: [nar('Wade throws the wheel. The flare arcs into the Sallows\' boat and the whole channel goes pink.'), FX({ H: -1 }, 'Clean getaway.')],
      fail: [nar('The hulls slam together. Wade fires the flare blind. They get clear — barely — and Rook gets a good look at his face.')] }),
    nar('One of the medical cases slides off the deck and sinks into the channel.'),
  ]},
  { loc: 'Wade\'s place, Hollow Key — Dawn', bg: 'shack_dawn', mood: 'sad', pov: 'WADE', beats: [
    nar('Wade sits on the step with one case short and the sun coming up pink over the mangroves. His phone buzzes.'),
    say('MARISOL', '(text) They\'re letting me out. Don\'t make me regret it.'),
    C(6, [
      ['"I\'ll be there. No matter what."', { T: 1 }],
      ['"I\'ll be there. But we do this my way."', { F: -1, H: 1 }],
      ['"Don\'t count on me yet."', { T: -1 }],
    ]),
  ]},
  ]
},
// ================================================================ EP 1
{
  title: 'Gone to Water',
  recap: ['Marisol made parole.', 'Wade lost a medical case — and the Sallow brothers saw his face.', 'Now Benny has stopped answering.'],
  preview: ['Marisol comes home.', 'Wade\'s place isn\'t the home she remembers.', 'And Benny goes missing — for real this time.'],
  scenes: [
  { loc: 'Flooded fishing camp, the Sawgrass', bg: 'swamp_day', mood: 'action', pov: 'WADE', beats: [
    nar('The Sallows left Benny tied to a post in a fishing shack, water up to his chest and rising.'),
    say('BENNY', 'You came. I knew you\'d come. I mean I hoped. Mostly hoped.'),
    C(5, [
      ['"I don\'t leave people behind."', { L: 1 }],
      ['"You owe me. Big."', { L: 1, T: -1 }],
      ['"Shut up and hold your breath."', {}],
    ]),
    Q({ prompt: 'HAUL BENNY UP', mash: 'SPACE', count: 10, time: 4,
      ok: [nar('Rope burns. Benny comes free and tumbles into the boat as the shack folds into the water behind him.')],
      fail: [nar('The rope snaps the wrong way — Wade dives, drags Benny out by the collar. Loud. Messy. Somebody heard.')] }),
  ]},
  { loc: 'Wade\'s garage', bg: 'garage', mood: 'calm', pov: 'WADE', beats: [
    say('BENNY', 'Marisol gets out tomorrow and you\'re carrying one pistol and a bad attitude. Gear up.'),
    P({ kind: 'pick', n: 2, title: 'Loadout', hint: 'Pick two. You\'ll find out later what you should have brought.',
      items: [
        { label: 'Police scanner', desc: 'Hear them before they see you.', set: 'scanner' },
        { label: 'Crowbar', desc: 'Doors are suggestions.', set: 'crowbar' },
        { label: 'Burner phone', desc: 'Calls nobody can trace back to Benny.', set: 'burner', fx: { L: 1 } },
        { label: 'Extra ammo', desc: 'For when the plan stops working.', set: 'ammo', fx: { H: 1 } },
      ] }),
  ]},
  { loc: 'Hollow Key Marina — Afternoon', bg: 'marina_day', mood: 'tense', pov: 'WADE', beats: [
    nar('A black SUV idles at the end of the dock. The rear window slides down. A woman in pearls, sixties, eyes like a ledger.'),
    say('CALLA', 'Benny\'s friend with the boat. You\'re on a radar you didn\'t ask to be on, mijo.'),
    C(5, [
      ['"I don\'t know you."', {}, [say('CALLA', 'No. But I know you.')]],
      ['"Tell whoever you work for I\'m not for sale."', { F: 1, H: 1 }, [say('CALLA', 'Everyone is for sale. Some people just haven\'t seen the price.')]],
      ['"What do you want?"', {}, [say('CALLA', 'Something that was in your crate. We\'ll talk again.')], 'opened_door_to_calla'],
    ]),
    nar('The window slides up. The SUV leaves without a sound.'),
  ]},
  { loc: 'Pruitt Compounding — after hours', bg: 'warehouse', mood: 'tense', pov: 'WADE', beats: [
    say('PRUITT', 'You lost one of my cases. Lab fees are lab fees, Mr. Castell.'),
    say('WADE', 'I\'ll work it off.'),
    say('PRUITT', 'Move a pipe shipment out of bay 1. Guard walks the line every ninety seconds. Don\'t cross his path.'),
    P({ kind: 'order', title: 'Pipe route', hint: 'The guard loops between bay 3 and bay 1. Move only through the bays he never walks, and remember the forklift lane is the only one that opens onto the loading door. Door last.',
      items: ['Bay 1 — loading door', 'Bay 2 — shelving', 'Bay 3 — guard post', 'Bay 4 — forklift lane'], answer: [1, 3, 0] }),
    say('PRUITT', 'Huh. You\'re useful. Debt\'s half paid.'),
  ]},
  { loc: 'Alley behind the Shell Shack', bg: 'alley_night', mood: 'action', pov: 'WADE', beats: [
    nar('The buyer doesn\'t want the pipes. He wants Wade\'s wallet. A knife flashes.'),
    Q({ prompt: 'GRAB HIS WRIST', keys: ['D'], time: 1.8,
      ok: [nar('Wade catches the wrist and twists. The knife skitters across the concrete — but not before opening a shallow line across his ribs.')],
      fail: [nar('The blade gets him across the ribs. Wade headbutts the man flat. Blood on the brick. Sirens two streets over.')] }),
    nar('A phone falls out of the mugger\'s jacket. One contact, recently called: LYLE.'),
  ]},
  { loc: 'Moonrise Motel, Room 12', bg: 'motel_night', mood: 'tense', pov: 'WADE', beats: [
    nar('Lyle is a fence with a sweating forehead and three locks on a door that wouldn\'t stop a strong breeze.'),
    say('LYLE', 'I just — I just keep the books, okay? Benny\'s debts, everyone\'s debts. I don\'t pick who gets collected.'),
    C(6, [
      ['"You talk, you walk."', { L: 1 }],
      ['"You talk, or I call the lady in pearls."', { H: 1 }, [say('LYLE', 'Calla? Oh God. Okay. Okay okay okay.')]],
      ['"I\'ll pay Benny\'s debt if you talk."', { F: -1, L: 1 }, [nar('Wade empties most of an envelope onto the bed.')], 'paid_lyle_debt'],
    ]),
    say('LYLE', 'The Sallows sell to the Valcourts. The Valcourts lost something in a shipment last week. That\'s all I know, I swear on my mother.'),
  ]},
  { loc: 'Pelican Island drop — Night', bg: 'island_night', mood: 'tense', pov: 'WADE', beats: [
    nar('Wade and Benny scout a drop on a spit of sand. The Sallows\' boat is already beached there, engine ticking.'),
    say('BENNY', 'This is a trap. This is, like, the most trap I have ever seen.'),
    IF(has('scanner'), [nar('The scanner crackles: a Sallow lookout reporting their position. Wade swings wide before they even turn around.'), FX({ H: -1 }, 'The scanner paid for itself.')],
      [Q({ prompt: 'RADIO A FAKE DISTRESS CALL', keys: ['R', 'Q'], time: 3,
        ok: [nar('"Mayday, mayday, coast guard cutter taking on water off Pelican—" The Sallows scatter like pigeons.')],
        fail: [nar('Wade fumbles the frequency. The Sallows hear it for what it is — and start shooting.')] })]),
    nar('Back on the water, Wade\'s phone lights up.'),
    say('MARISOL', '(text) Early release. Tomorrow 9 AM. Be outside.'),
  ]},
  ]
},
// ================================================================ EP 2
{
  title: 'Out the Gate',
  recap: ['Wade pulled Benny out of the water and worked off half a debt.', 'A woman called Calla wants something from his crate.', 'Marisol walks out tomorrow.'],
  preview: ['A duffel bag with something terrible inside.', 'An ambulance that won\'t stop.', 'And Inés needs a favor.'],
  scenes: [
  { loc: 'Correctional facility gate — 9:02 AM', bg: 'gate_day', mood: 'calm', pov: 'MARISOL', beats: [
    nar('Marisol walks out in the clothes she went in with. They fit differently now. Wade is leaning on a borrowed car.'),
    say('MARISOL', 'You look like trouble.'),
    say('WADE', 'You look like you got out.'),
    IF(has('honest_with_counselor'), [nar('She thinks of the counselor. "I have nothing." It felt like a confession. Standing here, it feels like room to start.'), FX({ T: 1 }, 'Marisol remembers what she told the counselor.')]),
    C(6, [
      ['"I missed you."', { T: 1 }, [say('WADE', '…Every day. Get in before I say something stupid.')]],
      ['"We need to talk about the plan."', { F: -1 }, [say('WADE', 'There\'s a plan. Sort of. It\'s more of a shape.')]],
      ['"Get in. Something\'s wrong with your face."', { H: 1 }, [say('WADE', 'Long night. Sallows. I\'ll tell you on the road.')]],
    ]),
  ]},
  { loc: 'Wade\'s place, Hollow Key', bg: 'shack_day', mood: 'calm', pov: 'MARISOL', beats: [
    nar('A mattress. A police scanner. Duct tape on the window. Marisol starts moving furniture before she\'s even put her bag down.'),
    say('MARISOL', 'This is a hideout. Not a home.'),
    P({ kind: 'pick', n: 2, title: 'Make it home', hint: 'Choose two things to put in the place of honor.',
      items: [
        { label: 'Photo of her mother', desc: 'The only one she has left.', fx: { T: 1 }, set: 'photo_up' },
        { label: 'Cash box', desc: 'Every dollar Wade owes, labeled.', fx: { L: 1 } },
        { label: 'Radio', desc: 'Tune it to the coast guard band.', fx: { H: -1 } },
      ] }),
    say('WADE', 'It\'s… better.'),
    say('MARISOL', 'It\'s a start.'),
  ]},
  { loc: 'Route 27 overpass — noon', bg: 'highway_day', mood: 'action', pov: 'WADE', beats: [
    nar('An easy job from a motel contact: a weather balloon came down with a payload someone wants back before the Sallows find it. It\'s snagged on a billboard.'),
    Q({ prompt: 'CLIMB — CUT THE TETHER', keys: ['W', 'C'], time: 3,
      ok: [nar('Wade goes up the ladder, Marisol spots for drones. The tether parts and the payload drops — straight into the swamp below.')],
      fail: [nar('The ladder rung gives. Wade hangs one-handed while traffic honks. The payload tears loose anyway — straight into the swamp below.')] }),
  ]},
  { loc: 'The Sawgrass — waist-deep', bg: 'swamp_day', mood: 'tense', pov: 'WADE', beats: [
    nar('Marisol is already wading in, phone held high, eyes on the reeds for gators.'),
    say('MARISOL', 'You coming, or are you going to let me do this alone?'),
    C(5, [
      ['"Right behind you."', { T: 1 }, [nar('They find the payload together, laughing at nothing, mud to the ribs.')]],
      ['"You\'ve got this. I\'ll cover you."', { F: 1 }, [nar('She finds it herself and holds it up like a trophy.')]],
      ['"This is a bad idea."', { T: -1 }, [say('MARISOL', 'Four years, Wade. Everything\'s a bad idea. I\'m doing it anyway.')]],
    ]),
  ]},
  { loc: 'Benny\'s apartment — Saltmarsh', bg: 'apartment_trashed', mood: 'tense', pov: 'WADE', beats: [
    nar('The door is off its hinges. Benny\'s apartment has been turned inside out. A note is taped to the TV.'),
    say('WADE', '"Bring us the rocket. Pier 3. Sunset." It\'s signed with a C.'),
    say('MARISOL', 'Rocket?'),
    say('WADE', 'Long story. Short version: the toy wasn\'t a toy.'),
    IF(has('kept_rocket'), [
      nar('Wade pops the rocket\'s nose cone off. Taped inside: a microSD card.'),
      SET('has_card'),
    ], [IF(has('gave_rocket_benny'), [
      nar('The rocket is gone — they took it. But under the sink, taped where only Benny would think to tape it: a microSD card and a sticky note. "THEY\'LL COME FOR THIS. —B"'),
      say('WADE', 'Benny. You beautiful idiot.'),
      SET('has_card'),
    ], [
      nar('Wade thinks of the plunk of tin hitting black water.'),
      say('WADE', 'I threw it in the swamp.'),
      say('MARISOL', 'Then we\'re going to need to lie very well.'),
      FX({ H: 1 }, 'You have nothing to trade.'),
    ])]),
    C(6, [
      ['"We get Benny back. Tonight."', { L: 1 }],
      ['"We finish the payload job first. Then Benny."', { L: -1, H: 1 }, [nar('They deliver the payload. It costs them two hours. Benny counts every minute.')]],
      ['"You stay here. I\'ll handle it."', { F: -1 }, [say('MARISOL', 'I just spent four years in a room I wasn\'t allowed to leave. Try again.'), nar('She comes anyway.')]],
    ]),
  ]},
  { loc: 'Pier 3 boardwalk — Sunset', bg: 'pier_sunset', mood: 'tense', pov: 'MARISOL', beats: [
    nar('Calla\'s people have Benny at the end of the pier, wedged between tourists. No guns showing. That\'s the point.'),
    P({ kind: 'order', title: 'Through the crowd', hint: 'Reach the dock without passing a lookout in the open. The Ferris wheel line is thickest, the souvenir stand blocks the sightline, the dock is last.',
      items: ['Dock ladder', 'Ferris wheel queue', 'Souvenir stand', 'Open boardwalk'], answer: [1, 2, 0] }),
    IF(has('has_card'), [
      say('CALLA', 'The card, mija. Then your friend goes home.'),
      C(6, [
        ['Hand over the real card.', { L: 1 }, [say('CALLA', 'Honest people. How rare.')]],
        ['Hand over a blank one you bought at the gas station.', { H: 1, F: 1 }, [nar('Marisol palms the real card into her bra and smiles like a saint.')], 'fake_card'],
      ]),
    ], [
      say('CALLA', 'The card, mija.'),
      Q({ prompt: 'BLUFF — HOLD HER STARE', keys: ['S', 'S', 'S'], time: 3,
        ok: [say('MARISOL', 'It\'s somewhere you\'ll never find it unless Benny walks.'), say('CALLA', '…I like you.')],
        fail: [nar('Marisol\'s voice cracks. Calla smiles. "You don\'t have it." She lets Benny go anyway — but now she knows they\'re desperate.')] }),
    ]),
    nar('Benny stumbles down the pier and into Wade\'s arms.'),
  ]},
  { loc: 'Wade\'s place — Night', bg: 'shack_night', mood: 'sad', pov: 'MARISOL', beats: [
    say('BENNY', '(asleep on the couch) …mmf. Rocket.'),
    say('MARISOL', 'So this is home now? A hideout and a debt list?'),
    say('WADE', 'It\'s a start.'),
    C(7, [
      ['"Then we build something better."', { T: 1, F: 1 }],
      ['"Then we pay what we owe first."', { L: 1 }],
      ['"Then we leave Gulf Verde."', { F: 1, H: 1 }],
    ], { big: true }),
  ]},
  ]
},
// ================================================================ EP 3
{
  title: 'The Bag',
  recap: ['Marisol came home.', 'They traded with Señora Calla on Pier 3 and got Benny back.', 'Now a bag has turned up in a motel room.'],
  preview: ['New faces.', 'A doctor who wants cash up front.', 'And Port Solano is calling.'],
  scenes: [
  { loc: 'Moonrise Motel, Room 9 — Morning', bg: 'motel_day', mood: 'tense', pov: 'MARISOL', beats: [
    nar('A job pays them in a key to Room 9. In Room 9: a duffel bag. In the bag: forty thousand in cash, a locker key, and a man\'s hand in a freezer bag, wearing a signet ring with a V.'),
    say('MARISOL', 'I\'ve had worse mornings. Not many.'),
    C(6, [
      ['"We return it to the Valcourts. No questions."', { L: 1 }, [], 'enemy_none'],
      ['"We keep the cash. Dump the rest."', { H: 1 }, [nar('Somewhere, the Sallows notice their money is gone.')], 'enemy_sallows'],
      ['"We open the locker first."', { F: 1 }, [nar('Locker 22 at the bus station: a burner phone with one number saved — a Coastal Bureau field office.')], 'knows_informant'],
    ]),
  ]},
  { loc: 'Route 27 — northbound', bg: 'highway_day', mood: 'action', pov: 'MARISOL', beats: [
    nar('A private ambulance screams past them, no lights, ninety miles an hour. Marisol knows the driver.'),
    say('MARISOL', 'That\'s Ramón. Inés\'s cousin. Wade — follow it.'),
    Q({ prompt: 'CUT HIM OFF', keys: ['A', 'A', 'D'], time: 3,
      ok: [nar('Wade threads two trucks and forces the ambulance onto the shoulder.')],
      fail: [nar('The ambulance clips a mirror and stops on its own — half a mile later, with a highway patrol car now very interested.')] }),
    say('RAMON', 'Marisol? Dios. Don\'t look in the back. He\'s alive. That\'s all you need to know.'),
    nar('A man with one bandaged wrist is asleep in the back. The ring finger on his other hand bears a pale stripe.'),
    say('RAMON', 'I drive for the Valcourts sometimes. Inés doesn\'t know. Please.'),
  ]},
  { loc: 'Back seat — parked under the overpass', bg: 'car_night', mood: 'sad', pov: 'MARISOL', beats: [
    nar('Wade\'s shirt is soaked dark on one side. The knife wound from the alley opened up.'),
    say('MARISOL', 'You\'re not invincible.'),
    say('WADE', 'Not trying to be.'),
    C(5, [
      ['"Then let me help."', { T: 1 }, [nar('She stitches him with dental floss and a sewing needle, steady as anything.')]],
      ['"You should have told me."', { T: -1 }, [say('WADE', 'You just got out. I didn\'t want the first thing to be blood.')]],
      ['"We can\'t afford you slowing down."', { T: -1, H: 1 }],
    ]),
  ]},
  { loc: 'Saltmarsh County Lockup', bg: 'jail', mood: 'tense', pov: 'MARISOL', beats: [
    nar('The patrol car from the highway caught up with Ramón. He\'s held overnight. Inés calls, crying.'),
    P({ kind: 'alloc', title: 'Bail ledger', hint: 'You have $3,000. Bail is $1,500. A bribe cools the patrol report. A lawyer could matter much later.',
      total: 3000, step: 500, buckets: ['Bail', 'Bribe the desk sergeant', 'Retain a lawyer'],
      resolve: v => {
        const r = { fx: {}, set: [], text: [] };
        if (v[0] >= 1500) { r.fx.L = 1; r.set.push('ramon_free'); r.text.push('Ramón walks out at dawn. Inés won\'t forget it.'); }
        else { r.fx.L = -1; r.text.push('Ramón stays in. Inés stops answering for a day.'); }
        if (v[1] >= 1000) { r.fx.H = -1; r.text.push('The patrol report gets very vague.'); }
        if (v[2] >= 1000) { r.set.push('has_lawyer'); r.text.push('A lawyer named Okafor takes your card. "Call me when it\'s serious."'); }
        return r;
      } }),
  ]},
  { loc: 'New apartment — Saltmarsh, 3rd floor', bg: 'apartment', mood: 'calm', pov: 'MARISOL', beats: [
    nar('They rent a place with the Bag money, or what\'s left of it. Marisol hangs the photo. Wade checks the locks twice.'),
    say('MARISOL', 'You know what this means? We\'re not just surviving anymore. We\'re building.'),
    POV('WADE'),
    C(6, [
      ['"Together."', { T: 1 }],
      ['"For now."', { T: -1 }],
      ['"As long as the money\'s good."', { H: 1 }],
    ]),
  ]},
  { loc: 'Coral Row boardwalk — Night', bg: 'boardwalk_night', mood: 'party', pov: 'MARISOL', beats: [
    nar('Marisol\'s first night out in four years. Inés orders two drinks and doesn\'t let her pay.'),
    say('INES', 'I need a favor. Package for a Valcourt contact in Port Solano. Easy money.'),
    say('INES', 'You bring Wade, or you bring trouble. Your choice, prima.'),
    C(5, [
      ['"I\'ll bring Wade."', { L: 1, F: -1 }],
      ['"I\'ll handle it myself."', { F: 1 }, [nar('She does. Alone. It feels like breathing.')]],
      ['"No deal."', { L: -1 }, [say('INES', '…Okay. Okay. Just don\'t forget who stood by you.')]],
    ]),
  ]},
  ]
},
// ================================================================ EP 4
{
  title: 'New Faces',
  recap: ['A bag of money, a key and a hand.', 'They paid Ramón\'s bail — or didn\'t.', 'Inés asked for a favor.'],
  preview: ['Port Solano.', 'The Valcourt family.', 'And Señora Calla pours the tea.'],
  scenes: [
  { loc: 'Lou\'s Barbershop', bg: 'barber', mood: 'calm', pov: 'WADE', beats: [
    nar('Marisol cuts her hair to the jaw. Wade goes from brown to bleached. They look in the mirror at two strangers.'),
    say('MARISOL', 'New city. New faces.'),
    C(5, [
      ['"You look good. Really good."', { T: 1 }],
      ['"We\'re not going to a party."', { T: -1 }],
      ['"Faces are easy. We need names."', { F: 1 }],
    ]),
  ]},
  { loc: 'Dutch\'s Custom & Collision', bg: 'garage', mood: 'drive', pov: 'WADE', beats: [
    say('DUTCH', 'You want clean plates and a car nobody\'s looked for? Fine. But my Doc Pruitt problem becomes your Doc Pruitt problem.'),
    say('WADE', 'Pruitt? Pill-and-pipes Pruitt?'),
    say('DUTCH', 'Owes me for six engine jobs. Pays in "maybe." Help me drop this motor in and we\'ll talk.'),
    P({ kind: 'order', title: 'Engine swap', hint: 'Brain first, then blood, then feet.',
      items: ['Tires', 'Fuel pump', 'ECU'], answer: [2, 1, 0] }),
    say('DUTCH', 'Huh. You\'ve done this before.'),
  ]},
  { loc: 'Night clinic, Route 27', bg: 'clinic', mood: 'tense', pov: 'WADE', beats: [
    say('PRUITT', 'Cash up front. The last man who promised me "later" is fertilizing a golf course.'),
    C(6, [
      ['"We pay. No trouble."', { T: 1, L: -1 }, [say('DUTCH', '(later) You paid HIM? Whose side are you on?')]],
      ['"We take the pills and leave."', { H: 1 }, [nar('Pruitt shouts after them. He\'ll be calling people.')]],
      ['"We tell the Valcourts where Pruitt keeps his stock."', { L: 1, H: 1 }, [nar('Calla answers on the first ring. "Good boy."')], 'tipped_valcourts'],
    ]),
  ]},
  { loc: 'Saltmarsh rec courts', bg: 'court_day', mood: 'drive', pov: 'WADE', beats: [
    nar('A pickup game. The scout on the sideline wears a gold V on a chain and isn\'t watching the ball.'),
    say('SCOUT', 'Calla says you\'re useful. Prove it. Make the shot.'),
    Q({ prompt: 'DRIVE — PUMP FAKE — SHOOT', keys: ['W', 'S', 'SPACE'], time: 3.2,
      ok: [nar('Swish. The scout nods once and walks away.')],
      fail: [nar('Brick. The scout laughs. "She said useful, not good."')] }),
  ]},
  { loc: 'Sunny Side Diner — 7 AM', bg: 'diner', mood: 'calm', pov: 'MARISOL', beats: [
    nar('Inés slides a key across the table between the ketchup and the hot sauce.'),
    say('INES', 'Port Solano. A place on Coral Row, two blocks from the water. Don\'t make me regret this.'),
    C(6, [
      ['"Thank you. Truly."', { L: 1 }],
      ['"What\'s the catch?"', { F: 1 }, [say('INES', 'The catch is the Valcourts own the building. Everybody\'s landlord is somebody.')]],
      ['"Does Wade know?"', { T: 1, F: -1 }, [say('INES', 'Does he need to know everything? …Fine. Tell him.')]],
    ]),
  ]},
  { loc: 'Causeway to Port Solano — Night', bg: 'causeway_night', mood: 'drive', pov: 'MARISOL', beats: [
    nar('The car is packed. The skyline glows pink and electric across the water.'),
    say('WADE', 'Last chance to turn back.'),
    say('MARISOL', 'Last chance to keep up.'),
    C(7, [
      ['"Let\'s go."', { T: 1, F: 1 }],
      ['"We do this your way, Wade."', { F: -1 }],
      ['"One job. Then we disappear."', { F: 1, H: 1 }],
    ], { big: true }),
  ]},
  ]
},
// ================================================================ EP 5
{
  title: 'Port Solano',
  recap: ['New hair. New car. A key from Inés.', 'They crossed the causeway into Port Solano.', 'The Valcourts own the building.'],
  preview: ['A club with a flamingo.', 'A car Dutch can\'t live without.', 'And Banco Meridiano.'],
  scenes: [
  { loc: 'Coral Row apartment — Morning', bg: 'balcony_day', mood: 'calm', pov: 'MARISOL', beats: [
    nar('Small. Bright. A balcony that looks at a sliver of ocean between two hotels. Marisol throws the doors open.'),
    say('MARISOL', 'This is not a hideout.'),
    say('WADE', 'No. It\'s a stage.'),
    C(5, [
      ['"Then let\'s give them a show."', { F: 1 }],
      ['"Then let\'s keep our heads down."', { H: -1 }],
      ['"Then let\'s find out who\'s watching."', { H: 1 }],
    ]),
  ]},
  { loc: 'Back room, Club Flamenco', bg: 'backroom', mood: 'tense', pov: 'WADE', beats: [
    say('DEALER', 'Valcourt invitation. One hand. Win, and you pick your prize: cash, a name, or a car.'),
    P({ kind: 'find', title: 'Marked deck', hint: 'Three cards are marked with a pinprick in the corner. Find them all.',
      items: ['A♠', '7♥', 'K♦', '3♣', 'Q♠·', '9♦', 'J♥·', '2♠', '5♣·'], need: [4, 6, 8] }),
    IF(s => s.lastPuzzle, [
      say('DEALER', 'Sharp eyes. Pick.'),
      C(6, [
        ['The name.', { H: -1 }, [say('DEALER', 'Teo Brandt. Valcourt bookkeeper. He\'s been seen near the Bureau building. Do with that what you want.')], 'knows_teo'],
        ['The car.', { L: 1 }, [nar('Keys to a gold \'86 Corsair. Dutch is going to cry.')], 'has_corsair'],
        ['The cash.', { H: 1 }],
      ]),
    ], [say('DEALER', 'House wins. Cash consolation, take it and go.'), FX({ H: 1 })]),
  ]},
  { loc: 'Valcourt estate, Halcyon Island', bg: 'estate_day', mood: 'tense', pov: 'MARISOL', beats: [
    nar('A white house on its own island. Señora Calla walks them through a garden full of men pretending to garden.'),
    IF(has('opened_door_to_calla'), [say('CALLA', 'You asked me what I wanted, back at the marina. Nobody asks. I remembered.'), FX({ L: 1 })]),
    IF(has('fake_card'), [say('CALLA', 'The card you gave me on Pier 3 was blank, mija. I\'m choosing to find that funny. Today.'), FX({ H: 1 }, 'Calla knows about the fake card.')]),
    nar('At the end of a long table sits a man in white linen who doesn\'t get up. Augustin Valcourt.'),
    say('CALLA', 'They\'re useful. For now.'),
    say('AUGUSTIN', 'Useful is a temporary condition.'),
    C(6, [
      ['"We\'re here to work."', { L: 1 }],
      ['"We\'re here to get paid."', { H: 1 }],
      ['"We\'re here until we\'re not."', { F: 1, H: 1 }, [say('AUGUSTIN', '…Honest. I\'ll allow it.')]],
    ]),
  ]},
  { loc: 'Valcourt kitchen', bg: 'kitchen', mood: 'sad', pov: 'MARISOL', beats: [
    nar('Calla pours tea from a pot older than Marisol. She knows about the rocket. She knows about Benny\'s niece. She knows Marisol\'s mother\'s maiden name.'),
    say('CALLA', 'You think you\'re the first couple to come to Port Solano with a bag and a dream?'),
    C(6, [
      ['"We\'re not them."', { T: 1 }],
      ['"What do you want from us?"', { L: 1 }, [say('CALLA', 'Loyalty. It\'s cheaper than you think, and more expensive than you can afford.')]],
      ['"Threaten me again and we walk."', { F: 1, H: 1 }],
    ]),
  ]},
  { loc: 'Marsh & Daughter Realty', bg: 'office', mood: 'calm', pov: 'MARISOL', beats: [
    say('REALTOR', 'A gorgeous duplex. Cash buyers, no questions. Just sign here, here and here.'),
    nar('Marisol spent four years reading in a prison library. She reads the contract.'),
    P({ kind: 'find', title: 'The fine print', hint: 'Three clauses are traps. Find them.',
      items: ['Buyer accepts the property as-is.', 'Seller retains a silent lien held by Meridiano Holdings.', 'Closing within 30 days.', 'Title may be transferred to a proxy designated by the Seller.', 'Utilities are the Buyer\'s responsibility.', 'Inspection waived; Seller\'s inspector report attached (dated 2019).'],
      need: [1, 3, 5] }),
    IF(s => s.lastPuzzle, [say('MARISOL', 'This is a cartel laundromat with a porch.'), say('REALTOR', '…It\'s a very nice porch.')]),
  ]},
  { loc: 'Coral Row rooftop — Night', bg: 'rooftop_night', mood: 'sad', pov: 'WADE', beats: [
    nar('Port Solano below them like a jewelry case somebody kicked over.'),
    say('MARISOL', 'We could own this.'),
    say('WADE', 'Or it could own us.'),
    C(7, [
      ['"Then we take it."', { F: 1, H: 1 }],
      ['"Then we burn it."', { H: 1, T: -1 }],
      ['"Then we leave before it does."', { F: 1, H: -1 }],
    ], { big: true }),
  ]},
  ]
},
// ================================================================ EP 6
{
  title: 'Banco Meridiano',
  recap: ['They met the Valcourts.', 'Calla poured tea and named their weak spots.', 'Augustin has a job: the Ortega syndicate\'s bank.'],
  preview: ['Coral Row beach.', 'A party on Halcyon Island.', 'And a bookkeeper who knows too much.'],
  scenes: [
  { loc: 'Club Flamenco — 1 AM', bg: 'club', mood: 'party', pov: 'WADE', beats: [
    nar('The club\'s mascot is a man in a pink flamingo suit. A Valcourt courier just tucked a drive into its feathered collar.'),
    Q({ prompt: 'FOLLOW — DISTRACT — GRAB', keys: ['W', 'E', 'G'], time: 3.4,
      ok: [nar('Wade bumps the bouncer\'s drink, slides behind the flamingo, and lifts the drive like a pickpocket in a dance.')],
      fail: [nar('The flamingo turns around at the wrong moment. There is a short, undignified fight with a bird. Wade gets the drive. Everyone gets video.')] }),
  ]},
  { loc: 'Coral Row apartment — 3 AM', bg: 'apartment_night', mood: 'sad', pov: 'MARISOL', beats: [
    say('INES', '(phone) Prima. I\'m in trouble. Ramón borrowed from the wrong people. I need eight thousand by Friday.'),
    C(6, [
      ['"I\'ll send it. All of it."', { L: 1 }, [], 'sent_ines_money'],
      ['"I can send half. We need the rest."', { L: -1 }],
      ['"We\'re not a bank, Inés."', { L: -1, H: 1 }, [nar('The line is quiet for a long time before it goes dead.')]],
    ]),
  ]},
  { loc: 'Valcourt motor court', bg: 'garage_night', mood: 'tense', pov: 'WADE', beats: [
    say('DUTCH', '(phone) A Vesper GT. Midnight blue. In Augustin\'s own garage. If you love me, you will bring me that car.'),
    IF(has('crowbar'), [nar('The crowbar from Hollow Key makes short work of the side door. Inside, the alarm panel.')], [nar('Wade picks the side door the slow way. Inside, the alarm panel.')]),
    P({ kind: 'order', title: 'Alarm bypass', hint: 'Cut the wires in order. The faded sticker reads: "B before R before Y — Install Co."',
      items: ['Red', 'Yellow', 'Blue'], answer: [2, 0, 1] }),
    Q({ prompt: 'HOTWIRE — FLOOR IT', keys: ['H', 'SPACE'], time: 2.8,
      ok: [nar('The Vesper wakes up purring. Wade rolls it out past a guard asleep in a lawn chair.'), SET('got_vesper')],
      fail: [nar('The engine screams awake. A guard sprints after them. Wade drifts out the gate on two wheels with headlights in the mirror.'), SET('got_vesper')] }),
    say('DUTCH', '(phone) I\'m crying. I\'m actually crying.'),
  ]},
  { loc: 'Across from Banco Meridiano', bg: 'bank_ext', mood: 'tense', pov: 'MARISOL', beats: [
    nar('A marble bank on Avenida Coral. The Ortega syndicate\'s money goes in white and comes out whiter. Augustin wants their book of accounts.'),
    say('MARISOL', 'We go in as customers. We leave as ghosts.'),
    C(6, [
      ['Front door.', { H: 1 }],
      ['Service entrance.', { F: 1, H: -1 }],
      ['The roof, Valcourt-style.', { L: 1, H: 1 }],
    ]),
  ]},
  { loc: 'Banco Meridiano — Vault level', bg: 'bank_int', mood: 'action', pov: 'WADE', beats: [
    nar('Somebody hits a silent alarm that isn\'t silent. Ortega guards pour down the stairs.'),
    Q({ prompt: 'COVER — SHOOT THE CAMERA — GRAB THE LEDGER', keys: ['C', 'F', 'G'], time: 3.4,
      ok: [nar('Behind a marble pillar, one shot kills the camera. Marisol has the ledger under her arm before the smoke clears.')],
      fail: [nar('It goes loud. Very loud. They get the ledger — and every news van in the city gets the bank.')] }),
  ]},
  { loc: 'Escape van — Causeway', bg: 'van_night', mood: 'tense', pov: 'MARISOL', beats: [
    nar('They switch cars twice. When they open the van door, Calla is sitting in the back seat.'),
    say('CALLA', 'You did well. Too well. People will start asking who you are.'),
    C(7, [
      ['"Then we\'re done. Pay us."', { F: 1, H: -1 }],
      ['"Then give us more."', { H: 1 }],
      ['"Then we want out. Clean."', { F: 1, H: 1 }, [say('CALLA', 'Clean. Mija, nobody in this city has been clean since 1980.')]],
    ], { big: true }),
  ]},
  ]
},
// ================================================================ EP 7
{
  title: 'Another Life',
  recap: ['They robbed the Ortegas\' bank for the Valcourts.', 'Calla said they did "too well."', 'People are asking who they are.'],
  preview: ['A concert.', 'A delivery nobody trusts.', 'And a jet on the runway.'],
  scenes: [
  { loc: 'Coral Row beach — Day', bg: 'beach_day', mood: 'calm', pov: 'MARISOL', beats: [
    nar('No job today. They walk in the surf with their shoes in their hands. For an hour they look like anybody.'),
    say('MARISOL', 'Another life. That\'s what this could be.'),
    POV('WADE'),
    C(5, [
      ['"We can have it."', { T: 1 }, [], 'believes_another_life'],
      ['"We can\'t afford it."', { T: -1 }],
      ['"We can try."', { F: 1 }, [], 'believes_another_life'],
    ]),
    POV('MARISOL'),
  ]},
  { loc: 'Valcourt villa — Party', bg: 'party_night', mood: 'party', pov: 'MARISOL', beats: [
    say('CALLA', '(earpiece) Our bookkeeper, Teo Brandt, is at this party. He\'s been talking to the Coastal Bureau. Find him.'),
    IF(has('knows_teo'), [nar('Marisol already knows the name. She knows he wears glasses and a cheap tie.')]),
    P({ kind: 'match', title: 'Guest list', hint: 'Match the names to the guests. The bookkeeper is the one sweating.',
      left: ['Teo Brandt — bookkeeper', 'Gwen Marsh — realtor', 'Rook Sallow — "supplier"'],
      right: ['Blonde, pink dress, pearls, laughing too loud', 'Mohawk, scar, standing by the bar with no drink', 'Glasses, cheap tie, sweating by the bathrooms'],
      answer: [2, 0, 1] }),
  ]},
  { loc: 'Villa balcony', bg: 'party_night', mood: 'tense', pov: 'WADE', beats: [
    say('GUARD', 'You\'re staring at the man by the bathrooms, friend.'),
    Q({ prompt: 'SPILL YOUR DRINK ON HIM', keys: ['E'], time: 1.6,
      ok: [nar('"Oh God, I\'m so sorry—" The guard storms off to find a towel.')],
      fail: [nar('The guard catches Wade\'s wrist. "Don\'t." He\'ll remember that face.')] }),
  ]},
  { loc: 'Villa laundry room', bg: 'laundry', mood: 'tense', pov: 'MARISOL', beats: [
    nar('They corner Teo between two industrial dryers. He holds up his hands. His hands are shaking.'),
    say('TEO', 'They\'ll kill me. You know that, right? If you hand me to her, I\'m dead by sunrise.'),
    C(6, [
      ['Open the back door. "Run. Now."', { T: 1, F: 1, L: -1 }, [nar('Teo runs. Marisol tells Calla he went over the wall.')], 'teo_free'],
      ['"I\'m sorry." Call Calla.', { L: 1, H: 1 }, [nar('Two men in linen come for Teo. Marisol doesn\'t watch.')]],
    ]),
    say('MARISOL', 'That was amateur hour.'),
    say('WADE', 'It worked.'),
    C(6, [
      ['"We\'re better than this."', { T: 1 }],
      ['"We\'re exactly this."', { H: 1 }],
      ['"We\'re done after this."', { F: 1 }],
    ]),
  ]},
  { loc: 'Coral Row beach — Night', bg: 'beach_night', mood: 'sad', pov: 'MARISOL', beats: [
    nar('They sit by the water. Marisol\'s phone buzzes. A message from a number with no name — it doesn\'t need one.'),
    say('MARISOL', 'Augustin. "A delivery. Fully catered. Tomorrow night."'),
    say('WADE', 'That\'s not a delivery.'),
    C(6, [
      ['"We take it."', { L: 1, F: -1 }],
      ['"We refuse."', { H: 1 }],
      ['"We take it — and we plan our exit."', { F: 1 }],
    ]),
  ]},
  ]
},
// ================================================================ EP 8
{
  title: 'Runway',
  recap: ['They found Teo Brandt at the Valcourt party.', 'Augustin offered a "fully catered" delivery.', 'Nobody believes it\'s a delivery.'],
  preview: ['One last favor.', 'A kid called Pocket.', 'And the warehouse on Dock Nine.'],
  scenes: [
  { loc: 'Bayside Amphitheater — Concert night', bg: 'concert', mood: 'party', pov: 'WADE', beats: [
    nar('Forty thousand people and a synth-pop headliner. Somewhere in here, a courier is carrying Augustin\'s package.'),
    P({ kind: 'order', title: 'Stage map', hint: 'Trace the courier\'s route: he came in through the back, checked in with the sound guy, and is watching from above.',
      items: ['VIP balcony', 'Sound booth', 'Backstage door'], answer: [2, 1, 0] }),
    nar('The courier on the VIP balcony is a twelve-year-old with a phone and a backpack.'),
  ]},
  { loc: 'Loading dock C', bg: 'dock_night', mood: 'tense', pov: 'WADE', beats: [
    say('POCKET', 'You\'re the drop? Cool. They said a drone takes it from here. You just hit the button.'),
    C(5, [
      ['Hit the button. Let the drone take it.', { H: 1 }],
      ['"We\'ll carry it ourselves."', { L: 1, H: -1 }],
      ['Swap the package for a brick, keep the real one.', { F: 1, H: 1 }, [], 'swapped_package'],
    ]),
  ]},
  { loc: 'Catering tent, Halcyon Island', bg: 'tent_night', mood: 'action', pov: 'MARISOL', beats: [
    nar('"Fully catered." White tablecloths. No guests. Four Ortega men step out from behind the buffet. Augustin sold them to settle the bank job.'),
    Q({ prompt: 'FLIP THE TABLE — GRAB WADE', keys: ['F', 'G'], time: 2.6,
      ok: [nar('Silver trays and shrimp everywhere. Marisol grabs Wade\'s hand and they\'re through the tent wall before the first shot.')],
      fail: [nar('A bullet tears through the tent pole. They get out — through the bay, swimming, in the dark.')] }),
    say('MARISOL', 'He sold us. Augustin sold us to the Ortegas.'),
    say('WADE', 'Then we find out who Augustin\'s selling to next.'),
  ]},
  { loc: 'Solano International — Private terminal', bg: 'airport_sunset', mood: 'action', pov: 'WADE', beats: [
    nar('The Ortega lieutenant who took the deal, Vidal, is boarding a private jet with Augustin\'s payment.'),
    Q({ prompt: 'SERVICE LADDER — CUT THE FUEL LINE — SIGNAL MARISOL', keys: ['W', 'C', 'Q'], time: 3.6,
      ok: [nar('The jet coughs on the taxiway. Vidal steps out to yell at the pilot. Marisol is already walking away with his bag.')],
      fail: [nar('Wade cuts the line and the jet rolls anyway — limping, leaking. Security converges. They run.')] }),
  ]},
  { loc: 'Runway fence — Sunset', bg: 'runway_sunset', mood: 'sad', pov: 'MARISOL', beats: [
    nar('A different jet climbs into a sky the color of a cut peach. They watch it go from the fence.'),
    say('MARISOL', 'We\'re not leaving, are we?'),
    say('WADE', 'Not yet.'),
    C(7, [
      ['"Then we finish this."', { L: 1, F: -1 }],
      ['"Then we end it. All of them."', { H: 1 }],
      ['"Then we run. Tonight."', { F: 1 }],
    ], { big: true }),
  ]},
  ]
},
// ================================================================ EP 9
{
  title: 'The Last Favor',
  recap: ['Augustin sold them to the Ortegas.', 'They lived anyway.', 'Now Augustin wants to talk.'],
  preview: ['A phone call from a man who should be gone.', 'A ledger on the table.', 'The Coastal Bureau.', 'And the road out.'],
  scenes: [
  { loc: 'Valcourt estate — Study', bg: 'study', mood: 'tense', pov: 'WADE', beats: [
    say('AUGUSTIN', 'You lived. That changes the arithmetic. One last job — the Ortega warehouse on Dock Nine — and you walk. Bird in the hand, Wade.'),
    say('WADE', 'Means you\'re the one holding the bird.'),
    C(6, [
      ['"We accept."', { L: 1, F: -1 }],
      ['"We want guarantees. In writing."', { F: 1 }, [say('AUGUSTIN', 'In writing. How charming.')]],
      ['"We walk."', { H: 1 }, [say('AUGUSTIN', 'Then walk carefully.'), nar('They don\'t walk far. Calla makes sure of it. The job is still theirs.')]],
    ]),
  ]},
  { loc: 'Valcourt private pier', bg: 'pier_night', mood: 'tense', pov: 'MARISOL', beats: [
    nar('Augustin\'s ledger sits in a boathouse safe, and Marisol has ninety seconds alone with it.'),
    P({ kind: 'pick', n: 3, min: 0, title: 'Copy the ledger', hint: 'Photograph up to three sections. Each one is leverage — and each one is a reason to come after you.',
      items: [
        { label: 'Payments', desc: 'Who the Valcourts paid. Cops, judges, a harbor master.', fx: { F: 1 }, set: 'page_payments' },
        { label: 'Names', desc: 'Every soldier, every front.', fx: { F: 1 }, set: 'page_names' },
        { label: 'Routes', desc: 'Every channel through the Sawgrass.', fx: { F: 1 }, set: 'page_routes' },
      ],
      after: s => { const n = ['page_payments', 'page_names', 'page_routes'].filter(f => s.story[f]).length; return n ? { set: ['copied_ledger'], fx: n === 3 ? { H: 1 } : {}, text: [n === 3 ? 'All of it. If they ever find out, there is no forgiving this.' : 'Enough to bargain with.'] } : { text: ['She closes the safe without taking anything. Clean hands.'] }; } }),
  ]},
  { loc: 'Moonrise Motel, Room 4', bg: 'motel_night', mood: 'sad', pov: 'MARISOL', beats: [
    nar('Pocket, the kid from the concert, is tied to a chair. Calla wants him "kept" until Dock Nine is done. He\'s trying very hard not to cry.'),
    say('MARISOL', 'He\'s a kid.'),
    say('WADE', 'He\'s a witness.'),
    C(6, [
      ['Cut him loose. "Go home, Pocket."', { T: 1, F: 1 }, [say('POCKET', '…I don\'t really have one. But okay.'), nar('He takes the bus fare and runs.')], 'freed_pocket'],
      ['Keep him quiet until it\'s over.', { L: 1 }],
      ['Use him as a lookout on Dock Nine.', { H: 1, T: -1 }],
    ]),
  ]},
  { loc: 'Ortega warehouse, Dock Nine', bg: 'warehouse_night', mood: 'action', pov: 'WADE', beats: [
    say('WADE', 'You take the east wing. I\'ll take the west.'),
    say('MARISOL', 'And if it goes wrong?'),
    say('WADE', 'Then we meet at the road.'),
    Q({ prompt: 'DISARM THE GUARD', keys: ['D'], time: 1.6, ok: [nar('Elbow, wrist, gun on the floor.')], fail: [nar('The guard gets a shot off. The whole warehouse knows.')] }),
    POV('MARISOL'),
    Q({ prompt: 'PLANT THE CHARGE', keys: ['P', 'P'], time: 2.4, ok: [nar('Magnet to steel. Timer: sixty seconds.')], fail: [nar('Her hands shake. Timer: twenty seconds.')] }),
    POV('WADE'),
    Q({ prompt: 'GET HER OUT', mash: 'SPACE', count: 12, time: 4.2,
      ok: [nar('Wade hits her at a dead run and they go through the loading door together as Dock Nine lights up behind them.')],
      fail: [nar('The blast throws them both into the water. They come up coughing, burned, alive.')] }),
  ]},
  { loc: 'Valcourt estate — Dawn', bg: 'estate_dawn', mood: 'sad', pov: 'MARISOL', beats: [
    nar('Dock Nine is gone. The Ortegas are finished. And Augustin Valcourt is missing — his car found empty on the causeway with the doors open.'),
    say('CALLA', 'You were supposed to bring him back. He went to Dock Nine to watch. Where is he?'),
    C(7, [
      ['"We did our job. He\'s your problem."', { L: 1 }],
      ['"He\'s gone. So are we."', { F: 1, H: -1 }],
      ['"We know where he is." (You don\'t.)', { H: 1 }],
    ], { big: true }),
  ]},
  ]
},
// ================================================================ EP 10
{
  title: 'The Long Way Out',
  recap: ['Dock Nine burned.', 'The Ortegas are finished.', 'Augustin Valcourt vanished.', 'Everybody wants a piece of what\'s left.'],
  preview: [],
  scenes: [
  { loc: 'Coral Row apartment — Midnight', bg: 'apartment_night', mood: 'tense', pov: 'WADE', beats: [
    say('AUGUSTIN', '(phone) I\'ll be honest, Wade. I\'m not offering you a job. I\'m offering you a choice. Calla means to take my chair. Meet me at the old marina.'),
    C(6, [
      ['"We\'ll meet."', { L: 1, F: -1 }],
      ['"No. We\'re done with Valcourts."', { F: 1 }],
      ['"We\'ll bring the ledger."', { H: 1 }, [], null, has('copied_ledger')],
    ]),
  ]},
  { loc: 'Old Hollow Key marina — 3 AM', bg: 'marina_night', mood: 'tense', pov: 'MARISOL', beats: [
    nar('It isn\'t Augustin waiting. It\'s Calla, with six men and a folding table. She puts Augustin\'s phone on it. Then a pen.'),
    say('CALLA', 'Augustin is retired. Permanently. You think a few photographs make you free?'),
    IF(has('copied_ledger'), [
      P({ kind: 'pick', n: 1, title: 'Ledger bargain', hint: 'Lay one card on the table.',
        items: [
          { label: 'Names', desc: 'Show her you can burn every Valcourt soldier.', fx: { H: 2, T: 1 }, set: 'bargain_names', cond: has('page_names') },
          { label: 'Routes', desc: 'Give her the Sawgrass routes. Betray the old family, buy the new one.', fx: { L: -2, F: 1 }, set: 'bargain_routes', cond: has('page_routes') },
          { label: 'Payments', desc: 'Keep the payments for the Bureau. Leverage with the law.', fx: { H: -2 }, set: 'bargain_payments', cond: has('page_payments') },
        ] }),
    ], [
      say('CALLA', 'Nothing? You came to my table with nothing?'),
      FX({ H: 2 }, 'You have no leverage.'),
    ]),
    nar('Headlights. A lot of them. Not Calla\'s.'),
  ]},
  { loc: 'Coastal Bureau field office — 6 AM', bg: 'bureau', mood: 'sad', pov: 'MARISOL', beats: [
    say('HALE', 'Agent Hale. Coastal Bureau. We\'ve been watching the Valcourts for eleven years. You two got further in six months.'),
    IF(has('teo_free'), [say('HALE', 'Teo Brandt walked in here two weeks ago, saying a woman with short hair let him run. That\'s why you\'re sitting in a chair and not a cell.'), FX({ H: -1 })]),
    say('HALE', 'Protective custody. New names. A box in a state with snow.'),
    say('MARISOL', 'They\'ll put us in a box.'),
    say('WADE', 'It\'s a box with a door.'),
    C(7, [
      ['"Take the deal."', { H: -3, F: -2 }, [], 'took_custody'],
      ['"Refuse."', { F: 1, H: 1 }],
      ['"Use it to buy time."', { T: 1, H: -1 }],
    ]),
    IF(has('has_lawyer'), [nar('Okafor, the lawyer from the county lockup, arrives in a bathrobe and gets two charges thrown out before breakfast.'), FX({ H: -1 }, 'Okafor earned his retainer.')]),
  ]},
  { loc: 'County Road 1, the edge of Gulf Verde — Sunrise', bg: 'road_sunrise', mood: 'final', pov: 'MARISOL', beats: [
    nar('The car is packed. The road runs north into pine. Sirens somewhere behind them, far enough to be thunder.'),
    say('WADE', 'Last chance.'),
    say('MARISOL', 'Last chance for what?'),
    say('WADE', 'To be honest about what we want.'),
    C(10, [
      ['"I want a life with you."', { T: 1, F: 1 }, [], 'final_life'],
      ['"I want the score."', { H: 1, L: 1 }, [], 'final_score'],
      ['"I want out. Alone."', { F: 1, T: -1 }, [], 'final_alone'],
    ], { big: true, silence: 'final_life' }),
  ]},
  ]
},
];

// ---------------------------------------------------------------- ENDINGS
// Checked in order; first match wins. Then a fallback decided by the final choice.
export const RULES = [
  { id: 'burn',  test: f => f.H >= 7 && f.T <= 2 },
  { id: 'split', test: f => f.F >= 8 && f.T <= 3 },
  { id: 'cage',  test: f => f.L >= 8 && f.H >= 6 },
  { id: 'road',  test: f => f.T >= 6 && f.F >= 5 && f.H <= 4 },
];
export function resolveEnding(s) {
  const f = s.flags;
  for (const r of RULES) if (r.test(f)) return r.id;
  if (s.story.final_alone) return 'split';
  if (s.story.final_score) return 'cage';
  return f.H <= 5 ? 'road' : 'cage';
}

export const ENDINGS = {
  road: { title: 'The Road', bg: 'road_sunrise', mood: 'final',
    lines: s => [
      'They drive north until the palms turn to pine and the pine turns to snow they\'ve only seen on postcards.',
      s.story.bargain_payments || s.story.took_custody ? 'The Valcourt payments ledger lands on Agent Hale\'s desk in an envelope with no return address. Six officials resign by spring.' : 'Whatever is left of the Valcourts can keep Port Solano. It was always theirs.',
      'Somewhere in Ohio, Marisol gets a job that bores her. She has never been happier to be bored.',
    ] },
  cage: { title: 'The Cage', bg: 'estate_day', mood: 'sad',
    lines: s => [
      'Calla smiles like a door closing.',
      'The family takes care of them: a house on Halcyon Island, a Vesper in the drive, and a debt with no number on it.',
      s.story.final_score ? 'They got the score. The score got them.' : 'They wanted a life. They got a lease.',
      'On the first night, the phone rings. "Welcome to the family," Calla says. It does not stop ringing.',
    ] },
  burn: { title: 'The Burn', bg: 'marina_fire', mood: 'final',
    lines: s => [
      'Hollow Key marina goes up like a struck match. The ledger burns with it.',
      s.story.final_life ? 'Wade stays on the dock and gives the Bureau someone to chase. Marisol watches the fire in the rearview until it\'s a star, then nothing.'
        : s.story.final_score ? 'Marisol goes back for the money. Wade doesn\'t see her again until the trial.'
        : 'Marisol drives. Wade runs the other way, into the Sawgrass, and the dogs find him by morning.',
      'Gulf Verde remembers them the way it remembers hurricanes: as a warning, and with a little pride.',
    ] },
  split: { title: 'Split', bg: 'split_dusk', mood: 'sad',
    lines: s => [
      'At the county line Marisol gets out of the car with one bag and doesn\'t look back. It isn\'t anger. It\'s arithmetic.',
      'Wade drives back to Port Solano because it\'s the only place that knows his name.',
      'The last thing either of them sees is the same sunrise from two different roads — one toward the open country, one toward the city lights.',
    ] },
};

// Callback cards shown under every ending
export const CARDS = [
  s => s.story.kept_rocket || s.story.gave_rocket_benny ? ['Benny', 'Sends a photo: the tin rocket on his niece\'s shelf. "She named it Wade."'] : ['Benny', 'Opened a bait shop. Never talks about the swamp.'],
  s => s.story.sent_ines_money ? ['Inés', 'Texts one line: "You made it." Then a string of hearts that goes on for a whole screen.'] : ['Inés', 'Changed her number. Her salon is doing well.'],
  s => s.story.ramon_free ? ['Ramón', 'Drives a real ambulance now. Lights and everything.'] : ['Ramón', 'Did eight months. Sent no letters.'],
  s => s.story.freed_pocket ? ['Pocket', 'A postcard from somewhere cold. Just a drawing of a bus.'] : ['Pocket', 'Still running packages on the Coral Row boardwalk.'],
  s => s.story.teo_free ? ['Teo Brandt', 'Testified for nine days. Wears a better tie now.'] : ['Teo Brandt', 'Never seen again.'],
  s => s.story.got_vesper ? ['Dutch', 'Painted the Vesper GT orange. Calls it "the Castell."'] : ['Dutch', 'Still waiting on Doc Pruitt to pay.'],
];

export const SEASON = { name: 'SALT & NEON', season: 'Season One', subtitle: 'The Long Way Out', next: 'Season Two — "Low Tide." Because in Port Solano, nobody really leaves.' };
