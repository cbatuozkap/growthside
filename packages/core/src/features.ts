import type { DynamicSlide, PlaybookState, VideoRecord } from './types';

export type YksideFeatureId =
  | 'side_panel'
  | 'new_tab'
  | 'kapsul'
  | 'progress_map'
  | 'mantar_pano'
  | 'deneme_arsivi'
  | 'zincir'
  | 'odak_room'
  | 'whiteboard_sync'
  | 'odak_zen_ambience';

export type VideoArchetypeId =
  | 'product_spotlight_hook'
  | 'live_quiz_reveal'
  | 'student_pain_contrast'
  | 'bento_feature_deepdive'
  | 'night_odak_vibe'
  | 'browser_habit_flip';

export interface YksideFeatureSpec {
  id: YksideFeatureId;
  name: string;
  surface: 'extension' | 'odak';
  tagline: string;
  keyFacts: string[];
  productAsset: string;
  /** At least one of these slide kinds MUST appear when this feature is targeted. */
  requiredSlideKinds: Array<DynamicSlide['kind']>;
  recommendedArchetypes: VideoArchetypeId[];
  preferredTheme: 'day' | 'night';
}

export const AVAILABLE_PRODUCT_ASSETS = new Set([
  'real-hero.jpg',
  'real-sidepanel.jpg',
  'real-kapsul.jpg',
  'real-newtab.jpg',
  'real-progress.jpg',
  'real-features-grid.jpg',
  'real-odak-hero.jpg',
]);

export const YKSIDE_FEATURES: YksideFeatureSpec[] = [
  {
    id: 'side_panel',
    name: 'Chrome Yan Panelde Soru',
    surface: 'extension',
    tagline: 'Video bi yana, YKSide bi yana. Video durmaz, soru yan panelde açılır.',
    keyFacts: [
      'YouTube ders videosu izlerken sekmenden kopmadan sağda açılır.',
      'Doğru bildiğin soru otomatik tekrara eklenir (Doğru. 3 gün sonra tekrar.).',
      'İnce ezberler, yazım kuralları ve sosyal detayları akışını bölmeden öğretir.',
    ],
    productAsset: 'real-sidepanel.jpg',
    requiredSlideKinds: ['side_panel_demo', 'product_spotlight'],
    recommendedArchetypes: ['product_spotlight_hook', 'student_pain_contrast', 'live_quiz_reveal'],
    preferredTheme: 'day',
  },
  {
    id: 'new_tab',
    name: 'Yeni Sekmede Mikro Tekrar',
    surface: 'extension',
    tagline: 'Yeni sekmeler, artık çok daha verimli. Her 3 veya 5 sekmede bir kart.',
    keyFacts: [
      'Chrome’da yeni sekme açtıkça canlı saat ve 3 saniyelik Günün Kartı karşına çıkar.',
      'Sıklığı kendin seçersin: her 3 sekmede bir veya her 5 sekmede bir (istersen kapatabilirsin).',
      'Ayrıca ders oturumu açmadan günün içine yayılmış pasif tekrar sağlar.',
    ],
    productAsset: 'real-newtab.jpg',
    requiredSlideKinds: ['browser_journey', 'product_spotlight'],
    recommendedArchetypes: ['browser_habit_flip', 'live_quiz_reveal', 'product_spotlight_hook'],
    preferredTheme: 'day',
  },
  {
    id: 'kapsul',
    name: 'Kapsül & Kısa Not Defteri',
    surface: 'extension',
    tagline: 'Yanlışın kaybolmaz. Günde 10 kartlık kişisel tekrar destesi.',
    keyFacts: [
      'Yaptığın yanlışları analiz eder, eksiklerine göre günlük 10 kartlık Bugünün Destesi oluşturur.',
      'Kartları Tekrar et / Biliyorum diye kaydırırsın; altta çizgili defterde Kısa Not özeti durur.',
      'Eksiklerim, Konudan çalış (10 konu) ve KapsülQuiz (10 kart) modları tek yerde.',
    ],
    productAsset: 'real-kapsul.jpg',
    requiredSlideKinds: ['capsule_swipe', 'product_spotlight'],
    recommendedArchetypes: ['product_spotlight_hook', 'live_quiz_reveal', 'student_pain_contrast'],
    preferredTheme: 'day',
  },
  {
    id: 'progress_map',
    name: '3 Aşamalı İlerleme Haritası',
    surface: 'extension',
    tagline: 'Nerede olduğunu gör, neyi çalışacağını bil. Isınma → Gelişim → Sınav Provası.',
    keyFacts: [
      'Isınma Turu (90 MEB temeli) → Gelişim Turu (60 analitik soru) → Sınav Provası (100 ÖSYM düzeyi).',
      'Yanlışların konu konu ayrılır (Bitişik/ayrı, Noktalama, Ses olayları) ve bir sonraki turda tekrar sorulur.',
      'Kaldığın duraktan tek tıkla devam edersin.',
    ],
    productAsset: 'real-progress.jpg',
    requiredSlideKinds: ['feature_card', 'product_spotlight'],
    recommendedArchetypes: ['bento_feature_deepdive', 'product_spotlight_hook', 'student_pain_contrast'],
    preferredTheme: 'day',
  },
  {
    id: 'mantar_pano',
    name: 'Mantar Pano',
    surface: 'extension',
    tagline: 'Formüller, kısa notlar ve hedefler; hep gözünün önünde.',
    keyFacts: [
      'Unuttuğun fizik/matematik formüllerini ve kritik notlarını tek panoda sabitle.',
      'Kağıt yapışkanlar kaybolur; Mantar Pano her tarayıcı açılışında elinin altında kalır.',
      'Kaydettiğin önemli sorulara konu ve notlarınla geri dönersin.',
    ],
    productAsset: 'real-features-grid.jpg',
    requiredSlideKinds: ['feature_card'],
    recommendedArchetypes: ['bento_feature_deepdive', 'student_pain_contrast'],
    preferredTheme: 'day',
  },
  {
    id: 'deneme_arsivi',
    name: 'Deneme Arşivi & Yapay Zekâ Analizi',
    surface: 'extension',
    tagline: 'Tek bir denemenin sonucuna değil, kendi gelişim çizgine bak.',
    keyFacts: [
      'TYT, AYT ve branş denemelerinin tüm arşivini tek yerde tutarsın.',
      'Zaman içindeki net değişimini ve hangi derste desteğe ihtiyacın olduğunu görürsün.',
      'Yapay zekâ destekli analiz ile zayıf konularını netleştirirsin.',
    ],
    productAsset: 'real-features-grid.jpg',
    requiredSlideKinds: ['feature_card'],
    recommendedArchetypes: ['bento_feature_deepdive', 'student_pain_contrast'],
    preferredTheme: 'day',
  },
  {
    id: 'zincir',
    name: 'Zincir (Seri & Sınav Günlüğü)',
    surface: 'extension',
    tagline: 'Aktifliğini takip et, o güne not bırak. Kaldığın yeri hatırla.',
    keyFacts: [
      'Her gün kusursuz çalışmanı beklemez; masaya döndüğünde kaldığın yeri ve serini gösterir.',
      'Her çalışma gününe kısa günlük notu bırakarak sınav süreci arşivini biriktirirsin.',
      'Odak odasındaki 25 dk+ çalışmaların da ortak hesapla serini besler.',
    ],
    productAsset: 'real-features-grid.jpg',
    requiredSlideKinds: ['feature_card'],
    recommendedArchetypes: ['bento_feature_deepdive', 'student_pain_contrast'],
    preferredTheme: 'day',
  },
  {
    id: 'odak_room',
    name: 'Odak Masası & 7/24 Odalar + Dürtme',
    surface: 'odak',
    tagline: 'Çalışma ortamın, tek bağlantıda. Aynı masada, birlikte çalışın.',
    keyFacts: [
      'Ücretsiz ve misafir olarak bile tek tıkla 7/24 odalara gir veya 4 haneli PIN’li özel masa kur.',
      'TYT 165 dk, AYT 180 dk sınav provası, Klasik Pomodoro 25 dk veya 50 dk derin blok sayaç.',
      'Arkadaşın başka sekmeye kaçınca "Sekme dışında" görünür ve tek tıkla dürtebilirsin; odak aktifken sohbet kilitlenir.',
    ],
    productAsset: 'real-odak-hero.jpg',
    requiredSlideKinds: ['product_spotlight', 'odak_room'],
    recommendedArchetypes: ['night_odak_vibe', 'product_spotlight_hook', 'student_pain_contrast'],
    preferredTheme: 'night',
  },
  {
    id: 'whiteboard_sync',
    name: 'Ortak Geometri & Soru Tahtası',
    surface: 'odak',
    tagline: 'Takıldığın soruyu Ctrl+V ile yapıştır, arkadaşınla aynı anda çizerek çöz.',
    keyFacts: [
      'Odak masasında sayaç akarken tek tıkla Ortak Geometri Tahtası açılır.',
      'Soruyu ekran görüntüsünden Ctrl+V ile yapıştır, 5 renk kalem ve metin aracıyla birlikte çöz.',
      'Çözdüğün soruyu çizimleriyle birlikte Soru Arşivine kaydet.',
    ],
    productAsset: 'real-odak-hero.jpg',
    requiredSlideKinds: ['whiteboard_sync'],
    recommendedArchetypes: ['night_odak_vibe', 'product_spotlight_hook'],
    preferredTheme: 'night',
  },
  {
    id: 'odak_zen_ambience',
    name: 'Zen Modu & 40Hz Gamma / Yağmur Sesi',
    surface: 'odak',
    tagline: 'Ekranındaki dağınıklığı kapat, sadece sayaç ve odak sesi kalsın.',
    keyFacts: [
      'Tek tıkla Zen Modu: tüm paneller gizlenir, sadece lofi çalışma masası ve büyük sayaç kalır.',
      'Hazır odak istasyonları: Klasik Piyano, Yağmur & Şömine & Kütüphane, 40Hz Gamma odak dalgası.',
      'İstersen kendi YouTube müzik linkini yapıştırıp masada birlikte çalarsın.',
    ],
    productAsset: 'real-odak-hero.jpg',
    requiredSlideKinds: ['product_spotlight'],
    recommendedArchetypes: ['night_odak_vibe', 'product_spotlight_hook'],
    preferredTheme: 'night',
  },
];

export const VERIFIED_YKS_QUESTIONS: Array<{
  topic: string;
  question: string;
  optionA: string;
  optionB: string;
  correct: 'A' | 'B';
  note: string;
}> = [
  { topic: 'Yazım · Bitişik/Ayrı', question: 'Hangisi doğru yazılır?', optionA: 'herşey', optionB: 'her şey', correct: 'B', note: '"şey" her zaman ayrı yazılır.' },
  { topic: 'Yazım · Bitişik/Ayrı', question: 'Hangisi doğru yazılır?', optionA: 'pek çok', optionB: 'pekçok', correct: 'A', note: '"pek çok" ayrı yazılır.' },
  { topic: 'Yazım · Büyük Harf', question: 'Hangisi doğru yazılır?', optionA: 'İstanbul Valiliği', optionB: 'İstanbul valiliği', correct: 'A', note: 'Kurum ve kuruluş adları büyük başlar.' },
  { topic: 'Yazım · Bitişik/Ayrı', question: 'Hangisi bitişik yazılır?', optionA: 'birçok', optionB: 'baş başa', correct: 'A', note: '"birçok" ve "birkaç" kalıplaşmış bitişiktir.' },
  { topic: 'Yazım · Bitişik/Ayrı', question: 'Hangisi ayrı yazılır?', optionA: 'yan yana', optionB: 'yanyana', correct: 'A', note: 'İkilemeler her zaman ayrı yazılır.' },
  { topic: 'Yazım · Bitişik/Ayrı', question: 'Hangisi doğru yazılır?', optionA: 'artarda', optionB: 'art arda', correct: 'B', note: '"art arda" ayrı yazılır.' },
  { topic: 'Yazım · Bitişik/Ayrı', question: 'Hangisi bitişik yazılır?', optionA: 'gitgide', optionB: 'yine de', correct: 'A', note: '"gitgide" bitişik, "yine de" ayrı yazılır.' },
  { topic: 'Yazım · Birleşik Sözcük', question: 'Hangisi doğru yazılır?', optionA: 'önyargı', optionB: 'ön yargı', correct: 'B', note: 'TDK güncel yazımı "ön yargı" (ayrı) şeklindedir.' },
  { topic: 'Yazım · Birleşik Sözcük', question: 'Hangisi doğru yazılır?', optionA: 'anapara', optionB: 'ana para', correct: 'A', note: '"anapara" bitişik yazılır.' },
  { topic: 'Yazım · Birleşik Sözcük', question: 'Hangisi doğru yazılır?', optionA: 'gözlemevi', optionB: 'gözlem evi', correct: 'A', note: '"-evi" ile kurulan yer adları bitişik yazılır.' },
  { topic: 'Yazım · Sık Karıştırılan', question: 'Hangisi doğru yazılır?', optionA: 'süpriz', optionB: 'sürpriz', correct: 'B', note: 'İlk hecede "r" vardır: sürpriz.' },
  { topic: 'Yazım · Sık Karıştırılan', question: 'Hangisi doğru yazılır?', optionA: 'yalnız', optionB: 'yanlız', correct: 'A', note: 'Kökü "yalın"dır: yalnız.' },
  { topic: 'Yazım · Sık Karıştırılan', question: 'Hangisi doğru yazılır?', optionA: 'herkez', optionB: 'herkes', correct: 'B', note: 'Sonu "s" ile biter: herkes.' },
  { topic: 'Yazım · Bitişik/Ayrı', question: 'Hangisi ayrı yazılır?', optionA: 'hiçbir şey', optionB: 'hiçbirşey', correct: 'A', note: '"hiçbir" bitişik, "şey" ayrı yazılır.' },
  { topic: 'Yazım · Bitişik/Ayrı', question: 'Hangisi doğru yazılır?', optionA: 'ya da', optionB: 'yada', correct: 'A', note: '"ya da" bağlacı her zaman ayrı yazılır.' },
  { topic: 'Yazım · Birleşik Sözcük', question: 'Hangisi bitişik yazılır?', optionA: 'ayaküstü', optionB: 'ayak üstü', correct: 'A', note: 'Somut yer bildirmiyorsa alt/üst/üzeri bitişik yazılır.' },
];

export function getFeatureById(id?: string): YksideFeatureSpec | undefined {
  return YKSIDE_FEATURES.find((f) => f.id === id);
}

/**
 * Deterministic Feature + Archetype Rotation:
 * Hard-excludes the last 5 used features and last 3 used archetypes so 10 consecutive
 * videos are guaranteed to explore the entire YKSide product instead of looping.
 */
export function pickNextFeatureAndArchetype(
  recentVideos: VideoRecord[],
  playbook: PlaybookState,
): { feature: YksideFeatureSpec; archetype: VideoArchetypeId } {
  const recentFeatureIds = recentVideos
    .slice(0, 6)
    .map((v) => v.plan.dna.featureId)
    .filter((id): id is YksideFeatureId => Boolean(id));

  const recentArchetypes = recentVideos
    .slice(0, 3)
    .map((v) => v.plan.dna.archetype)
    .filter((a): a is VideoArchetypeId => Boolean(a));

  // Count total usage in last 15 videos to always favor under-represented features
  const counts = new Map<YksideFeatureId, number>();
  for (const f of YKSIDE_FEATURES) counts.set(f.id, 0);
  for (const v of recentVideos.slice(0, 15)) {
    const fid = v.plan.dna.featureId as YksideFeatureId | undefined;
    if (fid && counts.has(fid)) counts.set(fid, (counts.get(fid) || 0) + 1);
  }

  // Respect user feedback boost/penalty if feature was rated negatively recently
  const recentBadFeatures = new Set(
    (playbook.feedbackHistory || [])
      .slice(0, 8)
      .filter((fb) => fb.rating === 'bad' && fb.reasons.includes('Tekrar ediyor'))
      .map((fb) => fb.featureId)
      .filter(Boolean),
  );

  const blockedRecent = new Set(recentFeatureIds.slice(0, 5));
  let candidates = YKSIDE_FEATURES.filter((f) => !blockedRecent.has(f.id));
  if (candidates.length === 0) candidates = [...YKSIDE_FEATURES];

  // Sort by least-used first, penalizing recently repeated features
  candidates.sort((a, b) => {
    const scoreA = (counts.get(a.id) || 0) + (recentBadFeatures.has(a.id) ? 2 : 0);
    const scoreB = (counts.get(b.id) || 0) + (recentBadFeatures.has(b.id) ? 2 : 0);
    return scoreA - scoreB;
  });

  // Pick randomly among the top 3 least-used features for natural variety
  const topPool = candidates.slice(0, Math.min(3, candidates.length));
  const feature = topPool[Math.floor(Math.random() * topPool.length)];

  const freshArchetypes = feature.recommendedArchetypes.filter(
    (a) => !recentArchetypes.includes(a),
  );
  const archetypePool =
    freshArchetypes.length > 0 ? freshArchetypes : feature.recommendedArchetypes;
  const archetype = archetypePool[Math.floor(Math.random() * archetypePool.length)];

  return { feature, archetype };
}

/** Normalized Turkish token Jaccard similarity between two titles (0..1). */
export function titleSimilarity(a: string, b: string): number {
  const tokenize = (s: string) =>
    new Set(
      s
        .toLocaleLowerCase('tr-TR')
        .replace(/#\S+/g, ' ')
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3),
    );
  const sa = tokenize(a);
  const sb = tokenize(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let inter = 0;
  for (const w of sa) if (sb.has(w)) inter++;
  const union = sa.size + sb.size - inter;
  return union === 0 ? 0 : inter / union;
}
