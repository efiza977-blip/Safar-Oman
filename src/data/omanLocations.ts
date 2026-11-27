import type { OmanCityDef, OmanRegionDef } from '../types';

export const OMAN_REGIONS: OmanRegionDef[] = [
  {
    id: 'muscat',
    nameEn: 'Muscat',
    nameAr: 'مسقط',
    taglineEn: 'Capital Coast, Mabela, Seeb & Quriyat Coves',
    taglineAr: 'العاصمة الساحلية، المعبيلة، السيب وساحل قريات',
  },
  {
    id: 'batinah',
    nameEn: 'Al Batinah',
    nameAr: 'الباطنة',
    taglineEn: 'Nakhal Springs, Rustaq, Barka & Sohar Coast',
    taglineAr: 'عيون نخل، الرستاق، بركاء وساحل صحار',
  },
  {
    id: 'dakhiliyah',
    nameEn: 'Al Dakhiliyah',
    nameAr: 'الداخلية',
    taglineEn: 'Jebel Akhdar, Nizwa, Jebel Shams & Al Hoota Cave',
    taglineAr: 'الجبل الأخضر، نزوى، جبل شمس وكهف الهوتة',
  },
  {
    id: 'sharqiyah',
    nameEn: 'Ash Sharqiyah',
    nameAr: 'الشرقية',
    taglineEn: 'Wadi Shab, Tiwi, Sur, Wadi Bani Khalid & Wahiba Sands',
    taglineAr: 'وادي شاب، طيوي، صور، وادي بني خالد ورمال وهيبة',
  },
  {
    id: 'dhofar',
    nameEn: 'Dhofar',
    nameAr: 'ظفار',
    taglineEn: 'Salalah, Wadi Darbat, Mirbat & Empty Quarter Dunes',
    taglineAr: 'صلالة، وادي دربات، مرباط وصحراء الربع الخالي',
  },
  {
    id: 'dhahirah-buraimi',
    nameEn: 'Ad Dhahirah & Al Buraimi',
    nameAr: 'الظاهرة والبريمي',
    taglineEn: 'Ibri Oasis, UNESCO Bat Tombs & Al Buraimi',
    taglineAr: 'واحة عبري، مدافن بات الأثرية والبريمي',
  },
  {
    id: 'musandam-wusta',
    nameEn: 'Musandam & Al Wusta',
    nameAr: 'مسندم والوسطى',
    taglineEn: 'Khasab Fjords, Jebel Harim, Duqm & Masirah Island',
    taglineAr: 'أخوار خصب، جبل حريم، الدقم وجزيرة مصيرة',
  },
];

export const OMAN_CITIES: OmanCityDef[] = [
  // 1. Muscat
  {
    id: 'muscat-city',
    regionId: 'muscat',
    nameEn: 'Muscat & Muttrah',
    nameAr: 'مسقط ومطرح',
    latitude: 23.6143,
    longitude: 58.5453,
    elevationM: 12,
  },
  {
    id: 'mabela',
    regionId: 'muscat',
    nameEn: 'Mabela (Al Maabilah)',
    nameAr: 'المعبيلة',
    latitude: 23.6716,
    longitude: 58.1336,
    elevationM: 28,
  },
  {
    id: 'al-khoudh-seeb',
    regionId: 'muscat',
    nameEn: 'Al Khoudh & Seeb',
    nameAr: 'الخوض والسيب',
    latitude: 23.6435,
    longitude: 58.1869,
    elevationM: 32,
  },
  {
    id: 'qurum-bawshar',
    regionId: 'muscat',
    nameEn: 'Bawshar & Al Qurum',
    nameAr: 'بوشر والقرم',
    latitude: 23.5912,
    longitude: 58.4317,
    elevationM: 15,
  },
  {
    id: 'quriyat-bimmah',
    regionId: 'muscat',
    nameEn: 'Quriyat & Bimmah Sinkhole',
    nameAr: 'قريات وهوية نجم',
    latitude: 23.2665,
    longitude: 58.9182,
    elevationM: 18,
  },
  {
    id: 'wadi-al-arbeieen',
    regionId: 'muscat',
    nameEn: 'Wadi Al Arbeieen',
    nameAr: 'وادي الأربعين',
    latitude: 23.0289,
    longitude: 59.0114,
    elevationM: 140,
  },
  {
    id: 'bandar-al-khairan',
    regionId: 'muscat',
    nameEn: 'Bandar Al Khairan',
    nameAr: 'بندر الخيران',
    latitude: 23.5162,
    longitude: 58.7429,
    elevationM: 8,
  },

  // 2. Al Batinah
  {
    id: 'nakhal',
    regionId: 'batinah',
    nameEn: 'Nakhal & Ain Al Thawwarah',
    nameAr: 'نخل وعين الثوارة',
    latitude: 23.3944,
    longitude: 57.8292,
    elevationM: 320,
  },
  {
    id: 'rustaq',
    regionId: 'batinah',
    nameEn: 'Rustaq & Wadi Bani Awf',
    nameAr: 'الرستاق ووادي بني عوف',
    latitude: 23.3908,
    longitude: 57.4244,
    elevationM: 340,
  },
  {
    id: 'barka',
    regionId: 'batinah',
    nameEn: 'Barka & Daymaniyat Coast',
    nameAr: 'بركاء وساحل الديمانيات',
    latitude: 23.6787,
    longitude: 57.8861,
    elevationM: 10,
  },
  {
    id: 'sohar',
    regionId: 'batinah',
    nameEn: 'Sohar',
    nameAr: 'صحار',
    latitude: 24.3461,
    longitude: 56.7075,
    elevationM: 14,
  },
  {
    id: 'wakan',
    regionId: 'batinah',
    nameEn: 'Wakan Village',
    nameAr: 'قرية وكان',
    latitude: 23.1408,
    longitude: 57.7375,
    elevationM: 1450,
  },

  // 3. Al Dakhiliyah
  {
    id: 'nizwa',
    regionId: 'dakhiliyah',
    nameEn: 'Nizwa',
    nameAr: 'نزوى',
    latitude: 22.9333,
    longitude: 57.5303,
    elevationM: 515,
  },
  {
    id: 'jebel-akhdar',
    regionId: 'dakhiliyah',
    nameEn: 'Jebel Akhdar (Saiq Plateau)',
    nameAr: 'الجبل الأخضر (هضبة سيق)',
    latitude: 23.0731,
    longitude: 57.6694,
    elevationM: 2000,
  },
  {
    id: 'al-hamra-hoota',
    regionId: 'dakhiliyah',
    nameEn: 'Al Hamra & Al Hoota Cave',
    nameAr: 'الحمراء وكهف الهوتة',
    latitude: 23.1167,
    longitude: 57.3167,
    elevationM: 680,
  },
  {
    id: 'jebel-shams',
    regionId: 'dakhiliyah',
    nameEn: 'Jebel Shams',
    nameAr: 'جبل شمس',
    latitude: 23.2374,
    longitude: 57.2639,
    elevationM: 2100,
  },
  {
    id: 'bahla',
    regionId: 'dakhiliyah',
    nameEn: 'Bahla',
    nameAr: 'بهلاء',
    latitude: 22.9647,
    longitude: 57.3008,
    elevationM: 560,
  },

  // 4. Ash Sharqiyah
  {
    id: 'wadi-shab-tiwi',
    regionId: 'sharqiyah',
    nameEn: 'Wadi Shab & Tiwi',
    nameAr: 'وادي شاب وطيوي',
    latitude: 22.8384,
    longitude: 59.2454,
    elevationM: 45,
  },
  {
    id: 'sur-ras-al-jinz',
    regionId: 'sharqiyah',
    nameEn: 'Sur & Ras Al Jinz',
    nameAr: 'صور ورأس الحد',
    latitude: 22.5667,
    longitude: 59.5289,
    elevationM: 15,
  },
  {
    id: 'wadi-bani-khalid',
    regionId: 'sharqiyah',
    nameEn: 'Wadi Bani Khalid',
    nameAr: 'وادي بني خالد',
    latitude: 22.6186,
    longitude: 59.0928,
    elevationM: 590,
  },
  {
    id: 'wahiba-bidiyah',
    regionId: 'sharqiyah',
    nameEn: 'Bidiyah & Wahiba Sands',
    nameAr: 'بدية ورمال وهيبة',
    latitude: 22.4489,
    longitude: 58.8031,
    elevationM: 310,
  },
  {
    id: 'ibra',
    regionId: 'sharqiyah',
    nameEn: 'Ibra',
    nameAr: 'إبراء',
    latitude: 22.6906,
    longitude: 58.5334,
    elevationM: 430,
  },

  // 5. Dhofar
  {
    id: 'salalah',
    regionId: 'dhofar',
    nameEn: 'Salalah',
    nameAr: 'صلالة',
    latitude: 17.0151,
    longitude: 54.0924,
    elevationM: 20,
  },
  {
    id: 'wadi-darbat',
    regionId: 'dhofar',
    nameEn: 'Wadi Darbat',
    nameAr: 'وادي دربات',
    latitude: 17.1014,
    longitude: 54.4533,
    elevationM: 280,
  },
  {
    id: 'mirbat',
    regionId: 'dhofar',
    nameEn: 'Mirbat & Taqa Coast',
    nameAr: 'مرباط وساحل طاقة',
    latitude: 16.9912,
    longitude: 54.6922,
    elevationM: 15,
  },
  {
    id: 'empty-quarter',
    regionId: 'dhofar',
    nameEn: "Shisr / Rub' al Khali",
    nameAr: 'شصر / الربع الخالي',
    latitude: 18.2553,
    longitude: 53.6461,
    elevationM: 300,
  },

  // 6. Ad Dhahirah & Al Buraimi
  {
    id: 'ibri',
    regionId: 'dhahirah-buraimi',
    nameEn: 'Ibri',
    nameAr: 'عبري',
    latitude: 23.2257,
    longitude: 56.5157,
    elevationM: 360,
  },
  {
    id: 'buraimi',
    regionId: 'dhahirah-buraimi',
    nameEn: 'Al Buraimi',
    nameAr: 'البريمي',
    latitude: 24.2509,
    longitude: 55.7931,
    elevationM: 290,
  },
  {
    id: 'yanqul-bat',
    regionId: 'dhahirah-buraimi',
    nameEn: 'Yanqul & Bat Tombs',
    nameAr: 'ينقل ومدافن بات',
    latitude: 23.5861,
    longitude: 56.5442,
    elevationM: 480,
  },

  // 7. Musandam & Al Wusta
  {
    id: 'khasab',
    regionId: 'musandam-wusta',
    nameEn: 'Khasab (Musandam Fjords)',
    nameAr: 'خصب (أخوار مسندم)',
    latitude: 26.1799,
    longitude: 56.2477,
    elevationM: 15,
  },
  {
    id: 'jebel-harim',
    regionId: 'musandam-wusta',
    nameEn: 'Jebel Harim',
    nameAr: 'جبل حريم',
    latitude: 25.9756,
    longitude: 56.2356,
    elevationM: 1500,
  },
  {
    id: 'duqm',
    regionId: 'musandam-wusta',
    nameEn: 'Duqm & Rock Garden',
    nameAr: 'الدقم وحديقة الصخور',
    latitude: 19.6644,
    longitude: 57.7042,
    elevationM: 20,
  },
  {
    id: 'masirah',
    regionId: 'musandam-wusta',
    nameEn: 'Masirah Island',
    nameAr: 'جزيرة مصيرة',
    latitude: 20.6647,
    longitude: 58.8942,
    elevationM: 12,
  },
];

export interface RegionalEmergencyContact {
  regionId: OmanCityDef['regionId'];
  universalEmergency: string;
  cdaaHotline: string;
  regionalDispatch: string;
  stationNameEn: string;
  stationNameAr: string;
  guidanceEn: string;
  guidanceAr: string;
}

export const PACDA_EMERGENCY_BY_REGION: Record<OmanCityDef['regionId'], RegionalEmergencyContact> = {
  muscat: {
    regionId: 'muscat',
    universalEmergency: '9999',
    cdaaHotline: '2434 3666',
    regionalDispatch: '2456 0999',
    stationNameEn: 'Muscat CDAA / PACDA Command (Al Khoudh, Seeb & Quriyat)',
    stationNameAr: 'قيادة هيئة الدفاع المدني والإسعاف بمحافظة مسقط (الخوض، السيب وقريات)',
    guidanceEn: 'Call 9999 immediately for flash-flood entrapment in Wadi Al Arbeieen or Quriyat coastal gorges.',
    guidanceAr: 'اتصل فوراً على 9999 عند الاحتجاز في وادي الأربعين أو أودية قريات الساحلية.',
  },
  batinah: {
    regionId: 'batinah',
    universalEmergency: '9999',
    cdaaHotline: '2434 3666',
    regionalDispatch: '2684 0999',
    stationNameEn: 'Al Batinah CDAA / PACDA (Sohar, Barka & Rustaq Wadi Rescue)',
    stationNameAr: 'الدفاع المدني والإسعاف بالباطنة (صحار، بركاء وفرق إنقاذ الرستاق)',
    guidanceEn: 'Report mountain or canyon emergencies in Nakhal, Wakan, or Wadi Bani Awf directly to 9999 with GPS coordinates.',
    guidanceAr: 'أبلغ عن طوارئ الجبال والأودية في نخل ووكان ووادي بني عوف عبر 9999 مع تحديد الإحداثيات.',
  },
  dakhiliyah: {
    regionId: 'dakhiliyah',
    universalEmergency: '9999',
    cdaaHotline: '2434 3666',
    regionalDispatch: '2541 0999',
    stationNameEn: 'Al Dakhiliyah CDAA / PACDA (Nizwa, Jebel Akhdar & Al Hamra)',
    stationNameAr: 'الدفاع المدني والإسعاف بالداخلية (نزوى، الجبل الأخضر والحمراء)',
    guidanceEn: 'Jebel Akhdar & Jebel Shams ambulance units dispatch from Nizwa and Birkat Al Mouz checkpoints.',
    guidanceAr: 'تتحرك فرق الإسعاف والإنقاذ الجبلي للجبل الأخضر وجبل شمس من نزوى ونقطة بركة الموز.',
  },
  sharqiyah: {
    regionId: 'sharqiyah',
    universalEmergency: '9999',
    cdaaHotline: '2434 3666',
    regionalDispatch: '2554 0999',
    stationNameEn: 'Ash Sharqiyah CDAA / PACDA (Sur, Ibra, Bidiyah & Wadi Shab)',
    stationNameAr: 'الدفاع المدني والإسعاف بالشرقية (صور، إبراء، بدية ووادي شاب)',
    guidanceEn: 'Covers coastal wadi rescues (Wadi Shab/Tiwi/Wadi Bani Khalid) and Wahiba Sands desert vehicle recovery.',
    guidanceAr: 'تغطي عمليات إنقاذ وادي شاب وطيوي ووادي بني خالد وحوادث الكثبان في رمال وهيبة.',
  },
  dhofar: {
    regionId: 'dhofar',
    universalEmergency: '9999',
    cdaaHotline: '2434 3666',
    regionalDispatch: '2329 0999',
    stationNameEn: 'Dhofar CDAA / PACDA (Salalah, Wadi Darbat & Empty Quarter)',
    stationNameAr: 'الدفاع المدني والإسعاف بظفار (صلالة، وادي دربات والربع الخالي)',
    guidanceEn: 'Active Khareef cliff & waterfall rescue teams stationed near Wadi Darbat, Ittin, and Mughsail.',
    guidanceAr: 'فرق إنقاذ مجهزة قرب وادي دربات وسهل أتين والمغسيل خاصة خلال موسم الخريف.',
  },
  'dhahirah-buraimi': {
    regionId: 'dhahirah-buraimi',
    universalEmergency: '9999',
    cdaaHotline: '2434 3666',
    regionalDispatch: '2565 0999',
    stationNameEn: 'Ad Dhahirah & Al Buraimi CDAA / PACDA (Ibri & Al Buraimi)',
    stationNameAr: 'الدفاع المدني والإسعاف بالظاهرة والبريمي (عبري والبريمي)',
    guidanceEn: 'Highway and desert rescue dispatch along Wadi Al Jizi, Ibri oasis tracks, and Al Buraimi.',
    guidanceAr: 'فرق استجابة سريعة لمحور وادي الجزي وطرق عبري الصحراوية ومحافظة البريمي.',
  },
  'musandam-wusta': {
    regionId: 'musandam-wusta',
    universalEmergency: '9999',
    cdaaHotline: '2434 3666',
    regionalDispatch: '2673 0999',
    stationNameEn: 'Musandam & Al Wusta CDAA / PACDA (Khasab, Duqm & Haima)',
    stationNameAr: 'الدفاع المدني والإسعاف بمسندم والوسطى (خصب، الدقم وهيماء)',
    guidanceEn: 'Coordinates fjord marine rescue in Khasab and long-range desert highway medical response in Al Wusta.',
    guidanceAr: 'تنسيق الإنقاذ البحري في أخوار خصب والاستجابة الطبية على طرق الدقم وهيماء الصحراوية.',
  },
};

export interface TrafficOriginHub {
  id: string;
  nameEn: string;
  nameAr: string;
  lat: number;
  lng: number;
}

export const TRAFFIC_ORIGIN_HUBS: TrafficOriginHub[] = [
  { id: 'muscat', nameEn: 'Muscat (Muttrah / Qurum)', nameAr: 'مسقط (مطرح / القرم)', lat: 23.6015, lng: 58.485 },
  { id: 'mabela', nameEn: 'Mabela & Al Seeb', nameAr: 'المعبيلة والسيب', lat: 23.6716, lng: 58.1336 },
  { id: 'barka', nameEn: 'Barka', nameAr: 'بركاء', lat: 23.6787, lng: 57.8861 },
  { id: 'sohar', nameEn: 'Sohar', nameAr: 'صحار', lat: 24.3461, lng: 56.7075 },
  { id: 'nizwa', nameEn: 'Nizwa', nameAr: 'نزوى', lat: 22.9333, lng: 57.5303 },
  { id: 'sur', nameEn: 'Sur', nameAr: 'صور', lat: 22.5667, lng: 59.5289 },
  { id: 'salalah', nameEn: 'Salalah', nameAr: 'صلالة', lat: 17.0151, lng: 54.0924 },
];

