/**
 * Perfect World Lyto-style 50 Animated Emoticons (10 x 5 classic grid)
 * Safe, deterministic token rendering ([pw:01] .. [pw:50]) with shared GPU-cached SVG gradients.
 */
(() => {
  "use strict";

  const TOKEN_RE = /\[pw:(0[1-9]|[1-4][0-9]|50)\]/g;
  const EXACT_CODE_RE = /^(0[1-9]|[1-4][0-9]|50)$/;
  const QUICK_CODES = Object.freeze(["01", "25", "23", "46", "44", "48"]);

  const DEFS_SVG = `
    <svg id="pwEmoteDefs" class="pw-svg-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="pwGradY" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stop-color="#fff9c4"/>
          <stop offset="38%" stop-color="#fde047"/>
          <stop offset="78%" stop-color="#f59e0b"/>
          <stop offset="100%" stop-color="#b45309"/>
        </radialGradient>
        <radialGradient id="pwGradO" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stop-color="#fed7aa"/>
          <stop offset="42%" stop-color="#fb923c"/>
          <stop offset="82%" stop-color="#ea580c"/>
          <stop offset="100%" stop-color="#9a3412"/>
        </radialGradient>
        <radialGradient id="pwGradSick" cx="42%" cy="24%" r="75%">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="38%" stop-color="#0284c7"/>
          <stop offset="68%" stop-color="#facc15"/>
          <stop offset="100%" stop-color="#a16207"/>
        </radialGradient>
        <radialGradient id="pwGradRed" cx="34%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#fca5a5"/>
          <stop offset="45%" stop-color="#ef4444"/>
          <stop offset="100%" stop-color="#991b1b"/>
        </radialGradient>
        <linearGradient id="pwGradGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fef08a"/>
          <stop offset="48%" stop-color="#facc15"/>
          <stop offset="100%" stop-color="#ca8a04"/>
        </linearGradient>
        <radialGradient id="pwGradPoop" cx="38%" cy="28%" r="72%">
          <stop offset="0%" stop-color="#fde68a"/>
          <stop offset="50%" stop-color="#d97706"/>
          <stop offset="100%" stop-color="#78350f"/>
        </radialGradient>
        <linearGradient id="pwGradTear" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#bae6fd"/>
          <stop offset="100%" stop-color="#0ea5e9"/>
        </linearGradient>
      </defs>
    </svg>`;

  const ORB_Y =
    `<circle cx="32" cy="32" r="27" fill="url(#pwGradY)" stroke="#854d0e" stroke-width="2.2"/>` +
    `<ellipse cx="23" cy="18" rx="9.5" ry="4.8" transform="rotate(-24 23 18)" fill="#ffffff" opacity="0.46"/>`;
  const ORB_O =
    `<circle cx="32" cy="32" r="27" fill="url(#pwGradO)" stroke="#7c2d12" stroke-width="2.2"/>` +
    `<ellipse cx="23" cy="18" rx="9.5" ry="4.8" transform="rotate(-24 23 18)" fill="#ffffff" opacity="0.38"/>`;
  const ORB_SICK =
    `<circle cx="32" cy="32" r="27" fill="url(#pwGradSick)" stroke="#0f4c5c" stroke-width="2.2"/>` +
    `<ellipse cx="23" cy="18" rx="9.5" ry="4.8" transform="rotate(-24 23 18)" fill="#ffffff" opacity="0.34"/>`;
  const BLUSH =
    `<ellipse cx="16.5" cy="38" rx="5.2" ry="3.2" fill="#f43f5e" opacity="0.45"/>` +
    `<ellipse cx="47.5" cy="38" rx="5.2" ry="3.2" fill="#f43f5e" opacity="0.45"/>`;
  const SIGN_CARD =
    `<rect x="10" y="34" width="44" height="22" rx="4" fill="#fffbeb" stroke="#78350f" stroke-width="2"/>` +
    `<circle cx="14" cy="40" r="3.6" fill="#fde047" stroke="#854d0e" stroke-width="1.5"/>` +
    `<circle cx="50" cy="40" r="3.6" fill="#fde047" stroke="#854d0e" stroke-width="1.5"/>`;

  // Exact 50 emoticons mapped 1-to-1 to the 10x5 Perfect World Lyto grid
  const RAW_EMOTES = [
    // Row 1 (01-10)
    {
      code: "01",
      anim: "bounce",
      id: "Senyum",
      en: "Smile",
      svg: `${ORB_Y}<g class="pw-part-blink"><circle cx="22" cy="25" r="3.5" fill="#1c1917"/><circle cx="23" cy="23.8" r="1.1" fill="#fff"/><circle cx="42" cy="25" r="3.5" fill="#1c1917"/><circle cx="43" cy="23.8" r="1.1" fill="#fff"/></g><path d="M18 37 Q32 50 46 37" fill="none" stroke="#1c1917" stroke-width="2.8" stroke-linecap="round"/>`
    },
    {
      code: "02",
      anim: "laugh",
      id: "Ngakak",
      en: "Big Laugh",
      svg: `${ORB_Y}<path d="M16 23 Q22 17 28 23 M36 23 Q42 17 48 23" fill="none" stroke="#1c1917" stroke-width="3" stroke-linecap="round"/><g class="pw-part-mouth"><path d="M14 31 Q32 28 50 31 Q50 53 32 53 Q14 53 14 31 Z" fill="#991b1b" stroke="#1c1917" stroke-width="2.2"/><path d="M22 48 Q32 41 42 48 Q32 53 22 48 Z" fill="#fb7185"/><path d="M16 31 Q32 29 48 31 L46 35 Q32 33 18 35 Z" fill="#ffffff"/></g>`
    },
    {
      code: "03",
      anim: "wink",
      id: "Kedip",
      en: "Wink",
      svg: `${ORB_Y}${BLUSH}<circle cx="22" cy="26" r="6" fill="#fff" stroke="#1c1917" stroke-width="2"/><circle cx="23" cy="26" r="2.8" fill="#1c1917"/><path class="pw-part-wink" d="M35 26 Q42 20 48 26" fill="none" stroke="#1c1917" stroke-width="3" stroke-linecap="round"/><path d="M22 41 Q33 49 44 39" fill="none" stroke="#1c1917" stroke-width="2.6" stroke-linecap="round"/>`
    },
    {
      code: "04",
      anim: "sway",
      id: "Manis",
      en: "Sweet Smile",
      svg: `${ORB_Y}${BLUSH}<g class="pw-part-blink"><circle cx="22" cy="27" r="3.4" fill="#1c1917"/><circle cx="42" cy="27" r="3.4" fill="#1c1917"/></g><path d="M24 41 Q32 47 40 41" fill="none" stroke="#1c1917" stroke-width="2.6" stroke-linecap="round"/>`
    },
    {
      code: "05",
      anim: "shake",
      id: "Kesal",
      en: "Grumpy",
      svg: `${ORB_O}<path d="M14 21 L27 26 M50 21 L37 26" stroke="#1c1917" stroke-width="3.2" stroke-linecap="round"/><circle cx="22" cy="29" r="3.8" fill="#1c1917"/><circle cx="23" cy="27.8" r="1.1" fill="#fff"/><circle cx="42" cy="29" r="3.8" fill="#1c1917"/><circle cx="43" cy="27.8" r="1.1" fill="#fff"/><path d="M22 46 Q32 39 42 46" fill="none" stroke="#1c1917" stroke-width="2.8" stroke-linecap="round"/>`
    },
    {
      code: "06",
      anim: "rage",
      id: "Amarah",
      en: "Furious",
      svg: `${ORB_Y}<path d="M12 18 L27 24 M52 18 L37 24" stroke="#1c1917" stroke-width="3.4" stroke-linecap="round"/><circle cx="22" cy="26" r="5.2" fill="#fff" stroke="#1c1917" stroke-width="2"/><circle cx="23" cy="26" r="2.2" fill="#1c1917"/><circle cx="42" cy="26" r="5.2" fill="#fff" stroke="#1c1917" stroke-width="2"/><circle cx="41" cy="26" r="2.2" fill="#1c1917"/><g class="pw-part-mouth"><path d="M15 36 Q32 33 49 36 L47 51 Q32 54 17 51 Z" fill="#991b1b" stroke="#1c1917" stroke-width="2"/><path d="M17 37 L47 37 L45 42 L19 42 Z M19 46 L45 46 L44 50 L20 50 Z" fill="#fff"/><path d="M25 37 V50 M32 37 V50 M39 37 V50" stroke="#78350f" stroke-width="1.4"/></g>`
    },
    {
      code: "07",
      anim: "rage",
      id: "Murka",
      en: "Enraged",
      svg: `${ORB_O}<path d="M15 20 L29 25 L16 29 M49 20 L35 25 L48 29" fill="none" stroke="#1c1917" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path class="pw-part-mouth" d="M16 47 Q32 29 48 47 Q44 53 32 51 Q20 53 16 47 Z" fill="#991b1b" stroke="#1c1917" stroke-width="2.2"/>`
    },
    {
      code: "08",
      anim: "sway",
      id: "Malu",
      en: "Bashful",
      svg: `${ORB_Y}${BLUSH}<path d="M18 19 Q23 17 26 20 M38 20 Q41 17 46 19" fill="none" stroke="#1c1917" stroke-width="2.2" stroke-linecap="round"/><circle cx="22" cy="27" r="3" fill="#1c1917"/><circle cx="40" cy="27" r="3" fill="#1c1917"/><path d="M26 42 Q31 45 36 42" fill="none" stroke="#1c1917" stroke-width="2.4" stroke-linecap="round"/>`
    },
    {
      code: "09",
      anim: "sway",
      id: "Sedih",
      en: "Worried",
      svg: `${ORB_Y}<path d="M15 24 Q21 20 26 18 M49 24 Q43 20 38 18" fill="none" stroke="#1c1917" stroke-width="2.4" stroke-linecap="round"/><g class="pw-part-blink"><circle cx="22" cy="28" r="3.2" fill="#1c1917"/><circle cx="42" cy="28" r="3.2" fill="#1c1917"/></g><path d="M22 46 Q32 39 42 46" fill="none" stroke="#1c1917" stroke-width="2.6" stroke-linecap="round"/>`
    },
    {
      code: "10",
      anim: "shake",
      id: "Kaget",
      en: "Shocked",
      svg: `${ORB_Y}<circle cx="22" cy="24" r="6.5" fill="#fff" stroke="#1c1917" stroke-width="2"/><circle cx="22" cy="24" r="1.8" fill="#1c1917"/><circle cx="42" cy="24" r="6.5" fill="#fff" stroke="#1c1917" stroke-width="2"/><circle cx="42" cy="24" r="1.8" fill="#1c1917"/><rect class="pw-part-mouth" x="20" y="36" width="24" height="14" rx="5" fill="#991b1b" stroke="#1c1917" stroke-width="2.2"/><rect x="22" y="37.5" width="20" height="3.2" rx="1" fill="#fff"/><rect x="22" y="45" width="20" height="3" rx="1" fill="#fff"/>`
    },

    // Row 2 (11-20)
    {
      code: "11",
      anim: "shake",
      id: "Panik",
      en: "Panic Sweat",
      svg: `${ORB_O}<circle cx="22" cy="23" r="6.2" fill="#fff" stroke="#1c1917" stroke-width="2"/><circle cx="22" cy="23" r="1.6" fill="#1c1917"/><circle cx="42" cy="23" r="6.2" fill="#fff" stroke="#1c1917" stroke-width="2"/><circle cx="42" cy="23" r="1.6" fill="#1c1917"/><rect x="19" y="39" width="26" height="10" rx="5" fill="#ea580c" stroke="#1c1917" stroke-width="2"/><line x1="21" y1="44" x2="43" y2="44" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path class="pw-part-sweat" d="M51 22 C54 27 56 31 53.5 34.5 A3.4 3.4 0 1 1 48.5 34.5 C46.5 31 48.5 27 51 22 Z" fill="url(#pwGradTear)" stroke="#0369a1" stroke-width="1.3"/>`
    },
    {
      code: "12",
      anim: "sway",
      id: "Menangis",
      en: "Tearful",
      svg: `${ORB_Y}<circle cx="22" cy="25" r="6" fill="#fff" stroke="#1c1917" stroke-width="2"/><circle cx="23" cy="25" r="2.6" fill="#1c1917"/><circle cx="42" cy="25" r="6" fill="#fff" stroke="#1c1917" stroke-width="2"/><circle cx="41" cy="25" r="2.6" fill="#1c1917"/><path class="pw-part-tears" d="M44 29 Q51 35 47 42 Q43 38 44 29 Z" fill="url(#pwGradTear)" stroke="#0284c7" stroke-width="1.2"/><path d="M22 46 Q32 40 42 46" fill="none" stroke="#1c1917" stroke-width="2.6" stroke-linecap="round"/>`
    },
    {
      code: "13",
      anim: "bounce",
      id: "Menggerutu",
      en: "Pouting Puff",
      svg: `${ORB_Y}<path d="M16 14 L27 19 M48 14 L37 19" stroke="#1c1917" stroke-width="3.2" stroke-linecap="round"/><ellipse cx="22" cy="21" rx="4" ry="2.2" fill="#1c1917"/><ellipse cx="42" cy="21" rx="4" ry="2.2" fill="#1c1917"/><path d="M26 28 Q32 25 38 28" fill="none" stroke="#1c1917" stroke-width="2.2" stroke-linecap="round"/>`
    },
    {
      code: "14",
      anim: "cry",
      id: "Mewek Deras",
      en: "Bawling",
      svg: `${ORB_Y}<g class="pw-part-tears"><path d="M17 24 H25 V54 H15 Z" fill="url(#pwGradTear)" opacity="0.9"/><path d="M39 24 H47 V54 H49 Z" fill="url(#pwGradTear)" opacity="0.9"/></g><path d="M14 23 L26 20 M50 23 L38 20" stroke="#1c1917" stroke-width="3" stroke-linecap="round"/><path class="pw-part-mouth" d="M20 48 Q32 26 44 48 Q32 54 20 48 Z" fill="#991b1b" stroke="#1c1917" stroke-width="2.2"/>`
    },
    {
      code: "15",
      anim: "heart",
      id: "Naksir Ngiler",
      en: "Heart Eyes Drool",
      svg: `${ORB_Y}${BLUSH}<g class="pw-part-hearts"><path d="M21 29 C14 23 14 15 21 19 C28 15 28 23 21 29 Z" fill="url(#pwGradRed)"/><path d="M43 29 C36 23 36 15 43 19 C50 15 50 23 43 29 Z" fill="url(#pwGradRed)"/></g><path d="M20 40 Q32 48 44 40" fill="none" stroke="#1c1917" stroke-width="2.6" stroke-linecap="round"/><path class="pw-part-sweat" d="M39 42 H45 V53 A3 3 0 0 1 39 53 Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.2"/>`
    },
    {
      code: "16",
      anim: "blink",
      id: "Melongo",
      en: "Blank Stare",
      svg: `${ORB_Y}<g class="pw-part-blink"><circle cx="22" cy="25" r="6.5" fill="#fff" stroke="#1c1917" stroke-width="2"/><circle cx="22" cy="25" r="2.2" fill="#1c1917"/><circle cx="42" cy="25" r="6.5" fill="#fff" stroke="#1c1917" stroke-width="2"/><circle cx="42" cy="25" r="2.2" fill="#1c1917"/></g><circle cx="32" cy="43" r="3" fill="#9a3412"/>`
    },
    {
      code: "17",
      anim: "sway",
      id: "Siul Polos",
      en: "Whistling",
      svg: `${ORB_Y}<path d="M16 17 Q21 14 26 17 M38 17 Q43 14 48 17" fill="none" stroke="#1c1917" stroke-width="2.2" stroke-linecap="round"/><circle cx="22" cy="25" r="5.5" fill="#fff" stroke="#1c1917" stroke-width="2"/><circle cx="20" cy="23.5" r="2.2" fill="#1c1917"/><circle cx="40" cy="25" r="5.5" fill="#fff" stroke="#1c1917" stroke-width="2"/><circle cx="38" cy="23.5" r="2.2" fill="#1c1917"/><ellipse class="pw-part-mouth" cx="35" cy="43" rx="3.4" ry="4.2" fill="#b45309" stroke="#1c1917" stroke-width="1.8"/>`
    },
    {
      code: "18",
      anim: "sweat",
      id: "Keringat Dingin",
      en: "Sweatdrop",
      svg: `${ORB_Y}<path d="M22 25 Q26 21 30 25 M38 25 Q42 21 46 25" fill="none" stroke="#1c1917" stroke-width="2.6" stroke-linecap="round"/><circle cx="34" cy="36" r="2.2" fill="#1c1917"/><path class="pw-part-sweat" d="M13 13 C18 19 20 24 16.5 29 A6 6 0 1 1 8.5 29 C5 24 8 19 13 13 Z" fill="#38bdf8" stroke="#0369a1" stroke-width="1.6"/>`
    },
    {
      code: "19",
      anim: "sway",
      id: "Sinis",
      en: "Unimpressed",
      svg: `${ORB_Y}<line x1="14" y1="22" x2="29" y2="21" stroke="#1c1917" stroke-width="3" stroke-linecap="round"/><line x1="36" y1="21" x2="50" y2="20" stroke="#1c1917" stroke-width="3" stroke-linecap="round"/><ellipse cx="22" cy="25" rx="5.5" ry="3.2" fill="#fff" stroke="#1c1917" stroke-width="1.8"/><circle cx="23.5" cy="25" r="1.9" fill="#1c1917"/><ellipse cx="42" cy="24" rx="5.5" ry="3.2" fill="#fff" stroke="#1c1917" stroke-width="1.8"/><circle cx="43.5" cy="24" r="1.9" fill="#1c1917"/><path d="M23 44 Q35 43 45 38" fill="none" stroke="#1c1917" stroke-width="2.8" stroke-linecap="round"/>`
    },
    {
      code: "20",
      anim: "wobble",
      id: "Pingsan",
      en: "Dizzy Pale",
      svg: `${ORB_SICK}<path d="M15 20 L26 22 M49 20 L38 22 M28 11 V18 M34 10 V19 M40 12 V18" stroke="#0f172a" stroke-width="2.1" stroke-linecap="round"/><ellipse cx="22" cy="29" rx="6" ry="5" fill="#fff" stroke="#1c1917" stroke-width="1.8"/><circle cx="22" cy="30" r="2" fill="#1c1917"/><ellipse cx="42" cy="29" rx="6" ry="5" fill="#fff" stroke="#1c1917" stroke-width="1.8"/><circle cx="42" cy="30" r="2" fill="#1c1917"/><path d="M24 44 Q28 41 32 44 Q36 47 40 44" fill="none" stroke="#1c1917" stroke-width="2.4" stroke-linecap="round"/>`
    },

    // Row 3 (21-30)
    {
      code: "21",
      anim: "blink",
      id: "Bosan",
      en: "Sleepy Bored",
      svg: `${ORB_Y}<ellipse cx="22" cy="27" rx="6" ry="5.5" fill="#fff" stroke="#1c1917" stroke-width="1.8"/><path d="M16 25 H28" stroke="#1c1917" stroke-width="2.4"/><circle cx="22" cy="28" r="2" fill="#1c1917"/><ellipse cx="42" cy="27" rx="6" ry="5.5" fill="#fff" stroke="#1c1917" stroke-width="1.8"/><path d="M36 25 H48" stroke="#1c1917" stroke-width="2.4"/><circle cx="42" cy="28" r="2" fill="#1c1917"/><path d="M24 45 H40" stroke="#1c1917" stroke-width="2.4" stroke-linecap="round"/>`
    },
    {
      code: "22",
      anim: "zzz",
      id: "Ketiduran",
      en: "Sleeping Zzz",
      svg: `${ORB_Y}${BLUSH}<path d="M17 29 Q22 33 27 29 M37 29 Q42 33 47 29" fill="none" stroke="#1c1917" stroke-width="2.4" stroke-linecap="round"/><path d="M27 45 Q32 48 37 45" fill="none" stroke="#1c1917" stroke-width="2.2" stroke-linecap="round"/><g class="pw-part-zzz"><text x="41" y="18" font-size="13" font-weight="900" fill="#1e293b">Z</text><text x="49" y="11" font-size="10" font-weight="900" fill="#475569">z</text></g><path class="pw-part-sweat" d="M35 46 L42 54 A3 3 0 0 1 35 54 Z" fill="#e0f2fe" stroke="#38bdf8" stroke-width="1.2"/>`
    },
    {
      code: "23",
      anim: "sway",
      id: "Bunga Mawar",
      en: "Red Rose",
      svg: `<g class="pw-part-sway"><path d="M32 34 V58" stroke="#15803d" stroke-width="4" stroke-linecap="round"/><path d="M32 48 C20 46 18 39 29 44 M32 51 C44 49 46 42 35 47" fill="#22c55e" stroke="#14532d" stroke-width="1.4"/><path d="M20 20 C20 10 44 10 44 20 C44 33 36 37 32 37 C28 37 20 33 20 20 Z" fill="url(#pwGradRed)" stroke="#7f1d1d" stroke-width="2"/><path d="M25 18 Q32 25 39 18 M28 14 Q32 19 36 14" fill="none" stroke="#fecaca" stroke-width="2" stroke-linecap="round"/></g>`
    },
    {
      code: "24",
      anim: "shake",
      id: "Pusing Marah",
      en: "Tantrum",
      svg: `${ORB_Y}<path d="M16 17 L27 22 M48 17 L37 22" stroke="#1c1917" stroke-width="2.8" stroke-linecap="round"/><path d="M19 25 Q23 23 26 25 M38 25 Q41 23 45 25" fill="none" stroke="#1c1917" stroke-width="2.2" stroke-linecap="round"/><g class="pw-part-spin" style="transform-origin:24px 42px"><circle cx="24" cy="42" r="8" fill="#fef08a" stroke="#92400e" stroke-width="1.8"/><path d="M19 42 C21 37 27 37 28 42 C28 46 21 46 22 41" fill="none" stroke="#ea580c" stroke-width="2.4" stroke-linecap="round"/></g><g class="pw-part-spin" style="transform-origin:40px 42px"><circle cx="40" cy="42" r="8" fill="#fef08a" stroke="#92400e" stroke-width="1.8"/><path d="M35 42 C37 37 43 37 44 42 C44 46 37 46 38 41" fill="none" stroke="#ea580c" stroke-width="2.4" stroke-linecap="round"/></g>`
    },
    {
      code: "25",
      anim: "bounce",
      id: "Mantap!",
      en: "Thumbs Up",
      svg: `${ORB_Y}<path d="M18 22 Q23 16 28 22 M36 22 Q41 16 46 22" fill="none" stroke="#1c1917" stroke-width="2.8" stroke-linecap="round"/><path d="M23 30 H48 Q48 48 34 48 Q23 48 23 30 Z" fill="#dc2626" stroke="#1c1917" stroke-width="2"/><path d="M25 30 H46 V34 H25 Z" fill="#fff"/><g class="pw-part-peek"><rect x="11" y="34" width="11" height="15" rx="4" fill="#fde047" stroke="#854d0e" stroke-width="1.8"/><rect x="14" y="25" width="5.5" height="11" rx="2.7" fill="#fde047" stroke="#854d0e" stroke-width="1.8"/></g>`
    },
    {
      code: "26",
      anim: "bounce",
      id: "Bahagia",
      en: "Happy Blush",
      svg: `${ORB_Y}${BLUSH}<path d="M16 26 Q21 31 27 26 M37 26 Q43 31 48 26" fill="none" stroke="#1c1917" stroke-width="2.6" stroke-linecap="round"/><path d="M22 41 Q32 49 42 41" fill="none" stroke="#1c1917" stroke-width="2.4" stroke-linecap="round"/>`
    },
    {
      code: "27",
      anim: "sway",
      id: "Nyerah",
      en: "White Flag",
      svg: `${ORB_Y}${BLUSH}<path d="M16 25 Q21 30 26 25 M35 25 Q40 30 45 25" fill="none" stroke="#1c1917" stroke-width="2.6" stroke-linecap="round"/><g class="pw-part-peek"><line x1="45" y1="20" x2="45" y2="53" stroke="#451a03" stroke-width="2.6" stroke-linecap="round"/><polygon points="45,20 59,23 58,34 45,32" fill="#ffffff" stroke="#334155" stroke-width="1.8"/></g>`
    },
    {
      code: "28",
      anim: "peek",
      id: "Ngintip",
      en: "Peeking",
      svg: `<g class="pw-part-peek"><path d="M10 56 A22 22 0 0 1 54 56 Z" fill="url(#pwGradY)" stroke="#854d0e" stroke-width="2.2"/><ellipse cx="24" cy="48" rx="6" ry="7" fill="#fff" stroke="#1c1917" stroke-width="1.8"/><circle cx="24" cy="47" r="2.3" fill="#1c1917"/><ellipse cx="40" cy="48" rx="6" ry="7" fill="#fff" stroke="#1c1917" stroke-width="1.8"/><circle cx="40" cy="47" r="2.3" fill="#1c1917"/></g>`
    },
    {
      code: "29",
      anim: "heart",
      id: "Muah",
      en: "Kiss",
      svg: `${ORB_Y}${BLUSH}<path d="M15 26 Q21 20 27 26 M37 26 Q43 20 49 26" fill="none" stroke="#1c1917" stroke-width="2.6" stroke-linecap="round"/><path class="pw-part-hearts" d="M26 42 Q32 37 38 42 Q32 49 26 42 Z" fill="#ef4444" stroke="#991b1b" stroke-width="1.5"/>`
    },
    {
      code: "30",
      anim: "bounce",
      id: "Hoki!",
      en: "Good Karma",
      svg: `<g class="pw-part-bounce"><circle cx="32" cy="24" r="19" fill="url(#pwGradY)" stroke="#854d0e" stroke-width="2"/><path d="M20 22 Q24 18 28 22 M36 22 Q40 18 44 22" fill="none" stroke="#1c1917" stroke-width="2.4" stroke-linecap="round"/>${SIGN_CARD}<text x="32" y="50" text-anchor="middle" font-size="14" font-weight="800" fill="#dc2626">人品</text></g>`
    },

    // Row 4 (31-40)
    {
      code: "31",
      anim: "sway",
      id: "Diam Malu",
      en: "Mute Blush",
      svg: `${ORB_Y}<ellipse cx="32" cy="29" rx="16" ry="9" fill="#fb7185" opacity="0.48"/><ellipse cx="22" cy="26" rx="2.4" ry="1.6" fill="#78350f" opacity="0.72"/><ellipse cx="42" cy="26" rx="2.4" ry="1.6" fill="#78350f" opacity="0.72"/><path d="M27 40 L37 48 M37 40 L27 48" stroke="#1c1917" stroke-width="2.8" stroke-linecap="round"/>`
    },
    {
      code: "32",
      anim: "spin",
      id: "Keliyengan",
      en: "Spiral Dizzy",
      svg: `${ORB_Y}<g class="pw-part-spin" style="transform-origin:22px 26px"><path d="M22 26 C22 23 26 23 26 26 C26 30 18 30 18 25 C18 20 28 20 28 26" fill="none" stroke="#1c1917" stroke-width="2.2" stroke-linecap="round"/></g><g class="pw-part-spin" style="transform-origin:42px 26px"><path d="M42 26 C42 23 46 23 46 26 C46 30 38 30 38 25 C38 20 48 20 48 26" fill="none" stroke="#1c1917" stroke-width="2.2" stroke-linecap="round"/></g><path d="M18 45 L24 41 L30 46 L36 41 L42 46 L47 42" fill="none" stroke="#1c1917" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`
    },
    {
      code: "33",
      anim: "squish",
      id: "Kocak!",
      en: "Golden Swirl",
      svg: `<g class="pw-part-bounce"><ellipse cx="32" cy="50" rx="22" ry="7.5" fill="url(#pwGradPoop)" stroke="#78350f" stroke-width="2"/><ellipse cx="32" cy="40" rx="17" ry="7" fill="url(#pwGradPoop)" stroke="#78350f" stroke-width="2"/><ellipse cx="32" cy="30" rx="12" ry="6" fill="url(#pwGradPoop)" stroke="#78350f" stroke-width="2"/><path d="M26 24 Q33 10 38 22 Q33 27 26 24 Z" fill="url(#pwGradPoop)" stroke="#78350f" stroke-width="2"/><ellipse cx="24" cy="31" rx="4" ry="1.8" fill="#fff" opacity="0.45"/></g>`
    },
    {
      code: "34",
      anim: "heart",
      id: "Tergila-gila",
      en: "Lovestruck",
      svg: `${ORB_Y}<g class="pw-part-hearts"><path d="M21 29 C14 23 14 15 21 19 C28 15 28 23 21 29 Z" fill="url(#pwGradRed)"/><path d="M43 29 C36 23 36 15 43 19 C50 15 50 23 43 29 Z" fill="url(#pwGradRed)"/></g><path d="M21 42 Q32 50 43 42" fill="none" stroke="#1c1917" stroke-width="2.6" stroke-linecap="round"/><path class="pw-part-sweat" d="M35 45 H41 V56 A3 3 0 0 1 35 56 Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.2"/>`
    },
    {
      code: "35",
      anim: "cool",
      id: "Keren",
      en: "Cool Shades",
      svg: `${ORB_Y}<g class="pw-part-sparkle"><polygon points="10,20 30,22 28,33 12,31" fill="#0f172a" stroke="#475569" stroke-width="1.5"/><polygon points="33,22 52,18 50,29 35,32" fill="#0f172a" stroke="#475569" stroke-width="1.5"/><line x1="29" y1="24" x2="34" y2="24" stroke="#0f172a" stroke-width="2.4"/><line x1="15" y1="22" x2="21" y2="29" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round"/></g><path d="M24 44 Q37 47 45 41" fill="none" stroke="#1c1917" stroke-width="2.6" stroke-linecap="round"/>`
    },
    {
      code: "36",
      anim: "wave",
      id: "Dadah",
      en: "Wave Bye",
      svg: `${ORB_Y}<path d="M16 25 Q20 29 24 25 M31 25 Q35 29 39 25" fill="none" stroke="#1c1917" stroke-width="2.4" stroke-linecap="round"/><circle cx="29" cy="40" r="2.2" fill="#1c1917"/><g class="pw-part-peek"><path d="M40 36 L44 26 L49 28 L47 37 L53 31 L56 35 L49 45 Q44 50 38 45 Z" fill="#fde047" stroke="#854d0e" stroke-width="1.8" stroke-linejoin="round"/></g>`
    },
    {
      code: "37",
      anim: "sway",
      id: "Males",
      en: "Unfazed",
      svg: `${ORB_Y}<circle cx="22" cy="28" r="6" fill="#fff" stroke="#1c1917" stroke-width="1.8"/><path d="M16 25 H28" stroke="#1c1917" stroke-width="2.2"/><circle cx="24" cy="29" r="1.9" fill="#1c1917"/><circle cx="42" cy="28" r="6" fill="#fff" stroke="#1c1917" stroke-width="1.8"/><path d="M36 25 H48" stroke="#1c1917" stroke-width="2.2"/><circle cx="44" cy="29" r="1.9" fill="#1c1917"/><path d="M27 45 H37" stroke="#1c1917" stroke-width="2.4" stroke-linecap="round"/>`
    },
    {
      code: "38",
      anim: "sway",
      id: "Sombong",
      en: "Smug Tilt",
      svg: `${ORB_Y}<path d="M17 18 L27 21 M36 22 L46 18" stroke="#1c1917" stroke-width="2.5" stroke-linecap="round"/><circle cx="22" cy="26" r="3" fill="#1c1917"/><circle cx="41" cy="27" r="3" fill="#1c1917"/><path d="M25 41 Q35 45 43 37" fill="none" stroke="#1c1917" stroke-width="2.5" stroke-linecap="round"/>`
    },
    {
      code: "39",
      anim: "blink",
      id: "Curiga",
      en: "Suspicious",
      svg: `${ORB_Y}<circle cx="23" cy="28" r="6" fill="#fff" stroke="#1c1917" stroke-width="1.8"/><circle cx="26" cy="27" r="2.2" fill="#1c1917"/><circle cx="42" cy="27" r="6.8" fill="#fff" stroke="#1c1917" stroke-width="1.8"/><circle cx="45" cy="25" r="2.2" fill="#1c1917"/><path d="M26 44 Q33 41 40 45" fill="none" stroke="#1c1917" stroke-width="2.3" stroke-linecap="round"/>`
    },
    {
      code: "40",
      anim: "giggle",
      id: "Cekikikan",
      en: "Giggle",
      svg: `${ORB_Y}${BLUSH}<path d="M18 25 Q23 19 28 25 M36 25 Q41 19 46 25" fill="none" stroke="#1c1917" stroke-width="2.6" stroke-linecap="round"/><g class="pw-part-giggle"><path d="M24 39 Q34 34 44 43 Q43 52 30 52 Q22 50 24 39 Z" fill="#fde047" stroke="#854d0e" stroke-width="2"/></g>`
    },

    // Row 5 (41-50)
    {
      code: "41",
      anim: "shake",
      id: "Disegel",
      en: "Sealed Mouth",
      svg: `${ORB_Y}<circle cx="22" cy="24" r="3.4" fill="#1c1917"/><circle cx="42" cy="24" r="3.4" fill="#1c1917"/><g class="pw-part-shake"><polygon points="18,38 46,48 43,53 15,43" fill="#fff" stroke="#94a3b8" stroke-width="1.3"/><polygon points="46,38 18,48 21,53 49,43" fill="#fff" stroke="#94a3b8" stroke-width="1.3"/></g><path class="pw-part-sweat" d="M49 12 C52 16 53 20 50.5 23 A3 3 0 1 1 46.5 23 C44.5 20 46.5 16 49 12 Z" fill="#38bdf8" stroke="#0369a1" stroke-width="1.2"/>`
    },
    {
      code: "42",
      anim: "bounce",
      id: "Hebat!",
      en: "Respect",
      svg: `${ORB_Y}<path d="M15 20 L27 24 M49 20 L37 24" stroke="#1c1917" stroke-width="2.8" stroke-linecap="round"/><circle cx="23" cy="27" r="3" fill="#1c1917"/><circle cx="41" cy="27" r="3" fill="#1c1917"/><path d="M27 44 Q33 41 39 43" fill="none" stroke="#1c1917" stroke-width="2.4" stroke-linecap="round"/><g class="pw-part-peek"><rect x="11" y="34" width="11" height="15" rx="4" fill="#fde047" stroke="#854d0e" stroke-width="1.8"/><rect x="14" y="25" width="5.5" height="11" rx="2.7" fill="#fde047" stroke="#854d0e" stroke-width="1.8"/></g>`
    },
    {
      code: "43",
      anim: "sweat",
      id: "Waduh!",
      en: "Awkward Sweat",
      svg: `${ORB_Y}<circle cx="22" cy="26" r="6" fill="#fff" stroke="#1c1917" stroke-width="1.8"/><circle cx="22" cy="26" r="1.9" fill="#1c1917"/><circle cx="42" cy="26" r="6" fill="#fff" stroke="#1c1917" stroke-width="1.8"/><circle cx="42" cy="26" r="1.9" fill="#1c1917"/><path d="M22 44 Q34 49 45 41" fill="none" stroke="#1c1917" stroke-width="2.5" stroke-linecap="round"/><path class="pw-part-sweat" d="M15 29 V41 M19 30 V40" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/>`
    },
    {
      code: "44",
      anim: "bounce",
      id: "Ampun / Salut!",
      en: "Respect (Fu)",
      svg: `<g class="pw-part-bounce"><rect x="10" y="9" width="44" height="22" rx="4" fill="#fffbeb" stroke="#78350f" stroke-width="2"/><text x="32" y="25" text-anchor="middle" font-size="16" font-weight="900" fill="#dc2626">服</text><path d="M14 48 A18 18 0 0 1 50 48 V57 H14 Z" fill="url(#pwGradY)" stroke="#854d0e" stroke-width="2"/><circle cx="24" cy="46" r="4.8" fill="#fff" stroke="#1c1917" stroke-width="1.6"/><circle cx="24" cy="46" r="1.8" fill="#1c1917"/><circle cx="40" cy="46" r="4.8" fill="#fff" stroke="#1c1917" stroke-width="1.6"/><circle cx="40" cy="46" r="1.8" fill="#1c1917"/></g>`
    },
    {
      code: "45",
      anim: "sparkle",
      id: "Sultan / Emas!",
      en: "Gold Ingots",
      svg: `<g class="pw-part-sparkle"><path d="M17 18 L43 18 L39 27 L21 27 Z" fill="url(#pwGradGold)" stroke="#92400e" stroke-width="1.6"/><ellipse cx="30" cy="18" rx="7" ry="4" fill="#fef08a" stroke="#b45309" stroke-width="1.4"/><path d="M25 32 L54 32 L49 42 L30 42 Z" fill="url(#pwGradGold)" stroke="#92400e" stroke-width="1.6"/><ellipse cx="39.5" cy="32" rx="8" ry="4.5" fill="#fef08a" stroke="#b45309" stroke-width="1.4"/><path d="M10 43 L44 43 L38 55 L16 55 Z" fill="url(#pwGradGold)" stroke="#92400e" stroke-width="1.8"/><ellipse cx="27" cy="43" rx="9" ry="5" fill="#fef9c3" stroke="#b45309" stroke-width="1.5"/></g>`
    },
    {
      code: "46",
      anim: "sway",
      id: "Mikir",
      en: "Thinking",
      svg: `${ORB_Y}<path d="M16 20 Q21 17 25 20 M37 22 Q41 18 46 21" fill="none" stroke="#1c1917" stroke-width="2.4" stroke-linecap="round"/><circle cx="22" cy="27" r="3.2" fill="#1c1917"/><circle cx="42" cy="27" r="3.2" fill="#1c1917"/><g class="pw-part-peek"><circle cx="31" cy="47" r="8" fill="#fde047" stroke="#854d0e" stroke-width="1.8"/></g>`
    },
    {
      code: "47",
      anim: "giggle",
      id: "Ngikik",
      en: "Snicker",
      svg: `${ORB_Y}<path d="M17 24 Q22 18 27 24 M37 24 Q42 18 47 24" fill="none" stroke="#1c1917" stroke-width="2.6" stroke-linecap="round"/><g class="pw-part-giggle"><path d="M19 42 Q32 31 46 42 Q43 54 31 54 Q18 53 19 42 Z" fill="#fde047" stroke="#854d0e" stroke-width="1.9"/></g>`
    },
    {
      code: "48",
      anim: "heart",
      id: "Cinta / GG",
      en: "Double Hearts",
      svg: `<g class="pw-part-hearts"><path d="M23 39 C7 26 7 12 20 14 C23 15 24 18 25 19 C26 17 28 14 31 14 C44 13 43 27 23 39 Z" fill="url(#pwGradRed)" stroke="#7f1d1d" stroke-width="1.8"/><path d="M41 55 C28 45 28 33 38 34 C41 35 42 37 42 38 C43 37 44 35 47 35 C58 34 57 45 41 55 Z" fill="url(#pwGradRed)" stroke="#7f1d1d" stroke-width="1.7"/></g>`
    },
    {
      code: "49",
      anim: "blink",
      id: "Memelas",
      en: "Pleading",
      svg: `${ORB_Y}<g class="pw-part-blink"><circle cx="22" cy="28" r="6.5" fill="#fff" stroke="#1c1917" stroke-width="1.9"/><circle cx="24" cy="28" r="2.7" fill="#1c1917"/><circle cx="42" cy="28" r="6.5" fill="#fff" stroke="#1c1917" stroke-width="1.9"/><circle cx="40" cy="28" r="2.7" fill="#1c1917"/></g><path d="M24 44 Q32 48 40 44" fill="none" stroke="#1c1917" stroke-width="2.4" stroke-linecap="round"/>`
    },
    {
      code: "50",
      anim: "laugh",
      id: "Nyengir Licik",
      en: "Wicked Grin",
      svg: `${ORB_Y}<path d="M13 21 L27 27 M51 21 L37 27" stroke="#1c1917" stroke-width="3" stroke-linecap="round"/><circle cx="22" cy="28" r="3" fill="#1c1917"/><circle cx="42" cy="28" r="3" fill="#1c1917"/><path class="pw-part-mouth" d="M15 38 Q32 34 49 38 Q48 53 32 53 Q16 53 15 38 Z" fill="#ffffff" stroke="#1c1917" stroke-width="2.2"/><path d="M17 45 H47 M25 37 V52 M33 36 V52 M41 37 V52" stroke="#1c1917" stroke-width="1.5"/>`
    }
  ];

  const EMOTE_MAP = new Map(RAW_EMOTES.map((e) => [e.code, Object.freeze(e)]));
  let defsInjected = false;

  function ensureSharedDefs() {
    if (defsInjected || !document.body) return;
    if (document.getElementById("pwEmoteDefs")) {
      defsInjected = true;
      return;
    }
    const holder = document.createElement("div");
    holder.innerHTML = DEFS_SVG.trim();
    const svg = holder.firstElementChild;
    if (svg) document.body.prepend(svg);
    defsInjected = true;
  }

  function getLang() {
    return window.ChessI18n && window.ChessI18n.getLang ? window.ChessI18n.getLang() : "id";
  }

  function getLabel(code) {
    const def = EMOTE_MAP.get(code);
    if (!def) return "";
    return getLang() === "en" ? def.en : def.id;
  }

  function createEmoteElement(code, { size = "md", decorative = false } = {}) {
    if (!EXACT_CODE_RE.test(code)) return null;
    const def = EMOTE_MAP.get(code);
    if (!def) return null;
    ensureSharedDefs();

    const label = getLabel(code);
    const wrap = document.createElement("span");
    wrap.className = `pw-emote pw-size-${size} pw-anim-${def.anim}`;
    wrap.dataset.pwCode = code;
    if (!decorative) {
      wrap.title = label;
      wrap.setAttribute("aria-label", label);
    } else {
      wrap.setAttribute("aria-hidden", "true");
    }
    // Only hardcoded static SVG table strings are placed here (no user input)
    wrap.innerHTML = `<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">${def.svg}</svg>`;
    return wrap;
  }

  function renderRichText(targetEl, rawText) {
    const text = String(rawText || "");
    const stripped = text.replace(TOKEN_RE, "").trim();
    const matches = text.match(TOKEN_RE) || [];
    const emoteOnly = stripped.length === 0 && matches.length >= 1 && matches.length <= 4;
    const size = emoteOnly ? "lg" : "sm";

    let cursor = 0;
    TOKEN_RE.lastIndex = 0;
    let m;
    while ((m = TOKEN_RE.exec(text)) !== null) {
      if (m.index > cursor) {
        targetEl.appendChild(document.createTextNode(text.slice(cursor, m.index)));
      }
      const node = createEmoteElement(m[1], { size });
      if (node) {
        targetEl.appendChild(node);
      } else {
        targetEl.appendChild(document.createTextNode(m[0]));
      }
      cursor = m.index + m[0].length;
    }
    if (cursor < text.length) {
      targetEl.appendChild(document.createTextNode(text.slice(cursor)));
    }
    return emoteOnly;
  }

  function buildPickerGrid(gridEl, onPick) {
    if (!gridEl) return;
    ensureSharedDefs();
    gridEl.textContent = "";
    RAW_EMOTES.forEach((def) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pw-picker-cell";
      btn.dataset.pwCode = def.code;
      const label = getLabel(def.code);
      btn.title = `${label} [pw:${def.code}]`;
      btn.setAttribute("aria-label", label);
      const em = createEmoteElement(def.code, { size: "picker", decorative: true });
      if (em) btn.appendChild(em);
      btn.addEventListener("click", () => onPick(def.code));
      gridEl.appendChild(btn);
    });
  }

  function refreshPickerLabels(gridEl) {
    if (!gridEl) return;
    gridEl.querySelectorAll(".pw-picker-cell[data-pw-code]").forEach((btn) => {
      const code = btn.dataset.pwCode;
      const label = getLabel(code);
      if (!label) return;
      btn.title = `${label} [pw:${code}]`;
      btn.setAttribute("aria-label", label);
    });
  }

  window.ChessPwEmotes = Object.freeze({
    EMOTES: Object.freeze(RAW_EMOTES.map((e) => Object.freeze({ code: e.code, anim: e.anim, id: e.id, en: e.en }))),
    QUICK_CODES,
    ensureSharedDefs,
    getLabel,
    createEmoteElement,
    renderRichText,
    buildPickerGrid,
    refreshPickerLabels
  });
})();
