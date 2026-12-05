// The eight members of the resistance: the informant pool.
// Each has harmless quirks (always shown) and real tells (shown only if they are the informant).
// Everyone speaks three lines: greet, quirk, then either harmless chat or, for the informant, their tell,
// so nobody stands out by talking longer.
// Safe Passage II: back (welcome back), quirk, then chat2 or tell2. The newcomer's first words are their plea.
//
// Tell kinds:
//   dialogue — an extra line when you talk to them
//   deadDrop — seen walking to the dead drop and back (a visible event)
//   board    — seen standing at the evidence board when you are away from it

export const MEMBERS = {
  theo: {
    id: 'theo',
    name: 'Theo Robertson',
    role: 'The writer',
    coat: '#4a4038',
    hair: '#b8b2a6',
    idle: 'still',
    greet:
      'You made it. Good. I was halfway through your obituary. Satirical, of course.',
    quirk:
      'Mm? Sorry — a line came to me. “The Father’s love is a locked door.” Too much? It’s never too much.',
    chat: 'Read anything good lately? No. Nobody has. That\u2019s rather the point of me.',
    back: 'Back from the dead again. I shall have to rewrite the ending.',
    chat2:
      'I’ve a new pamphlet half-written. ‘The Father’s Footnotes.’ It will get someone shot. Hopefully not me.',
    plea: 'Please — Theo Robertson. The writer? They burned my press tonight. I’ve nowhere else to go.',
    tell1: { kind: 'deadDrop' },
    tell2: {
      kind: 'dialogue',
      line: 'My flat? Untouched. They’ve never once come for me. Lucky, I suppose.',
    },
  },
  ruth: {
    id: 'ruth',
    name: 'Ruth Morgan',
    role: 'Strategist',
    coat: '#3b4448',
    hair: '#5a4632',
    idle: 'pace',
    greet: 'Sit down before you fall down. Then show me what you carried out.',
    quirk:
      'Seventeen patrols a night on the Harrow line. Daniel always said I counted everything. They took him on Hollis Street. A Tuesday.',
    chat: 'Eat something. Then sleep. Then we plan. In that order, and no arguments.',
    back: 'You’re late. Sit. Tell me everything, in order.',
    chat2:
      'Every plan has one weakness. Ours is that we trust each other. It’s also our strength. I hate that.',
    plea: 'Ruth Morgan. I taught maths at St Anne’s until they took my husband. I can be useful. Let me in.',
    tell1: {
      kind: 'dialogue',
      line: 'Could I keep a copy of the board? For planning. Only for planning.',
    },
    tell2: {
      kind: 'dialogue',
      line: 'They took Daniel on Carver Road. A Friday, it was. I remember it was a Friday.',
    },
  },
  irfan: {
    id: 'irfan',
    name: 'Irfan Ahmed',
    role: 'Organiser',
    coat: '#4b4a36',
    hair: '#1e1d1b',
    idle: 'wander',
    greet: 'Ah! Our ghost returns. Mind the cables — they bite.',
    quirk:
      'If the lights flicker, that’s me. If they go out completely, that’s also me, but I’ll deny it.',
    chat: 'My wife thinks I\u2019m on nights at the factory. Technically true. Very technically.',
    back: 'The wanderer returns! I rewired the lights in your honour. Don’t touch the blue one.',
    chat2:
      'Water’s back on in the east tunnel. Mostly water. Let’s say mostly.',
    plea: 'Name’s Irfan. I can fix anything — wiring, pumps, generators. They’re watching my house. Please.',
    tell1: {
      kind: 'dialogue',
      line: 'Off to see the family tonight. Funny — last time I went, the CAP swept all of Digbeth.',
    },
    tell2: {
      kind: 'dialogue',
      line: 'Don’t touch that junction box. Delicate. Very delicate. Leave it to me.',
    },
  },
  angelica: {
    id: 'angelica',
    name: 'Angelica Fraser',
    role: 'Intel supplier',
    coat: '#5a5d58',
    hair: '#8a5a32',
    idle: 'still',
    greet: 'Oh — it’s you. Sorry. I thought… never mind what I thought.',
    quirk:
      'Sorry. The sirens. You’d think I’d be used to them by now. I wash my hands and wash my hands.',
    chat: 'There are rooms in that laboratory with no windows and no numbers on the doors.',
    back: 'You came back. I wasn’t sure anyone ever comes back.',
    chat2:
      'I counted the cages at the laboratory today. There were more than yesterday.',
    plea: 'I’m Angelica. I work at the Stafford laboratory. I’ve seen what they do there. I can’t go back.',
    tell1: {
      kind: 'dialogue',
      line: 'Six years I’ve worked in that laboratory. Here — my pass. Ignore the date. They reprint them.',
    },
    tell2: {
      kind: 'dialogue',
      line: 'The man at the gate? Grey coat? Just… security. He asks everyone questions.',
    },
  },
  nathan: {
    id: 'nathan',
    name: 'Nathan McLeod',
    role: 'Leader',
    coat: '#2f3a3f',
    hair: '#7a3a22',
    idle: 'pace',
    greet:
      'About time. Right. You’ve got paper, we’ve got a board. Let’s see it.',
    quirk:
      'Talk, talk, talk. We should be hitting them now, while they’re still asleep.',
    chat: 'The docks never sleep. Neither do I, much. Sleep\u2019s for people with nothing to lose.',
    back: 'Good. You’re alive. Now let’s get to work.',
    chat2:
      'The dockers are ready when we are. Say the word and every crane on the river stops.',
    plea: 'McLeod. Nathan. Docker. The union’s been rounded up and I’m next. You’ll want me on your side.',
    tell1: {
      kind: 'dialogue',
      line: 'We should move all this to the docks. Tonight. I know a warehouse. Safe as houses.',
    },
    tell2: {
      kind: 'dialogue',
      line: 'Every name I gave you? Lifted. All of them. Except me. Aye, I’m careful.',
    },
  },
  divine: {
    id: 'divine',
    name: 'Divine Gayle',
    role: 'Intel gatherer',
    coat: '#5b2f3a',
    hair: '#2a1c14',
    idle: 'still',
    greet:
      'Darling! You look dreadful. Colonel Ashworth spilled his port on me last night. Vile man.',
    quirk:
      'Excuse me — “No, sweetheart, Mummy will be home soon. Yes. Teeth brushed.” — Sorry. My little ones.',
    chat: 'One smiles, one listens, one remembers. Terribly tiring, darling. Terribly.',
    back: 'Darling, you’re soaked through. Dreadful weather for treason.',
    chat2:
      'Lady Pattinson wore the same dress twice this week. The Committee must be feeling the pinch.',
    plea: 'Divine Gayle. You’ll have heard the name. I hear things at parties you would kill to know. Let me in.',
    tell1: { kind: 'board' },
    tell2: {
      kind: 'dialogue',
      line: 'Collins takes his tea at four, always the same café. One hears things. One hears everything.',
    },
  },
  doc: {
    id: 'doc',
    name: 'Dr Vincent Porter-Smythe',
    role: 'Strategist',
    coat: '#4e4436',
    hair: '#d6d0c4',
    idle: 'wander',
    greet:
      'Ah, splendid. Do mind the arch — second century. Older than the regime by a comfortable margin.',
    quirk:
      'Victorian brick, this. Sound work. And beneath it, Roman. Do you know what the Committee did to Silbury Hill?',
    chat: 'History is the one thing they cannot confiscate. They are certainly trying.',
    back: 'Ah. Mud from the Cotswolds, if I’m not mistaken. Oolitic limestone. Splendid.',
    chat2:
      'They’ve closed the Ashmolean. ‘Reorganising the collections.’ Burning them, more like.',
    plea: 'Porter-Smythe. Archaeologist, University of Reading. They’ve sealed my department. I know these tunnels.',
    tell1: {
      kind: 'dialogue',
      line: 'I’ve mapped every tunnel down here. Every one. Odd — I could have sworn I had two copies.',
    },
    tell2: {
      kind: 'dialogue',
      line: 'The purge took Hartley, Mbeki, the Lowes… and somehow not me. One doesn’t ask why.',
    },
  },
  paula: {
    id: 'paula',
    name: 'Paula Jones',
    role: 'Organiser of the hideouts',
    coat: '#5a4a3a',
    hair: '#8c8478',
    idle: 'wander',
    greet:
      'Oh, love. Look at you. Have you eaten? You haven’t. Sit. Take a tin with you after.',
    quirk:
      'That’s my Gethin and my Carys. Both working for them now. Both. I don’t know where I went wrong.',
    chat: 'There\u2019s soup on. There\u2019s always soup on. Nobody goes up those steps hungry.',
    back: 'Oh, thank goodness. Sit down, love, and I’ll put the kettle on.',
    chat2: 'Carys rang. She’s been promoted. I didn’t know what to say to her.',
    plea: 'I’m Paula. I can cook, I can stock a larder, and I can keep my mouth shut. Please, love. Just for tonight.',
    tell1: {
      kind: 'dialogue',
      line: 'Which way are you heading next, love? Just so I know where to send the food.',
    },
    tell2: {
      kind: 'dialogue',
      line: 'The supply run? Tuesday. Same as always. Why — was there a sweep on Tuesday?',
    },
  },
}

export const MEMBER_IDS = Object.keys(MEMBERS)
