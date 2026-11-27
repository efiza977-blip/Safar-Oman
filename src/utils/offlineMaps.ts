import type { Language, SadeeqGemRecommendation } from '../types';

export interface OfflineWaypoint {
  nameEn: string;
  nameAr: string;
  lat: number;
  lng: number;
  elevationM: number;
  noteEn: string;
  noteAr: string;
}

export interface OfflineMapSegment {
  id: string;
  nameEn: string;
  nameAr: string;
  terrainEn: string;
  terrainAr: string;
  coverageNoteEn: string;
  coverageNoteAr: string;
  fileSizeLabel: string;
  distanceKm: number;
  waypoints: OfflineWaypoint[];
}

export const OFFLINE_MAP_SEGMENTS: OfflineMapSegment[] = [
  {
    id: 'wadi-tiwi',
    nameEn: 'Wadi Tiwi & Mibam Village Gorge',
    nameAr: 'وادي طيوي وممر قرية ميبام',
    terrainEn: 'Steep Canyon Tarmac · 4x4 Upper Pools',
    terrainAr: 'طريق جبلي ضيق · دفع رباعي للأعلى',
    coverageNoteEn: 'Zero Omantel/Ooredoo signal past Harat Bidah upper bridge',
    coverageNoteAr: 'انقطاع تغطية الشبكة بعد جسر حارة بدة العلوي',
    fileSizeLabel: '148 KB · GPX + Offline SVG',
    distanceKm: 11.4,
    waypoints: [
      {
        nameEn: 'Tiwi Coastal Highway Junction',
        nameAr: 'تقاطع طريق طيوي الساحلي',
        lat: 22.8264,
        lng: 59.2577,
        elevationM: 18,
        noteEn: 'Last reliable fuel & baqala cold water stop before canyon.',
        noteAr: 'آخر نقطة وقود وبقالة للمياه الباردة قبل دخول الوادي.',
      },
      {
        nameEn: 'Harat Bidah Lower Pool Turnaround',
        nameAr: 'نقطة التفاف حارة بدة (للسيارات العادية)',
        lat: 22.8012,
        lng: 59.2225,
        elevationM: 110,
        noteEn: '2WD Sedans park here; narrow single-lane steep climb begins.',
        noteAr: 'توقف سيارات الصالون هنا؛ بداية الصعود الحاد للـ 4x4.',
      },
      {
        nameEn: 'Mibam Village Waterfall Trailhead',
        nameAr: 'مدخل شلالات قرية ميبام',
        lat: 22.7852,
        lng: 59.1991,
        elevationM: 340,
        noteEn: 'Terraced date farms & turquoise emerald pools.',
        noteAr: 'المدرجات الخضراء وبداية مسار الشلال والبرك.',
      },
    ],
  },
  {
    id: 'wadi-al-arbeieen',
    nameEn: 'Wadi Al Arbeieen Canyon Track',
    nameAr: 'مسار وادي الأربعين الجبلي',
    terrainEn: '14 km Graded Gravel & Shallow Crossings',
    terrainAr: '١٤ كم طريق ترابي ومعابر مائية ضحلة',
    coverageNoteEn: 'No cellular service inside canyon walls between Suwayh & pools',
    coverageNoteAr: 'انعدام الإشارة داخل جدران الوادي حتى منطقة البرك',
    fileSizeLabel: '162 KB · GPX + Offline SVG',
    distanceKm: 14.2,
    waypoints: [
      {
        nameEn: 'Highway 17 Gravel Turnoff (Daghmar)',
        nameAr: 'مخرج الطريق الترابي من شارع ١٧',
        lat: 23.0958,
        lng: 59.0131,
        elevationM: 65,
        noteEn: 'Switch to 4H; watch loose stones along graded canyon bed.',
        noteAr: 'تفعيل الدفع الرباعي والحذر من الحصى المتناثر.',
      },
      {
        nameEn: 'Mid-Canyon Palm Oasis Crossing',
        nameAr: 'معبر واحة النخيل الأوسط',
        lat: 23.0512,
        lng: 59.0085,
        elevationM: 115,
        noteEn: 'Shallow clear stream crossing; turn back if dark mountain clouds form.',
        noteAr: 'معبر مائي سطحي؛ يجب التراجع فوراً عند رؤية غيوم ممطرة.',
      },
      {
        nameEn: 'Wadi Al Arbeieen Main Emerald Pools',
        nameAr: 'البرك الزمردية الرئيسية بوادي الأربعين',
        lat: 23.0289,
        lng: 59.0114,
        elevationM: 145,
        noteEn: 'Parking rock shelf and deep freshwater swimming canyon.',
        noteAr: 'ساحة التوقف الصخرية ومدخل البرك العميقة.',
      },
    ],
  },
  {
    id: 'wadi-bani-awf',
    nameEn: 'Wadi Bani Awf, Snake Canyon & Bilad Sayt',
    nameAr: 'وادي بني عوف ووادي السحتن وبلد سيت',
    terrainEn: '4x4 High-Clearance Mountain Switchbacks',
    terrainAr: 'طريق جبلي وعر ومنعطفات حادة (4x4 إلزامي)',
    coverageNoteEn: 'Extended signal dead zone from Al Tikha through Sharaf Al Alamayn',
    coverageNoteAr: 'منطقة انقطاع طويلة من الطيخة حتى شرف العلمين',
    fileSizeLabel: '215 KB · GPX + Offline SVG',
    distanceKm: 42.8,
    waypoints: [
      {
        nameEn: 'Al Tikha Gate (4x4 Entry)',
        nameAr: 'بوابة الطيخة (بداية مسار الدفع الرباعي)',
        lat: 23.2974,
        lng: 57.4488,
        elevationM: 460,
        noteEn: 'Check brakes & fuel before leaving tarmac.',
        noteAr: 'فحص الفرامل والوقود قبل مغادرة الطريق المعبد.',
      },
      {
        nameEn: 'Snake Canyon Lower Gorge Exit',
        nameAr: 'مخرج وادي الأفعى (Snake Canyon)',
        lat: 23.2145,
        lng: 57.4052,
        elevationM: 820,
        noteEn: 'Technical canyon exit — never enter without helmet & flash-flood check.',
        noteAr: 'ممر ضيق — يُمنع الدخول دون خوذة والتأكد من خلو السماء من الأمطار.',
      },
      {
        nameEn: 'Bilad Sayt Village Overlook',
        nameAr: 'مطل قرية بلد سيت المدرجة',
        lat: 23.1886,
        lng: 57.3861,
        elevationM: 960,
        noteEn: 'Iconic mudbrick & terraced falaj viewpoint.',
        noteAr: 'مطل القرية التراثية والمدرجات الزراعية.',
      },
      {
        nameEn: 'Sharaf Al Alamayn Mountain Pass',
        nameAr: 'ممر شرف العلمين الجبلي',
        lat: 23.1711,
        lng: 57.4202,
        elevationM: 2010,
        noteEn: 'Use low gear (4L / L-mode) descending toward Al Hamra.',
        noteAr: 'استخدم الغيار الثقيل عند النزول باتجاه الحمراء.',
      },
    ],
  },
  {
    id: 'wahiba-sands',
    nameEn: 'Wahiba Sands (Bidiyah Dunes Corridor)',
    nameAr: 'رمال وهيبة (مسار كثبان بدية الصحراوي)',
    terrainEn: 'Soft Shifting Desert Dunes · 18 PSI Tire Pressure',
    terrainAr: 'كثبان رملية ناعمة · تنسيم الإطارات إلى ١٨ PSI',
    coverageNoteEn: 'Spotty signal 8 km south of Bidiyah; zero signal in inner dunes',
    coverageNoteAr: 'إشارة ضعيفة بعد ٨ كم جنوب بدية وتنعدم داخل الكثبان',
    fileSizeLabel: '184 KB · GPX + Offline SVG',
    distanceKm: 36.5,
    waypoints: [
      {
        nameEn: 'Bidiyah Tire Deflation Station',
        nameAr: 'محطة تنسيم الإطارات في بدية',
        lat: 22.4489,
        lng: 58.8031,
        elevationM: 310,
        noteEn: 'Deflate all 4 tires to 16–18 PSI; disable traction control.',
        noteAr: 'تخفيض ضغط الإطارات إلى ١٦–١٨ وإيقاف مانع الانزلاق.',
      },
      {
        nameEn: 'North-South Inter-Dune Corridor Marker',
        nameAr: 'علامة الممر الرملي الرئيسي',
        lat: 22.3412,
        lng: 58.7748,
        elevationM: 245,
        noteEn: 'Follow compacted valley track between high red dunes.',
        noteAr: 'التزم بالمسار المتماسك بين الكثبان المرتفعة.',
      },
      {
        nameEn: 'Central Desert Camp & Stargazing Ridge',
        nameAr: 'منطقة المخيمات الوسطى ورصد النجوم',
        lat: 22.2481,
        lng: 58.7429,
        elevationM: 215,
        noteEn: 'Clear western dune horizon for sunset.',
        noteAr: 'أفق غربي مفتوح لمراقبة الغروب والنجوم.',
      },
    ],
  },
  {
    id: 'empty-quarter',
    nameEn: "Rub' al Khali (Shisr / Ubar Mega-Dunes)",
    nameAr: 'صحراء الربع الخالي (شصر / أوبار)',
    terrainEn: 'Deep Desert Expedition · Twin-4x4 Convoy Advised',
    terrainAr: 'رحلة صحراوية عميقة · يُنصح بقافلة من مركبتين',
    coverageNoteEn: 'Complete cellular blackout 15 km past Shisr settlement',
    coverageNoteAr: 'انقطاع كامل للشبكة بعد ١٥ كم من منطقة شصر',
    fileSizeLabel: '204 KB · GPX + Offline SVG',
    distanceKm: 68.0,
    waypoints: [
      {
        nameEn: 'Shisr (Lost City of Ubar) Fuel & Water',
        nameAr: 'شصر (مدينة أوبار) — آخر محطة ماء ووقود',
        lat: 18.2553,
        lng: 53.6461,
        elevationM: 300,
        noteEn: 'Top up spare jerrycans and confirm offline GPS lock.',
        noteAr: 'تعبئة خزانات الوقود الاحتياطية وتفعيل GPS دون إنترنت.',
      },
      {
        nameEn: 'Al Hashman Salt Flat & Singing Dunes',
        nameAr: 'سبخة الحشمان والكثبان الرملية العملاقة',
        lat: 18.4215,
        lng: 53.3944,
        elevationM: 265,
        noteEn: '200m+ golden sand ridges; stay off soft slip faces.',
        noteAr: 'كثبان يتجاوز ارتفاعها ٢٠٠ متر؛ تجنب المنحدرات الرخوة.',
      },
    ],
  },
  {
    id: 'jebel-akhdar',
    nameEn: 'Jebel Akhdar (Saiq Plateau & Three-Village Trail)',
    nameAr: 'الجبل الأخضر (هضبة سيق ومسار القرى الثلاث)',
    terrainEn: 'Mandatory 4x4 Low-Range Ascent + Canyon Footpath',
    terrainAr: 'صعود إلزامي بالدفع الرباعي الثقيل + مسار مشي',
    coverageNoteEn: 'Signal drops inside terraced wadi valleys below Al Ayn',
    coverageNoteAr: 'تضعف الشبكة داخل الوديان المدرجة أسفل قرية العين',
    fileSizeLabel: '154 KB · GPX + Offline SVG',
    distanceKm: 28.4,
    waypoints: [
      {
        nameEn: 'Birkat Al Mouz Royal Oman Police 4x4 Checkpoint',
        nameAr: 'نقطة شرطة بركة الموز (فحص الدفع الرباعي)',
        lat: 22.9278,
        lng: 57.6744,
        elevationM: 580,
        noteEn: '4x4 registration verified before ascending steep grade.',
        noteAr: 'يُشترط وجود دفع رباعي سليم للسماح بالصعود.',
      },
      {
        nameEn: 'Diana’s Point & Al Aqur Trailhead',
        nameAr: 'نقطة ديانا وبداية مسار قرية العقر',
        lat: 23.0731,
        lng: 57.6694,
        elevationM: 2000,
        noteEn: 'Cool mountain rim; start W18b walk early morning.',
        noteAr: 'إطلالة جبلية معتدلة وبداية المسار التراثي W18b.',
      },
    ],
  },
  {
    id: 'jebel-shams',
    nameEn: 'Jebel Shams & W6 Balcony Walk',
    nameAr: 'جبل شمس وممشى الشرفة W6',
    terrainEn: 'Gravel Plateau Climb + Cliffside Footpath',
    terrainAr: 'صعود ترابي للهضبة + مسار مشي بمحاذاة الوادي',
    coverageNoteEn: 'Unreliable data inside Wadi Ghul canyon rim trail',
    coverageNoteAr: 'تغطية متقطعة داخل ممشى الشرفة بوادي غول',
    fileSizeLabel: '142 KB · GPX + Offline SVG',
    distanceKm: 19.6,
    waypoints: [
      {
        nameEn: 'Al Khitaym Balcony Walk Trailhead',
        nameAr: 'نقطة بداية ممشى الشرفة (الخطيم)',
        lat: 23.2144,
        lng: 57.1912,
        elevationM: 1940,
        noteEn: 'Marked W6 yellow-red-white paint signs to Sab Bani Khamis.',
        noteAr: 'مسار W6 المعلّم بالألوان نحو قرية صب بني خميس.',
      },
      {
        nameEn: 'Sab Bani Khamis Abandoned Cliff Village',
        nameAr: 'قرية صب بني خميس الأثرية المعلقة',
        lat: 23.2268,
        lng: 57.1726,
        elevationM: 1890,
        noteEn: 'Shaded rock overhang — ideal cool rest point before return.',
        noteAr: 'تجويف صخري مظلل ومثالي للاستراحة قبل العودة.',
      },
    ],
  },
  {
    id: 'wadi-bani-khalid',
    nameEn: 'Wadi Bani Khalid & Mukal Cave Pools',
    nameAr: 'وادي بني خالد وكهف مقل',
    terrainEn: 'Paved Mountain Road + Rocky Canyon Footpath',
    terrainAr: 'طريق جبلي معبد + مسار مشي صخري',
    coverageNoteEn: 'Signal drops completely past upper pools toward Mukal Cave',
    coverageNoteAr: 'تنقطع الإشارة تماماً بعد البرك الرئيسية نحو كهف مقل',
    fileSizeLabel: '132 KB · GPX + Offline SVG',
    distanceKm: 8.5,
    waypoints: [
      {
        nameEn: 'Wadi Bani Khalid Upper Car Park',
        nameAr: 'موقف وادي بني خالد العلوي',
        lat: 22.6186,
        lng: 59.0928,
        elevationM: 590,
        noteEn: '2WD Sedan accessible; short walk to emerald pools.',
        noteAr: 'مناسب لسيارات الصالون؛ مسافة قصيرة للبرك المائية.',
      },
      {
        nameEn: 'Mukal Cave Entrance (Bring Headlamp)',
        nameAr: 'مدخل كهف مقل (يلزم مصباح رأس)',
        lat: 22.6261,
        lng: 59.0975,
        elevationM: 645,
        noteEn: 'Warm subterranean limestone chamber above boulder gorge.',
        noteAr: 'كهف جيري دافئ فوق الممر الصخري.',
      },
    ],
  },
  {
    id: 'wadi-shab',
    nameEn: 'Wadi Shab Gorge & Keyhole Waterfall Cave',
    nameAr: 'وادي شاب وكهف الشلال الداخلي',
    terrainEn: 'Boat Ferry + 45-min Canyon Trek',
    terrainAr: 'عبور بقارب + مسار مشي ٤٥ دقيقة داخل الوادي',
    coverageNoteEn: 'Zero signal inside limestone gorge beyond boat landing',
    coverageNoteAr: 'انعدام الشبكة داخل الممر الصخري بعد مرسى القارب',
    fileSizeLabel: '128 KB · GPX + Offline SVG',
    distanceKm: 6.4,
    waypoints: [
      {
        nameEn: 'Wadi Shab Highway Bridge Boat Dock',
        nameAr: 'مرسى قوارب وادي شاب أسفل الجسر',
        lat: 22.8384,
        lng: 59.2454,
        elevationM: 12,
        noteEn: '1 OMR round-trip ferry (08:00–17:00).',
        noteAr: 'قارب العبور ١ ر.ع ذهاباً وإياباً (٨:٠٠–٥:٠٠).',
      },
      {
        nameEn: 'Keyhole Waterfall Cave Swim Entry',
        nameAr: 'مدخل السباحة إلى كهف الشلال',
        lat: 22.8265,
        lng: 59.2248,
        elevationM: 88,
        noteEn: 'Store valuables in dry bag; waterproof shoes essential.',
        noteAr: 'استخدم حقيبة مضادة للماء وحذاء سباحة صخري.',
      },
    ],
  },
  {
    id: 'wadi-darbat',
    nameEn: 'Wadi Darbat Waterfalls & Sinkhole Plateau',
    nameAr: 'وادي دربات وهضبة الشلالات (ظفار)',
    terrainEn: 'Paved Mountain Loop + Upper Limestone Tracks',
    terrainAr: 'طريق معبد للوادي + مسارات جبلية علوية',
    coverageNoteEn: 'Fog & mountain cliffs interrupt mobile data on upper trails',
    coverageNoteAr: 'الضباب والمنحدرات الجبلية تضعف البيانات في المسارات العليا',
    fileSizeLabel: '136 KB · GPX + Offline SVG',
    distanceKm: 12.0,
    waypoints: [
      {
        nameEn: 'Wadi Darbat Kayak Canal & Picnic Meadow',
        nameAr: 'بحيرة قوارب الكاياك ومسطحات وادي دربات',
        lat: 17.1014,
        lng: 54.4533,
        elevationM: 280,
        noteEn: 'Main canal & camel grazing plain.',
        noteAr: 'القناة المائية الرئيسية وسهل الوادي.',
      },
      {
        nameEn: 'Tawi Atair Sinkhole ("Well of Birds")',
        nameAr: 'حفرة طوي أعتير (بئر الطيور)',
        lat: 17.1145,
        lng: 54.5582,
        elevationM: 495,
        noteEn: '211m deep limestone sinkhole north-east of Darbat.',
        noteAr: 'إحدى أعمق الحفر الجيرية الطبيعية بعمق ٢١١ متراً.',
      },
    ],
  },
];

export function resolveOfflineSegmentForGem(gem: SadeeqGemRecommendation): OfflineMapSegment {
  const haystack = `${gem.id} ${gem.nameEn} ${gem.nameAr}`.toLowerCase();

  const matchers: Array<[string[], string]> = [
    [['tiwi', 'طيوي'], 'wadi-tiwi'],
    [['arbeieen', 'arbein', 'الأربعين'], 'wadi-al-arbeieen'],
    [['awf', 'sayt', 'snake', 'عوف', 'بلد سيت'], 'wadi-bani-awf'],
    [['wahiba', 'sharqiya', 'bidiyah', 'وهيبة', 'بدية'], 'wahiba-sands'],
    [['empty', 'rub', 'shisr', 'ubar', 'الربع الخالي', 'شصر'], 'empty-quarter'],
    [['akhdar', 'saiq', 'الأخضر', 'سيق'], 'jebel-akhdar'],
    [['shams', 'balcony', 'شمس', 'الشرفة'], 'jebel-shams'],
    [['khalid', 'mukal', 'خالد', 'مقل'], 'wadi-bani-khalid'],
    [['shab', 'شاب'], 'wadi-shab'],
    [['darbat', 'salalah', 'دربات', 'صلالة'], 'wadi-darbat'],
  ];

  for (const [keywords, segmentId] of matchers) {
    if (keywords.some((kw) => haystack.includes(kw))) {
      const found = OFFLINE_MAP_SEGMENTS.find((s) => s.id === segmentId);
      if (found) return found;
    }
  }

  // Dynamic fallback offline route segment for any other recommended Omani destination
  return {
    id: gem.id || 'oman-route-segment',
    nameEn: gem.nameEn,
    nameAr: gem.nameAr,
    terrainEn: gem.fourByFourRequired ? '4x4 Mountain / Desert Route' : '2WD Paved Heritage Route',
    terrainAr: gem.fourByFourRequired ? 'مسار دفع رباعي جبلي / صحراوي' : 'طريق معبد مناسب للصالون',
    coverageNoteEn: 'Offline field notes, trailhead guidance & PACDA emergency backup',
    coverageNoteAr: 'ملاحظات ميدانية دون إنترنت وإرشادات الطوارئ',
    fileSizeLabel: '98 KB · GPX + Offline SVG',
    distanceKm: 18.0,
    waypoints: [
      {
        nameEn: `${gem.nameEn} Trailhead & Local Entry`,
        nameAr: `مدخل ${gem.nameAr}`,
        lat: 23.0731,
        lng: 57.6694,
        elevationM: 500,
        noteEn: gem.accessNoteEn || gem.insiderTipEn,
        noteAr: gem.accessNoteAr || gem.insiderTipAr,
      },
    ],
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function triggerBlobDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadGpxSegment(segment: OfflineMapSegment, lang: Language): void {
  const isAr = lang === 'ar';
  const wptXml = segment.waypoints
    .map(
      (wp) => `  <wpt lat="${wp.lat.toFixed(6)}" lon="${wp.lng.toFixed(6)}">
    <ele>${wp.elevationM}</ele>
    <name>${escapeXml(isAr ? wp.nameAr : wp.nameEn)}</name>
    <desc>${escapeXml(isAr ? wp.noteAr : wp.noteEn)}</desc>
  </wpt>`
    )
    .join('\n');

  const trkptsXml = segment.waypoints
    .map(
      (wp) => `      <trkpt lat="${wp.lat.toFixed(6)}" lon="${wp.lng.toFixed(6)}">
        <ele>${wp.elevationM}</ele>
      </trkpt>`
    )
    .join('\n');

  const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Safar Oman Offline Navigation" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapeXml(isAr ? segment.nameAr : segment.nameEn)}</name>
    <desc>${escapeXml(
      `${isAr ? segment.terrainAr : segment.terrainEn} | Emergency PACDA Oman: 9999 / 2434 3666`
    )}</desc>
  </metadata>
${wptXml}
  <trk>
    <name>${escapeXml(isAr ? segment.nameAr : segment.nameEn)}</name>
    <trkseg>
${trkptsXml}
    </trkseg>
  </trk>
</gpx>`;

  triggerBlobDownload(`safar-oman-${segment.id}.gpx`, gpx, 'application/gpx+xml;charset=utf-8');
}

export function downloadOfflineHtmlCard(segment: OfflineMapSegment, lang: Language): void {
  const isAr = lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const wps = segment.waypoints;

  // Build simple normalized SVG topographic schematic inside 560x200 box
  const lats = wps.map((w) => w.lat);
  const lngs = wps.map((w) => w.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latSpan = Math.max(0.01, maxLat - minLat);
  const lngSpan = Math.max(0.01, maxLng - minLng);

  const pts = wps.map((w, i) => {
    const x =
      wps.length === 1
        ? 280
        : Math.round(60 + ((w.lng - minLng) / lngSpan) * 440);
    const y =
      wps.length === 1
        ? 100
        : Math.round(160 - ((w.lat - minLat) / latSpan) * 120);
    return { x, y, wp: w, idx: i + 1 };
  });

  const polylinePoints = pts.map((p) => `${p.x},${p.y}`).join(' ');

  const html = `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Safar Oman Offline Map · ${escapeXml(isAr ? segment.nameAr : segment.nameEn)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; background: #F6F2EA; color: #1D1B18; margin: 0; padding: 24px; line-height: 1.5; }
  .card { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #d9d1c3; border-radius: 16px; padding: 24px; }
  h1 { color: #0E4D52; margin: 0 0 6px; font-size: 24px; }
  .meta { color: #5C554C; font-size: 13px; margin-bottom: 16px; }
  .alert { background: #FBF9F5; border: 1px solid #B56E37; border-radius: 12px; padding: 12px 14px; font-size: 13px; margin-bottom: 18px; }
  svg { width: 100%; height: auto; background: #FBF9F5; border: 1px solid #e5dfd3; border-radius: 12px; margin-bottom: 18px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: start; padding: 10px 8px; border-bottom: 1px solid #eee7da; }
  th { color: #0E4D52; font-size: 12px; }
  .mono { font-family: ui-monospace, monospace; font-size: 12px; }
  .em { margin-top: 18px; font-size: 13px; color: #0E4D52; font-weight: 600; }
</style>
</head>
<body>
  <div class="card">
    <h1>${escapeXml(isAr ? segment.nameAr : segment.nameEn)}</h1>
    <div class="meta">${escapeXml(isAr ? segment.terrainAr : segment.terrainEn)} · ${segment.distanceKm} km</div>
    <div class="alert">${escapeXml(isAr ? segment.coverageNoteAr : segment.coverageNoteEn)}</div>
    <svg viewBox="0 0 560 200" xmlns="http://www.w3.org/2000/svg">
      <polyline fill="none" stroke="#0E4D52" stroke-width="3" stroke-dasharray="6 4" points="${polylinePoints}" />
      ${pts
        .map(
          (p) =>
            `<circle cx="${p.x}" cy="${p.y}" r="7" fill="#B56E37" stroke="#fff" stroke-width="2" />
             <text x="${p.x}" y="${p.y - 12}" text-anchor="middle" font-size="11" fill="#1D1B18" font-weight="600">#${p.idx}</text>`
        )
        .join('')}
    </svg>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>${isAr ? 'نقطة المسار' : 'Waypoint'}</th>
          <th>${isAr ? 'الإحداثيات' : 'GPS Coordinates'}</th>
          <th>${isAr ? 'إرشادات' : 'Field Note'}</th>
        </tr>
      </thead>
      <tbody>
        ${wps
          .map(
            (w, idx) => `<tr>
          <td class="mono">${idx + 1}</td>
          <td><strong>${escapeXml(isAr ? w.nameAr : w.nameEn)}</strong><br/><span class="mono">${w.elevationM} m</span></td>
          <td class="mono">${w.lat.toFixed(5)}, ${w.lng.toFixed(5)}</td>
          <td>${escapeXml(isAr ? w.noteAr : w.noteEn)}</td>
        </tr>`
          )
          .join('')}
      </tbody>
    </table>
    <div class="em">${
      isAr
        ? 'طوارئ الدفاع المدني والإسعاف (عُمان): 9999 · خط العمليات: 2434 3666'
        : 'Oman Civil Defence & Ambulance (PACDA / CDAA) Emergency: 9999 · Operations: 2434 3666'
    }</div>
  </div>
</body>
</html>`;

  triggerBlobDownload(`safar-oman-${segment.id}-offline.html`, html, 'text/html;charset=utf-8');
}
