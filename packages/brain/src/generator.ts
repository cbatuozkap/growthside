import fs from 'node:fs';
import path from 'node:path';
import {
  type BrandConfig,
  type ClarityLevel,
  DATA_DIR,
  type DynamicVideoPlan,
  type FormatFamily,
  type StateStore,
  getActiveDirectiveText,
  pickNextFormatAndClarity,
  validateDynamicPlan,
} from '@growthside/core';
import { reviewWithRuthlessCritic } from './critic';
import { type LLMProvider, parseJsonSafe } from './llm';

export interface GeneratePlanOptions {
  brand: BrandConfig;
  store: StateStore;
  llm: LLMProvider;
  forcedFormat?: FormatFamily;
  forcedClarity?: ClarityLevel;
  customPrompt?: string;
}

export async function generateApprovedVideoPlan(
  options: GeneratePlanOptions,
): Promise<DynamicVideoPlan> {
  const { brand, store, llm, forcedFormat, forcedClarity, customPrompt } = options;
  const playbook = await store.getPlaybook();

  const picked = pickNextFormatAndClarity(playbook);
  const format = forcedFormat ?? picked.format;
  const clarityLevel = forcedClarity ?? picked.clarityLevel;
  const activeDirectives = getActiveDirectiveText(playbook);
  const clarityRule =
    brand.voice.clarityLevels.find((c) => c.id === clarityLevel)?.rule || '';

  const systemPrompt = `Sen YKSide'ın kreatif içerik yönetmenisin.
YKSide iki parçalı tek ekosistemdir:
1) Chrome Eklentisi: Yan panel (YouTube/dizi durmadan soru çözme), Yeni Sekme (her 3-5 sekmede 3 sn yazım/ezber sorusu), Kapsül (yanlışlarından oluşan tekrar destesi), İlerleme Haritası, Mantar Pano, Deneme Arşivi.
2) Web /odak (ykside.com.tr/odak): Arkadaşlarla ortak masa, ortak sayaç, ortak müzik/ambiyans, sekme dışına kaçanı dürtme, sohbet kilidi, ortak ve senkron Soru Tahtası (Ctrl+V ile soru yapıştırıp birlikte çizme), 7/24 sabit odalar. (Mobil uygulama yolda.)

DİL ANAYASASI:
- ${brand.voice.principles.join('\n- ')}
- Referans gerçek cümleler: ${brand.voice.referenceLines.join(' | ')}
- YASAK: ${brand.voice.bannedPatterns.join(', ')}
- Seslendirme YOK! Ekranda uzun paragraf veya sıkıcı madde listesi yazma; AZ YAZI + ETKİLEŞİMLİ SAHNE (browser_journey, quiz) kullan!

Hedef Format: "${format}"
Hedef Anlatım Derinliği: "${clarityLevel}" (${clarityRule})

Sadece aşağıdaki JSON şemasını döndür:
{
  "dna": {
    "id": "vid-<kısa-slug>",
    "createdAt": "<ISO>",
    "format": "${format}",
    "clarityLevel": "${clarityLevel}",
    "theme": "day" | "night" | "day_to_night",
    "topic": "kısa konu",
    "featureFocus": ["özellik"],
    "hookType": "question" | "relatable_pain" | "contrast" | "trend_twist" | "visual_reveal",
    "targetEmotion": "curiosity" | "relief" | "humor" | "focus" | "challenge",
    "estimatedDurationSec": number (10-26),
    "hypothesis": "Bu videoda neyi test ediyoruz (1 cümle)",
    "isEvergreenRepost": false
  },
  "youtubeTitle": "Doğal, yapay olmayan başlık (#shorts #yks)",
  "youtubeDescription": "1-2 kısa doğal cümle + ykside.com.tr",
  "hashtags": ["#yks", "#shorts", "#ykside"],
  "slides": [
    // 2-4 sahne. Mümkün oldukça "browser_journey" (imleçle + tıkla -> YouTube/Netflix -> YKSide Yeni Sekme -> URL yazımı) veya "quiz" kullan; "statement" en fazla 3-7 kelime olsun!
    // Tipler:
    // 1) { "kind": "statement", "durationSec": 2-3, "theme": "day"|"night", "eyebrow": "KISA", "headline": "3-7 kelimelik keskin cümle", "accentWord": "vurgu" }
    // 2) { "kind": "browser_journey", "durationSec": 7-10, "theme": "day", "eyebrow": "YKSIDE", "headline": "Yeni sekme. Yeni soru.", "tabs": [
    //      { "type": "youtube", "tabTitle": "YouTube", "heading": "Eyüp B. – Konu Anlatımı", "subtitle": "14:32 / 32:10" },
    //      { "type": "netflix", "tabTitle": "Netflix", "heading": "Uzak", "subtitle": "Yeni sezon · Diziler · Filmler", "quote": "Melankolik veya viral kısa bir dizi sözü" },
    //      { "type": "ykside_newtab", "tabTitle": "Yeni Sekme", "heading": "Her 3 sekmede bir", "quizQuestion": "Hangisi doğru yazılır?", "quizOptions": ["herşey", "her şey"], "quizCorrect": "B" },
    //      { "type": "url_typing", "tabTitle": "Odak", "heading": "25:00", "typedUrl": "ykside.com.tr/odak", "subtitle": "Arkadaşlarınla aynı masada" }
    //    ] }
    // 3) { "kind": "quiz", "durationSec": 4-5, "theme": "day"|"night", "eyebrow": "CHROME://NEWTAB", "question": "Hangisi doğru?", "optionA": "...", "optionB": "...", "correct": "B", "footerPill": "AYRI VAKİT: 0 DK" }
    // 4) { "kind": "freeform_meme", "durationSec": 5-8, "theme": "night", "topCaption": "Kısa meme üst yazısı", "visualLabel": "Ortadaki sahne / tepki", "punchline": "Dönüş şakası", "minimalSignoff": "ykside.com.tr" } (Yalnızca SERBEST MEME MODU aktifse veya viral meme istenirse)
    // 5) { "kind": "closing", "durationSec": 2.5-3.5, "theme": "night"|"day", "eyebrow": "TEK HESAP · TAM YANINDA", "cta": "Denemelisin.", "platformsNote": "Chrome Eklentisi · Web Odaları · Mobil Yolda" }
  ]
}`;

  let userPrompt = customPrompt
    ? `Kullanıcının özel isteği: ${customPrompt}`
    : `Bugün için taze, yapay olmayan, az yazılı ve etkileşimli bir YKSide Shorts planı üret.`;

  if (activeDirectives) {
    userPrompt += `\n\nAktif kullanıcı yönlendirmeleri:\n${activeDirectives}`;
  }

  if (playbook.learnedNotes.length > 0) {
    const notesBlock = playbook.learnedNotes
      .map((n) => `- [güven %${Math.round(n.confidence * 100)}] ${n.note}`)
      .join('\n');
    userPrompt += `\n\nSistemin önceki videolardan çıkardığı konsolide dersler (bunları dikkate al):\n${notesBlock}`;
  }

  let plan: DynamicVideoPlan | null = null;
  let revisionsUsed = 0;

  for (let attempt = 0; attempt <= 2; attempt++) {
    const raw = await llm.generate({
      operation: attempt === 0 ? 'generate_plan' : `revise_plan_${attempt}`,
      systemPrompt,
      userPrompt,
      temperature: attempt === 0 ? 0.75 : 0.5,
      jsonMode: true,
    });

    plan = parseJsonSafe<DynamicVideoPlan>(raw);
    plan.revisionsUsed = attempt;
    plan.dna.createdAt = new Date().toISOString();

    const validation = validateDynamicPlan(plan);
    const critic = await reviewWithRuthlessCritic(plan, brand, playbook.criticRules, llm);
    plan.critic = critic;

    if (validation.valid && critic.approved) {
      revisionsUsed = attempt;
      break;
    }

    revisionsUsed = attempt + 1;
    userPrompt = `Önceki plan onaylanmadı.\n\nÖnceki plan:\n${JSON.stringify(plan, null, 2)}\n\nSorunlar:\n- ${[...validation.errors, ...critic.ruleViolations, ...critic.issues].join('\n- ')}\n\nSomut düzeltmeler:\n- ${critic.concreteFixes.join('\n- ')}\n\nDaha az yazı, daha canlı görsel aksiyon ve sıfır yapaylıkla yeniden yaz.`;
  }

  if (!plan) throw new Error('Plan üretilemedi.');
  plan.revisionsUsed = revisionsUsed;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, 'latest-plan.json'), JSON.stringify(plan, null, 2), 'utf8');
  return plan;
}
