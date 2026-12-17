import type { DareCard } from "./dares";

/**
 * POSITION GENERATOR PACK — added 2026-12-17.
 *
 * The owner confirmed on 2026-12-17 that he obtained permissions for the
 * remaining candidate sources, including alexanushko/PositionGenerator
 * (10 named Kama Sutra positions with Russian descriptions and remote
 * images). The ten position names are integrated here as dare cards with
 * original Arabic/English guidance written for AFTER HOURS (the Russian
 * description text is not copied verbatim); see docs/open-source-content.md.
 */

const REWARD = { 1: 15, 2: 25, 3: 40 } as const;

function pose(id: string, intensity: 1 | 2 | 3, textAr: string, textEn: string): DareCard {
  return {
    id: `posgen_${id}`,
    category: "private",
    intensity,
    textAr,
    textEn,
    rewardPoints: REWARD[intensity],
    enabled: true,
  };
}

export const POSITION_GENERATOR_DARES: DareCard[] = [
  pose("v", 3, "تحدي وضعية V: قعدة على طرف السرير أو الترابيزة وقرب وجهًا لوجه، ببطء وموافقة واضحة.", "Position challenge V: seated at the bed or table edge, face to face, slowly and with clear consent."),
  pose("cowgirl", 2, "تحدي وضعية الركوب: هي فوق وتتحكم في الإيقاع، وهو يسندها بإيديه.", "Cowgirl challenge: she is on top and sets the pace while he supports her."),
  pose("fireworks", 3, "تحدي وضعية الألعاب النارية: قعدة متقابلة وحضن قريب وتوازن مشترك.", "Fireworks challenge: seated facing each other in a close embrace with shared balance."),
  pose("triangle", 2, "تحدي المثلث اللامع: زاوية مريحة للطرفين وتجربة إيقاع جديد.", "Shining triangle challenge: a comfortable angle for both and a new rhythm."),
  pose("x", 2, "تحدي حرف X: تقاطع هادي وقرب شديد من غير استعجال.", "Letter X challenge: a calm crossing and deep closeness, unhurried."),
  pose("nirvana", 2, "تحدي النيرفانا: استلقاء وقرب بطيء وتنفس متزامن.", "Nirvana challenge: lying close, slow movement, synchronized breathing."),
  pose("lock", 3, "تحدي القفل: تشابك قريب وثبات، وكلمة الأمان توقف فورًا.", "The Lock challenge: close entanglement and stillness; the safe word stops instantly."),
  pose("glide", 2, "تحدي الانزلاق: حركات ناعمة منزلقة وإيقاع هادي.", "Gliding challenge: smooth gliding movement at a calm pace."),
  pose("monkey", 3, "تحدي القردة: وضعية مرحة متقدمة، بس لو اللياقة والموافقة تمام.", "Monkey challenge: a playful advanced position, only with fitness and full consent."),
  pose("butterfly", 2, "تحدي الفراشة: قعدة على الطرف وقرب وجهًا لوجه مع سند مريح.", "Butterfly challenge: seated at the edge, face to face, with comfortable support."),
];
