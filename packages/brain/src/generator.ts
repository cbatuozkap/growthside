import fs from 'node:fs';
import path from 'node:path';
import {
  type BrandConfig,
  type ClarityLevel,
  DATA_DIR,
  type DynamicVideoPlan,
  type FormatFamily,
  REPO_ROOT,
  type StateStore,
  getActiveDirectiveText,
  loadProductKnowledge,
  pickNextFormatAndClarity,
  pickNonRepeatingAudio,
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

function listAvailableAudioFiles(): string[] {
  const audioDir = path.join(REPO_ROOT, 'packages/studio/public/audio');
  const tracks = fs.existsSync(audioDir)
    ? fs
        .readdirSync(audioDir)
        .filter((f) => /\.(mp3|m4a|ogg)$/i.test(f))
        .sort()
    : [];
  // Include clean silent & subtle UI-transition SFX modes alongside real royalty-free MP3s
  return [...tracks, 'sfx_transitions', 'silent'];
}

export async function generateApprovedVideoPlan(
  options: GeneratePlanOptions,
): Promise<DynamicVideoPlan> {
  const { brand, store, llm, forcedFormat, forcedClarity, customPrompt } = options;
  const playbook = await store.getPlaybook();
  const productKnowledge = loadProductKnowledge(brand.id);

  const picked = pickNextFormatAndClarity(playbook);
  const format = forcedFormat ?? picked.format;
  const clarityLevel = forcedClarity ?? picked.clarityLevel;
  const activeDirectives = getActiveDirectiveText(playbook);
  const clarityRule =
    brand.voice.clarityLevels.find((c) => c.id === clarityLevel)?.rule || '';

  const systemPrompt = `Sen YKSide'ın kreatif içerik yönetmeni ve YouTube Shorts büyüme uzmanısın.

${productKnowledge}

DİL ANAYASASI:
- ${brand.voice.principles.join('\n- ')}
- Referans gerçek cümleler: ${brand.voice.referenceLines.join(' | ')}
- YASAK: ${brand.voice.bannedPatterns.join(', ')}
- Seslendirme YOK! Ekranda uzun paragraf veya sıkıcı madde listesi yazma; AZ YAZI + ETKİLEŞİMLİ SAHNE kullan!
- ÇEŞİTLİLİK KURALI: Her videoda sadece statement/quiz kullanma; odak_room, whiteboard_sync, chat_hook, split_contrast, capsule_swipe, browser_journey bloklarını aktif olarak kombine et!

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
  "audioMood": "lofi_night" | "minimal_pulse" | "piano_calm" | "rain_ambient" | "upbeat_short" | "sfx_only",
  "slides": [
    // 2-4 zengin etkileşimli sahne. Desteklenen sahne tipleri:
    // 1) { "kind": "chat_hook", "durationSec": 3-4, "theme": "night"|"day", "senderName": "deniz", "messages": [{"from":"them","text":"of ya tek başıma çalışamıyorum"},{"from":"me","text":"link attım gel"}], "bottomTag": "ykside.com.tr/odak" }
    // 2) { "kind": "odak_room", "durationSec": 4.5-6, "theme": "night", "roomName": "GECECİ TAYFA", "headline": "Aynı masada.", "ambientLabel": "Ortak müzik · Yağmur sesi", "hostName": "batu", "hostTask": "TYT Denemesi çözüyor", "friendName": "deniz", "nudgeAction": true }
    // 3) { "kind": "whiteboard_sync", "durationSec": 4-5.5, "theme": "night", "eyebrow": "SENKRON SORU TAHTASI", "headline": "Yapıştır, birlikte çiz.", "userA": "batu", "userB": "deniz", "annotationText": "α = 60°" }
    // 4) { "kind": "split_contrast", "durationSec": 4-5, "theme": "day"|"night", "headline": "Nasıl çalışıyorsun?", "badLabel": "Boş vaktim olunca", "badSubtext": "o vakit gelmeyecek...", "goodLabel": "Yeni sekmede 3 sn soru", "goodSubtext": "Ayrı vakit: 0 dk" }
    // 5) { "kind": "capsule_swipe", "durationSec": 4-5, "theme": "day", "eyebrow": "KAPSÜL", "headline": "Yanlışın kaybolmaz.", "cardTopic": "Yazım · Bitişik/Ayrı", "cardQuestion": "pek çok nasıl yazılır?", "swipeDirection": "right", "progressStage": "Isınma Turu", "progressPct": 42 }
    // 6) { "kind": "browser_journey", "durationSec": 7-9, "theme": "day", "eyebrow": "YKSIDE", "headline": "Yeni sekme. Yeni soru.", "tabs": [{"type":"youtube","tabTitle":"YouTube","heading":"Eyüp B."},{"type":"netflix","tabTitle":"Netflix","heading":"Uzak","quote":"Kısa melankolik dizi sözü"},{"type":"ykside_newtab","tabTitle":"Yeni Sekme","heading":"Her 3 sekmede bir","quizQuestion":"Hangisi doğru?","quizOptions":["herşey","her şey"],"quizCorrect":"B"}] }
    // 7) { "kind": "quiz", "durationSec": 4-5, "theme": "day"|"night", "eyebrow": "CHROME://NEWTAB", "question": "Hangisi doğru?", "optionA": "...", "optionB": "...", "correct": "B", "footerPill": "AYRI VAKİT: 0 DK" }
    // 8) { "kind": "statement", "durationSec": 2-3, "theme": "day"|"night", "eyebrow": "KISA", "headline": "3-7 kelimelik keskin cümle", "accentWord": "vurgu" }
    // 9) { "kind": "freeform_meme", "durationSec": 5-8, "theme": "night", "topCaption": "Meme üst yazısı", "visualLabel": "Sahne", "punchline": "Dönüş şakası", "minimalSignoff": "ykside.com.tr" }
    // 10) { "kind": "closing", "durationSec": 2.5-3.5, "theme": "night"|"day", "eyebrow": "TEK HESAP · TAM YANINDA", "cta": "Denemelisin.", "platformsNote": "Chrome Eklentisi · Web Odaları · Mobil Yolda" }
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
      temperature: attempt === 0 ? 0.78 : 0.5,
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

  // Assign a non-repeating audio track (15-video no-repeat lock + varied start offset)
  const audioFiles = listAvailableAudioFiles();
  const pickedAudio = pickNonRepeatingAudio(audioFiles, playbook.lastUsedAudioIds, 15);
  if (pickedAudio) {
    plan.audioFile = pickedAudio.file;
    plan.audioStartOffsetSec =
      pickedAudio.file === 'silent' || pickedAudio.file === 'sfx_transitions'
        ? 0
        : Math.floor(Math.random() * 5);
    playbook.lastUsedAudioIds = pickedAudio.nextHistory;
    await store.savePlaybook(playbook);
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, 'latest-plan.json'), JSON.stringify(plan, null, 2), 'utf8');
  return plan;
}
