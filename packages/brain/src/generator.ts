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
  rawMediaUrl?: string;
  rawMode?: boolean;
  rawDurationSec?: number;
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
  const {
    brand,
    store,
    llm,
    forcedFormat,
    forcedClarity,
    customPrompt,
    rawMediaUrl,
    rawMode,
    rawDurationSec,
  } = options;
  const playbook = await store.getPlaybook();
  const productKnowledge = loadProductKnowledge(brand.id);
  const recentVideos = await store.listVideos(15);

  // RAW / DIRECT USER VIDEO MODE:
  // User explicitly uploaded a video and asked to use it directly without YKSide templates/design.
  if (rawMediaUrl && rawMode) {
    const rawMetaPrompt = `Kullanıcı kendi yüklediği videoyu DİREKT (tasarımsız, marka şablonu eklemeden) YouTube Shorts olarak paylaşmak istiyor.
Kullanıcının notu: ${customPrompt || 'Sade, doğal başlık ve açıklama yaz.'}
Güncel sınav yılı: YKS 2027 (eski yıl etiketi #yks2024/#yks2025 ASLA kullanma).

Sadece geçerli JSON döndür:
{
  "youtubeTitle": "Doğal, sade başlık (#shorts #yks)",
  "youtubeDescription": "1 kısa doğal cümle",
  "hashtags": ["#yks", "#shorts", "#ykside"],
  "topCaption": "Eğer kullanıcı videonun üstüne yazı istediyse kısa yazı; istemediyse BOŞ string \"\"",
  "punchline": "Eğer alt/dönüş yazısı istediyse kısa yazı; istemediyse BOŞ string \"\"",
  "durationSec": number (6 ile 30 arası; kullanıcı süre belirtmediyse 14)
}`;

    const rawRes = await llm.generate({
      operation: 'generate_raw_video_meta',
      systemPrompt:
        'Kullanıcının kendi videosu için sadece temiz başlık, açıklama ve (yalnızca talep edildiyse) kısa üst yazı üret. Marka şablonu, abartılı reklam dili veya eski yıl etiketi ekleme.',
      userPrompt: rawMetaPrompt,
      temperature: 0.4,
      jsonMode: true,
    });
    const meta = parseJsonSafe<{
      youtubeTitle?: string;
      youtubeDescription?: string;
      hashtags?: string[];
      topCaption?: string;
      punchline?: string;
      durationSec?: number;
    }>(rawRes);

    const dur = Math.max(4, Math.min(55, rawDurationSec || meta.durationSec || 14));
    const plan: DynamicVideoPlan = {
      dna: {
        id: `vid-raw-${Date.now().toString(36)}`,
        createdAt: new Date().toISOString(),
        format: 'trend_bridge',
        clarityLevel: 'viral_hook',
        theme: 'night',
        topic: (customPrompt || 'Özel kullanıcı videosu').slice(0, 80),
        featureFocus: ['Özel Video'],
        hookType: 'visual_reveal',
        targetEmotion: 'humor',
        estimatedDurationSec: dur,
        hypothesis: 'Kullanıcının kendi yüklediği video doğrudan (tasarımsız) test ediliyor.',
        isEvergreenRepost: false,
      },
      youtubeTitle: meta.youtubeTitle || 'YKS hazırlık anı #shorts #yks',
      youtubeDescription: meta.youtubeDescription || '',
      hashtags: (meta.hashtags || ['#yks', '#shorts', '#ykside']).filter(
        (h) => !/#(yks|tayfa)202[456]\b/i.test(h),
      ),
      audioFile: 'silent', // Keep original audio from the user's video!
      audioStartOffsetSec: 0,
      slides: [
        {
          kind: 'freeform_meme',
          durationSec: dur,
          theme: 'night',
          topCaption: meta.topCaption || '',
          visualLabel: '',
          punchline: meta.punchline || '',
          backgroundClip: rawMediaUrl,
          rawFullScreen: true,
          keepOriginalAudio: true,
        },
      ],
      revisionsUsed: 0,
    };

    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(path.join(DATA_DIR, 'latest-plan.json'), JSON.stringify(plan, null, 2), 'utf8');
    return plan;
  }

  const picked = pickNextFormatAndClarity(playbook);
  const format = forcedFormat ?? picked.format;
  const clarityLevel = forcedClarity ?? picked.clarityLevel;
  const activeDirectives = getActiveDirectiveText(playbook);
  const clarityRule =
    brand.voice.clarityLevels.find((c) => c.id === clarityLevel)?.rule || '';

  const recentBlock =
    recentVideos.length > 0
      ? recentVideos
          .map(
            (v, i) =>
              `${i + 1}. "${v.plan.youtubeTitle}" | konu: ${v.plan.dna.topic} | format: ${v.plan.dna.format} | sahneler: ${v.plan.slides.map((s) => s.kind).join(' -> ')}`,
          )
          .join('\n')
      : '(henüz video yok)';

  const systemPrompt = `Sen YKSide'ın kreatif içerik yönetmeni ve YouTube Shorts büyüme uzmanısın.
Şu anki tarih: Aralık 2026 — hedef sınav **YKS 2027** (#yks2027, #yks, #tyt, #ayt). Eski yılları (#yks2024, #yks2025, #tayfa2024 vb.) ASLA yazma!

${productKnowledge}

DİL & KALİTE ANAYASASI:
- ${brand.voice.principles.join('\n- ')}
- YASAK KALIPLAR: ${brand.voice.bannedPatterns.join(', ')}, "gececi tayfa", "gel odaya", "açtım odayı", "denetim netleri"
- Seslendirme YOK! Ekranda az, net, 18 yaşındaki bir Türk öğrencinin gerçekten konuşacağı gibi doğal cümleler kullan.
- BAŞLIK ↔ İÇERİK UYUMU ZORUNLU: Başlık ne vaat ediyorsa sahnelerde GERÇEKTEN o olmalı! (Ör. başlık yan panel veya yeni sekme diyorsa sahnelerde gerçekten o özellik gösterilmeli.)
- HER VİDEODA FARKLI KONU, FARKLI DERS/SORU, FARKLI İSİM, FARKLI SAHNE DİZİLİMİ KUR:
  - Hep aynı isimleri veya hep aynı "odak_room + closing" ikilisini tekrar etme!
  - Kapanış ("closing") slaytı ZORUNLU DEĞİL — bazı videolar doğrudan güçlü son sahneyle bitebilir; kullanırsan da her seferinde farklı kısa bir kapanış yaz.
  - Gerçek video klibi verilmedikçe "freeform_meme" sahne tipini KULLANMA (ekranda asla gri kutuda görsel tarifi yazısı çıkmasın!).

SON 15 VİDEO (BUNLARIN KONUSUNU, KANCASINI, BAŞLIĞINI VEYA AYNI SAHNE DİZİLİMİNİ TEKRAR ETME!):
${recentBlock}

Hedef Format: "${format}"
Hedef Anlatım Derinliği: "${clarityLevel}" (${clarityRule})

Sadece aşağıdaki JSON şemasını döndür (köşeli parantez içindeki açıklamaları kendi özgün içeriğinle doldur):
{
  "dna": {
    "id": "vid-<kısa-benzersiz-slug>",
    "createdAt": "<ISO>",
    "format": "${format}",
    "clarityLevel": "${clarityLevel}",
    "theme": "day" | "night" | "day_to_night",
    "topic": "<bu videonun tekil ve özgün konusu>",
    "featureFocus": ["<odaklanılan tek gerçek ürün özelliği>"],
    "hookType": "question" | "relatable_pain" | "contrast" | "trend_twist" | "visual_reveal",
    "targetEmotion": "curiosity" | "relief" | "humor" | "focus" | "challenge",
    "estimatedDurationSec": number (10-24),
    "hypothesis": "<bu videoda neyi test ediyoruz (1 cümle)>",
    "isEvergreenRepost": false
  },
  "youtubeTitle": "<videonun içindeki sahneyle birebir uyumlu, doğal başlık (#shorts #yks)>",
  "youtubeDescription": "<1-2 kısa doğal cümle>",
  "hashtags": ["#yks", "#shorts", "#ykside", "#yks2027"],
  "audioMood": "lofi_night" | "minimal_pulse" | "piano_calm" | "upbeat_short" | "sfx_only",
  "slides": [
    // 2-4 sahne seç. Sahne şemaları (örnek metinleri ezberleme, her videoda sıfırdan özgün yaz!):
    // 1) chat_hook: { "kind": "chat_hook", "durationSec": 3-4, "theme": "night"|"day", "senderName": "<farklı öğrenci adı>", "messages": [{"from":"them","text":"<gerçekçi öğrenci mesajı>"},{"from":"me","text":"<doğal kısa cevap>"}], "bottomTag": "<ilgili kısa etiket>" }
    // 2) odak_room: { "kind": "odak_room", "durationSec": 4.5-6, "theme": "night", "roomName": "<özgün oda adı>", "headline": "<2-4 kelime>", "ambientLabel": "<ortam etiketi>", "hostName": "<isim 1>", "hostTask": "<somut ders/deneme>", "friendName": "<isim 2>", "nudgeAction": true|false }
    // 3) whiteboard_sync: { "kind": "whiteboard_sync", "durationSec": 4-5.5, "theme": "night", "eyebrow": "<kısa üst başlık>", "headline": "<3-5 kelime>", "userA": "<isim 1>", "userB": "<isim 2>", "annotationText": "<kısa matematik/geometri notu>" }
    // 4) split_contrast: { "kind": "split_contrast", "durationSec": 4-5, "theme": "day"|"night", "headline": "<soru/karşılaştırma başlığı>", "badLabel": "<eski alışkanlık>", "badSubtext": "<gerçekçi sonuç>", "goodLabel": "<YKSide ile olan>", "goodSubtext": "<somut kazanç>" }
    // 5) capsule_swipe: { "kind": "capsule_swipe", "durationSec": 4-5, "theme": "day", "eyebrow": "<ders/konu>", "headline": "<kısa başlık>", "cardTopic": "<gerçek TYT/AYT alt konusu>", "cardQuestion": "<gerçek kısa bilgi/yazım/tarih/biyoloji sorusu>", "swipeDirection": "right"|"left", "progressStage": "<aşama adı>", "progressPct": 15-95 }
    // 6) browser_journey: { "kind": "browser_journey", "durationSec": 7-9, "theme": "day", "eyebrow": "YKSIDE", "headline": "<kısa başlık>", "tabs": [{"type":"youtube","tabTitle":"YouTube","heading":"<gerçek YKS hocası veya konu>"},{"type":"netflix","tabTitle":"<dikkat dağıtan site>","heading":"<dizi/içerik>","quote":"<kısa cümle>"},{"type":"ykside_newtab","tabTitle":"Yeni Sekme","heading":"<kısa üst metin>","quizQuestion":"<gerçek YKS mini sorusu>","quizOptions":["<şık A>","<şık B>"],"quizCorrect":"A"|"B"}] }
    // 7) quiz: { "kind": "quiz", "durationSec": 4-5, "theme": "day"|"night", "eyebrow": "<ders adı>", "question": "<gerçek şaşırtıcı TYT/AYT sorusu>", "optionA": "<şık A>", "optionB": "<şık B>", "correct": "A"|"B", "footerPill": "<kısa alt not>" }
    // 8) statement: { "kind": "statement", "durationSec": 2-3, "theme": "day"|"night", "eyebrow": "<kısa etiket>", "headline": "<3-7 kelimelik keskin cümle>", "accentWord": "<vurgulu kelime>" }
    // 9) closing (OPSİYONEL): { "kind": "closing", "durationSec": 2.5-3.5, "theme": "night"|"day", "eyebrow": "<kısa üst başlık>", "cta": "<kısa çağrı>", "platformsNote": "<kısa platform bilgisi>" }
  ]
}`;

  let userPrompt = customPrompt
    ? `Kullanıcının özel isteği (bunu BİREBİR ve sadık kalarak uygula): ${customPrompt}`
    : `Son 15 videodan TAMAMEN FARKLI bir açı, farklı bir ders/an ve yüksek merak uyandıran taze bir YKSide Shorts planı üret.`;

  if (activeDirectives) {
    userPrompt += `\n\nAktif kullanıcı yönlendirmeleri:\n${activeDirectives}`;
  }

  if (playbook.learnedNotes.length > 0) {
    const notesBlock = playbook.learnedNotes
      .map((n) => `- [güven %${Math.round(n.confidence * 100)}] ${n.note}`)
      .join('\n');
    userPrompt += `\n\nSistemin önceki videolardan çıkardığı dersler:\n${notesBlock}`;
  }

  let plan: DynamicVideoPlan | null = null;
  let revisionsUsed = 0;

  for (let attempt = 0; attempt <= 2; attempt++) {
    const raw = await llm.generate({
      operation: attempt === 0 ? 'generate_plan' : `revise_plan_${attempt}`,
      systemPrompt,
      userPrompt,
      temperature: attempt === 0 ? 0.85 : 0.55,
      jsonMode: true,
    });

    plan = parseJsonSafe<DynamicVideoPlan>(raw);
    plan.revisionsUsed = attempt;
    plan.dna.createdAt = new Date().toISOString();

    const validation = validateDynamicPlan(plan);
    const critic = await reviewWithRuthlessCritic(
      plan,
      brand,
      playbook.criticRules,
      llm,
      recentVideos,
    );
    plan.critic = critic;

    if (validation.valid && critic.approved) {
      revisionsUsed = attempt;
      break;
    }

    revisionsUsed = attempt + 1;
    userPrompt = `Önceki plan REDDEDİLDİ.\n\nÖnceki plan:\n${JSON.stringify(plan, null, 2)}\n\nSorunlar:\n- ${[...validation.errors, ...critic.ruleViolations, ...critic.issues].join('\n- ')}\n\nSomut düzeltmeler:\n- ${critic.concreteFixes.join('\n- ')}\n\nSon 15 videoyu tekrar etmeden, başlıkla sahneleri birebir uyumlu, doğal Türkçe ile yeniden yaz.`;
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
