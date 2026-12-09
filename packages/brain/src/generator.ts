import fs from 'node:fs';
import path from 'node:path';
import {
  AVAILABLE_PRODUCT_ASSETS,
  type BrandConfig,
  type ClarityLevel,
  DATA_DIR,
  type DynamicVideoPlan,
  type FormatFamily,
  REPO_ROOT,
  type StateStore,
  VERIFIED_YKS_QUESTIONS,
  type VideoRecord,
  getActiveDirectiveText,
  loadProductKnowledge,
  pickNextFeatureAndArchetype,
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
  /** Optional override for offline diversity benchmarks (avoids touching disk/playbook). */
  recentVideosOverride?: VideoRecord[];
  dryRun?: boolean;
}

function listAvailableAudioFiles(): string[] {
  const audioDir = path.join(REPO_ROOT, 'packages/studio/public/audio');
  const tracks = fs.existsSync(audioDir)
    ? fs
        .readdirSync(audioDir)
        .filter((f) => /\.(mp3|m4a|ogg)$/i.test(f))
        .sort()
    : [];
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
    recentVideosOverride,
    dryRun,
  } = options;
  const playbook = await store.getPlaybook();
  const productKnowledge = loadProductKnowledge(brand.id);
  const recentVideos = recentVideosOverride ?? (await store.listVideos(15));

  // RAW / DIRECT USER VIDEO MODE:
  if (rawMediaUrl && rawMode) {
    const rawMetaPrompt = `Kullanıcı kendi yüklediği videoyu DİREKT (tasarımsız, marka şablonu eklemeden) YouTube Shorts olarak paylaşmak istiyor.
Kullanıcının notu: ${customPrompt || 'Sade, doğal başlık ve açıklama yaz.'}
Güncel sınav yılı: YKS 2027 (eski yıl etiketi #yks2024/#yks2025 ASLA kullanma).

Sadece geçerli JSON döndür:
{
  "youtubeTitle": "Doğal, sade başlık (#shorts #yks)",
  "youtubeDescription": "1 kısa doğal cümle",
  "hashtags": ["#yks", "#shorts", "#ykside", "#yks2027"],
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
      hashtags: (meta.hashtags || ['#yks', '#shorts', '#ykside', '#yks2027']).filter(
        (h) => !/#(yks|tayfa)202[456]\b/i.test(h),
      ),
      audioFile: 'silent',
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

    if (!dryRun) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(path.join(DATA_DIR, 'latest-plan.json'), JSON.stringify(plan, null, 2), 'utf8');
    }
    return plan;
  }

  // STAGE 1: DETERMINISTIC STRATEGIST (Zero-LLM bias Feature + Archetype Rotation)
  const picked = pickNextFormatAndClarity(playbook);
  const format = forcedFormat ?? picked.format;
  const clarityLevel = forcedClarity ?? picked.clarityLevel;
  const { feature: targetFeature, archetype } = pickNextFeatureAndArchetype(
    recentVideos,
    playbook,
  );
  const enforceFeatureTarget = !customPrompt;
  const activeDirectives = getActiveDirectiveText(playbook);

  // Pick 3 random verified YKS questions so the model uses REAL accurate Turkish questions (zero hallucinations)
  const shuffledQs = [...VERIFIED_YKS_QUESTIONS].sort(() => Math.random() - 0.5).slice(0, 3);
  const verifiedQuestionsBlock = shuffledQs
    .map(
      (q, i) =>
        `${i + 1}. [${q.topic}] "${q.question}" → A: "${q.optionA}" / B: "${q.optionB}" (Doğru: ${q.correct} — ${q.note})`,
    )
    .join('\n');

  const recentBlock =
    recentVideos.length > 0
      ? recentVideos
          .slice(0, 12)
          .map(
            (v, i) =>
              `${i + 1}. "${v.plan.youtubeTitle}" | özellik: ${v.plan.dna.featureId || v.plan.dna.featureFocus.join(',')} | sahneler: ${v.plan.slides.map((s) => s.kind).join('>')}`,
          )
          .join('\n')
      : '(henüz önceki video yok)';

  const feedbackBlock =
    (playbook.feedbackHistory || []).length > 0
      ? (playbook.feedbackHistory || [])
          .slice(0, 8)
          .map(
            (fb) =>
              `- [${fb.rating === 'good' ? 'BEĞENİLDİ' : 'BEĞENİLMEDİ'}] "${fb.title}" → ${fb.reasons.join(', ')}${fb.note ? ` (${fb.note})` : ''}`,
          )
          .join('\n')
      : '(henüz kurucu puanı yok)';

  const assetsList = [...AVAILABLE_PRODUCT_ASSETS].join(', ');

  const systemPrompt = `Sen YKSide'ın baş kreatif yönetmenisin.
Bugünün tarihi: Aralık 2026 — hedef sınav **YKS 2027** (#yks2027, #yks, #tyt, #ayt). Eski yılları (#yks2024/#yks2025/#tayfa2024) ASLA kullanma.

${productKnowledge}

MARKA SESİ (ykside.com.tr gerçek dili):
- Sakin, zeki, öğrenciyle göz hizasında "sen" dili, hafif ironik, kısa cümleler.
- Sıfır ucuz motivasyon, sıfır reklam klişesi, sıfır "gececi tayfa / gel odaya / açtım odayı / denetim netleri".
- Seslendirme YOK! Ekranda az, net, çarpıcı metin + GERÇEK ürün görseli/etkileşimi.

KURUCUNUN ZEVK GERİ BİLDİRİMLERİ:
${feedbackBlock}

SON 12 VİDEO (BU BAŞLIKLARI, KONULARI VE AYNI SAHNE DİZİLİMİNİ TEKRAR ETME!):
${recentBlock}

DOĞRULANMIŞ GERÇEK YKS SORULARI (Soru sahnesi kullanacaksan bu doğruluk seviyesinde veya bunlardan birini seç):
${verifiedQuestionsBlock}

KULLANILABİLİR GERÇEK ÜRÜN GÖRSELLERİ (product_spotlight.assetFile için SADECE bu dosya adları geçerlidir):
${assetsList}

${
  enforceFeatureTarget
    ? `BU VİDEONUN ZORUNLU ODAK ÖZELLİĞİ:
- Özellik ID: "${targetFeature.id}" (${targetFeature.name})
- Gerçek marka cümlesi: "${targetFeature.tagline}"
- Gerçek gerçekler: ${targetFeature.keyFacts.join(' | ')}
- Önerilen gerçek ürün görseli: "${targetFeature.productAsset}"
- ZORUNLU SAHNE ŞARTI: Planın içinde en az bir [${targetFeature.requiredSlideKinds.join(' veya ')}] sahnesi BULUNMALI!
- Önerilen video iskeleti (archetype): "${archetype}" (tema tercihi: "${targetFeature.preferredTheme}")`
    : 'Kullanıcı özel isteği var: kullanıcının isteğini birebir uygula.'
}

YÖNTEM (3 Fikir Yarışı → En İyisini Seç → Planla):
Önce kafanda 3 tamamen farklı Shorts fikri yarıştır ("candidates"), en özgün ve doğal olan 1 tanesini seç ("chosenIndex"), sonra o fikri "plan" olarak döndür.

SAHNE ŞEMALARI (2-4 sahne seç; closing OPSİYONELDİR, her videoya aynı kapanışı koyma; freeform_meme KULLANMA):
1) product_spotlight (GERÇEK ykside.com.tr ekran görüntüsü):
   { "kind": "product_spotlight", "durationSec": 4.5-6.5, "theme": "day"|"night", "eyebrow": "<kısa mono etiket>", "headline": "<3-6 kelime>", "subtext": "<opsiyonel 1 kısa satır>", "assetFile": "<yukarıdaki listeden .jpg>", "calloutPill": "<kısa alt rozet>" }
2) side_panel_demo (YouTube dersi akarken sağda YKSide Yan Panelde soru):
   { "kind": "side_panel_demo", "durationSec": 5.5-7, "theme": "day", "eyebrow": "YAN PANEL", "headline": "<3-5 kelime>", "videoTitle": "<gerçekçi YKS ders başlığı>", "videoSubtitle": "<kanal/ders>", "question": "<gerçek soru>", "optionA": "<şık A>", "optionB": "<şık B>", "correct": "A"|"B", "feedbackNote": "Doğru. 3 gün sonra tekrar." }
3) feature_card (Mantar Pano / Deneme Arşivi / Zincir / İlerleme Haritası özel kartı):
   { "kind": "feature_card", "durationSec": 4.5-6.5, "theme": "day", "featureVariant": "mantar_pano"|"deneme_arsivi"|"zincir"|"progress_map", "eyebrow": "<özellik adı>", "headline": "<3-6 kelime>", "subtext": "<1 kısa cümle>", "items": ["<somut madde 1>", "<somut madde 2>", "<somut madde 3>"], "highlightBadge": "<kısa rozet>" }
4) statement (keskin açılış veya vurucu cümle — accentWord kullanacaksan headline içinde BİREBİR aynı harflerle geçmeli!):
   { "kind": "statement", "durationSec": 2-3.2, "theme": "day"|"night", "eyebrow": "<kısa etiket>", "headline": "<3-7 kelime>", "accentWord": "<headline içinde birebir geçen tek kelime veya boş bırak>" }
5) quiz (gerçek YKS sorusu):
   { "kind": "quiz", "durationSec": 4-5, "theme": "day"|"night", "eyebrow": "<ders>", "question": "<doğrulanmış soru>", "optionA": "<şık A>", "optionB": "<şık B>", "correct": "A"|"B", "footerPill": "<kısa not>" }
6) browser_journey (tarayıcı sekme geçişi):
   { "kind": "browser_journey", "durationSec": 6.5-8.5, "theme": "day", "eyebrow": "YENİ SEKME", "headline": "<3-5 kelime>", "tabs": [{"type":"youtube","tabTitle":"YouTube","heading":"<ders>"},{"type":"ykside_newtab","tabTitle":"Yeni Sekme","heading":"Her 3 sekmede bir","quizQuestion":"<soru>","quizOptions":["<A>","<B>"],"quizCorrect":"A"|"B"}] }
7) capsule_swipe (Kapsül kart kaydırma):
   { "kind": "capsule_swipe", "durationSec": 4.5-5.5, "theme": "day", "eyebrow": "KAPSÜL", "headline": "<3-5 kelime>", "cardTopic": "<konu>", "cardQuestion": "<gerçek soru>", "swipeDirection": "right"|"left", "progressStage": "Isınma Turu"|"Gelişim Turu", "progressPct": 25-85 }
8) split_contrast (eski alışkanlık vs YKSide):
   { "kind": "split_contrast", "durationSec": 4-5, "theme": "day"|"night", "headline": "<soru>", "badLabel": "<eski>", "badSubtext": "<sonuç>", "goodLabel": "<YKSide>", "goodSubtext": "<kazanç>" }
9) chat_hook (kısa gerçekçi öğrenci mesajı — farklı isimler kullan!):
   { "kind": "chat_hook", "durationSec": 3-4, "theme": "night"|"day", "senderName": "<farklı öğrenci adı>", "messages": [{"from":"them","text":"<doğal mesaj>"},{"from":"me","text":"<doğal cevap>"}], "bottomTag": "<kısa etiket>" }
10) odak_room:
   { "kind": "odak_room", "durationSec": 4.5-6, "theme": "night", "roomName": "<özgün oda adı>", "headline": "<2-4 kelime>", "ambientLabel": "<ortam>", "hostName": "<isim 1>", "hostTask": "<ders>", "friendName": "<isim 2>", "nudgeAction": true|false }
11) whiteboard_sync:
   { "kind": "whiteboard_sync", "durationSec": 4.5-6, "theme": "night", "eyebrow": "ORTAK TAHTA", "headline": "<3-5 kelime>", "userA": "<isim 1>", "userB": "<isim 2>", "annotationText": "<kısa çözüm notu>" }
12) closing (OPSİYONEL — sadece gerektiğinde kullan, her videoda tekrarlama):
   { "kind": "closing", "durationSec": 2.5-3.2, "theme": "night"|"day", "eyebrow": "<kısa etiket>", "cta": "<kısa çağrı>", "platformsNote": "<kısa not>" }

Sadece şu JSON yapısını döndür:
{
  "candidates": ["Fikir 1 (1 cümle)", "Fikir 2 (1 cümle)", "Fikir 3 (1 cümle)"],
  "chosenIndex": 0,
  "whyChosen": "Neden bu fikir diğer 2 fikirden daha özgün ve durdurucu (1 cümle)",
  "plan": {
    "dna": {
      "id": "vid-<benzersiz-slug>",
      "createdAt": "<ISO>",
      "format": "${format}",
      "clarityLevel": "${clarityLevel}",
      "theme": "${targetFeature.preferredTheme}",
      "featureId": "${targetFeature.id}",
      "archetype": "${archetype}",
      "topic": "<özgün konu>",
      "featureFocus": ["${targetFeature.name}"],
      "hookType": "question" | "relatable_pain" | "contrast" | "trend_twist" | "visual_reveal",
      "targetEmotion": "curiosity" | "relief" | "humor" | "focus" | "challenge",
      "estimatedDurationSec": number (10-22),
      "hypothesis": "<bu videoda ne test ediyoruz>",
      "isEvergreenRepost": false
    },
    "youtubeTitle": "<sahnelerle birebir uyumlu doğal başlık (#shorts #yks)>",
    "youtubeDescription": "<1-2 kısa doğal cümle>",
    "hashtags": ["#yks", "#shorts", "#ykside", "#yks2027"],
    "audioMood": "lofi_night" | "minimal_pulse" | "piano_calm" | "upbeat_short" | "sfx_only",
    "slides": [ ... ]
  }
}`;

  const forbiddenSeqs = recentVideos
    .slice(0, 3)
    .map((v) => v.plan.slides.map((s) => s.kind).join(' > '));
  const forbiddenSeqHint =
    forbiddenSeqs.length > 0
      ? `\nYASAK SAHNE DİZİLİMLERİ (Son 3 videoda kullanıldı, BUNLARIN AYNISINI KULLANMA):\n- ${forbiddenSeqs.join('\n- ')}`
      : '';

  let userPrompt = customPrompt
    ? `Kullanıcının özel isteği (birebir uygula): ${customPrompt}`
    : `Hedef özellik "${targetFeature.name}" (${targetFeature.id}) ve iskelet "${archetype}" için 3 farklı fikir yarıştır, en güçlüsünü seçip planla.${forbiddenSeqHint}`;

  if (activeDirectives) {
    userPrompt += `\n\nAktif kullanıcı direktifleri:\n${activeDirectives}`;
  }

  if (playbook.learnedNotes.length > 0) {
    const notesBlock = playbook.learnedNotes
      .map((n) => `- [güven %${Math.round(n.confidence * 100)}] ${n.note}`)
      .join('\n');
    userPrompt += `\n\nSistemin önceki videolardan öğrendiği dersler:\n${notesBlock}`;
  }

  let plan: DynamicVideoPlan | null = null;
  let revisionsUsed = 0;
  const targetFeatureId = enforceFeatureTarget ? targetFeature.id : undefined;

  for (let attempt = 0; attempt <= 2; attempt++) {
    const raw = await llm.generate({
      operation: attempt === 0 ? 'generate_plan_v2' : `revise_plan_v2_${attempt}`,
      systemPrompt,
      userPrompt,
      temperature: attempt === 0 ? 0.85 : 0.5,
      jsonMode: true,
    });

    const envelope = parseJsonSafe<{
      candidates?: string[];
      chosenIndex?: number;
      whyChosen?: string;
      plan?: DynamicVideoPlan;
    } & Partial<DynamicVideoPlan>>(raw);

    plan = (envelope.plan ?? envelope) as DynamicVideoPlan;
    plan.revisionsUsed = attempt;
    if (plan.dna) {
      plan.dna.createdAt = new Date().toISOString();
      if (enforceFeatureTarget) {
        plan.dna.featureId = targetFeature.id;
        plan.dna.archetype = archetype;
      }
    }

    const validation = validateDynamicPlan(plan, { recentVideos, targetFeatureId });
    const critic = await reviewWithRuthlessCritic(
      plan,
      brand,
      playbook.criticRules,
      llm,
      recentVideos,
      playbook.feedbackHistory || [],
      targetFeatureId,
    );
    plan.critic = critic;

    if (validation.valid && critic.approved) {
      revisionsUsed = attempt;
      break;
    }

    revisionsUsed = attempt + 1;
    const uniqueProblems = [...new Set([...validation.errors, ...critic.ruleViolations, ...critic.issues])];
    userPrompt = `Önceki plan REDDEDİLDİ.\n\nÖnceki plan:\n${JSON.stringify(plan, null, 2)}\n\nKESİN DÜZELTİLECEK SORUNLAR:\n- ${uniqueProblems.join('\n- ')}\n\nSomut düzeltmeler:\n- ${critic.concreteFixes.join('\n- ')}${forbiddenSeqHint}\n\nNot: feature_card kullanıyorsan "items" dizisinde en az 3 kısa somut madde olmalı. Tüm sorunları giderip yeniden üret.`;
  }

  if (!plan) throw new Error('Plan üretilemedi.');
  plan.revisionsUsed = revisionsUsed;

  // Assign a non-repeating audio track
  const audioFiles = listAvailableAudioFiles();
  const pickedAudio = pickNonRepeatingAudio(audioFiles, playbook.lastUsedAudioIds, 15);
  if (pickedAudio) {
    plan.audioFile = pickedAudio.file;
    plan.audioStartOffsetSec =
      pickedAudio.file === 'silent' || pickedAudio.file === 'sfx_transitions'
        ? 0
        : Math.floor(Math.random() * 5);
    if (!dryRun) {
      playbook.lastUsedAudioIds = pickedAudio.nextHistory;
      await store.savePlaybook(playbook);
    }
  }

  if (!dryRun) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(path.join(DATA_DIR, 'latest-plan.json'), JSON.stringify(plan, null, 2), 'utf8');
  }
  return plan;
}
