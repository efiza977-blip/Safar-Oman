export interface OfflineArabicPhrase {
  id: string;
  category: 'greetings' | 'baqala' | 'wadi';
  english: string;
  arabic: string;
  phonetic: string;
  noteEn: string;
  noteAr: string;
}

export interface FairBaqalaPriceItem {
  id: string;
  itemEn: string;
  itemAr: string;
  venueEn: string;
  venueAr: string;
  priceRangeOmr: string;
  noteEn: string;
  noteAr: string;
}

export const QUICK_ARABIC_PHRASES: OfflineArabicPhrase[] = [
  {
    id: 'phrase-salam',
    category: 'greetings',
    english: 'Peace be upon you (Warm greeting)',
    arabic: 'السلام عليكم',
    phonetic: 'As-sa-laa-mu a-lay-kum',
    noteEn: 'Always start conversations with elders, souq vendors, and villagers with this greeting.',
    noteAr: 'ابدأ دائماً حديثك مع كبار السن والباعة وأهالي القرى بهذه التحية.',
  },
  {
    id: 'phrase-shukran',
    category: 'greetings',
    english: 'Thank you very much',
    arabic: 'شكراً جزيلاً',
    phonetic: 'Shuk-ran ja-zee-lan',
    noteEn: 'Polite response when offered Omani kahwa or dates.',
    noteAr: 'رد مهذب عند تقديم القهوة العُمانية أو التمر.',
  },
  {
    id: 'phrase-kam-hadha',
    category: 'baqala',
    english: 'How much is this?',
    arabic: 'بكم هذا لو سمحت؟',
    phonetic: 'Bi-kam haa-dha law sa-maht?',
    noteEn: 'Useful in Muttrah or Nizwa souqs before agreeing on a price.',
    noteAr: 'مفيدة في سوق مطرح أو نزوى للسؤال عن السعر قبل الشراء.',
  },
  {
    id: 'phrase-cold-water',
    category: 'baqala',
    english: 'Cold bottled water, please',
    arabic: 'ماء بارد لو سمحت',
    phonetic: 'Maa baa-rid law sa-maht',
    noteEn: 'Baqalas stock chilled water, laban, juices, and snacks.',
    noteAr: 'تتوفر في البقالات المياه الباردة واللبن والعصائر والوجبات الخفيفة.',
  },
  {
    id: 'phrase-karak-cafe',
    category: 'baqala',
    english: 'One karak tea & sambusa (at a roadside café)',
    arabic: 'واحد شاي كرك وسمبوسة',
    phonetic: 'Waa-hid shai ka-rak wa sam-boo-sa',
    noteEn: 'Ask at roadside karak stalls or coffee shops — not neighborhood baqalas.',
    noteAr: 'يُطلب من مقاهي الكرك والأكشاك الشعبية وليس من البقالة.',
  },
  {
    id: 'phrase-receipt-cash',
    category: 'baqala',
    english: 'Can I pay in cash OMR?',
    arabic: 'ممكن أدفع كاش بالريال؟',
    phonetic: 'Mum-kin ad-fa cash bir-ri-yal?',
    noteEn: 'Small village baqalas and wadi ferry boats prefer small OMR notes (1 & 5 OMR).',
    noteAr: 'البقالات القروية وقوارب الأودية تفضل الفئات النقدية الصغيرة (١ و٥ ر.ع).',
  },
  {
    id: 'phrase-rain-wadi',
    category: 'wadi',
    english: 'Is there rain or runoff upstream in the wadi?',
    arabic: 'هل في أمطار أو جريان في الوادي؟',
    phonetic: 'Hal fee am-taar aw ja-ra-yaan fil waa-di?',
    noteEn: 'Ask locals near wadi entrances before entering narrow canyons.',
    noteAr: 'اسأل الأهالي عند مدخل الوادي قبل دخول الممرات الضيقة.',
  },
  {
    id: 'phrase-road-open',
    category: 'wadi',
    english: 'Is the mountain road open for a 4x4?',
    arabic: 'هل طريق الجبل مفتوح للدفع الرباعي؟',
    phonetic: 'Hal ta-reeq al-ja-bal maf-tooh lid-daf ar-ru-baa-ee?',
    noteEn: 'Confirm track conditions after rain at Wadi Bani Awf or Jebel Shams.',
    noteAr: 'تأكد من حالة الطريق الجبلي بعد الأمطار في وادي بني عوف أو جبل شمس.',
  },
  {
    id: 'phrase-need-help',
    category: 'wadi',
    english: 'Excuse me, I need help / directions',
    arabic: 'لو سمحت، أحتاج مساعدة',
    phonetic: 'Law sa-maht, ah-taaj mu-saa-a-dah',
    noteEn: 'Omani villagers are famously hospitable; emergency PACDA is 9999.',
    noteAr: 'أهالي القرى العُمانية مرحابون جداً بالمساعدة؛ ورقم الطوارئ الموحد 9999.',
  },
];

export const FAIR_BAQALA_PRICES: FairBaqalaPriceItem[] = [
  {
    id: 'price-water-500',
    itemEn: 'Chilled Bottled Water (500 ml / 1.5 L)',
    itemAr: 'مياه شرب باردة (٥٠٠ مل / ١.٥ لتر)',
    venueEn: 'Neighborhood Baqala',
    venueAr: 'بقالة الحي',
    priceRangeOmr: '0.100 – 0.200',
    noteEn: 'Standard fixed price nationwide across Oman.',
    noteAr: 'سعر ثابت وموحد تقريباً في جميع أنحاء السلطنة.',
  },
  {
    id: 'price-juice-snacks',
    itemEn: 'Cold Juice, Laban & Packaged Snacks',
    itemAr: 'عصير بارد، لبن، ومقرمشات مغلفة',
    venueEn: 'Neighborhood Baqala',
    venueAr: 'بقالة الحي',
    priceRangeOmr: '0.150 – 0.500',
    noteEn: 'Stock up before entering wadis where shops are scarce.',
    noteAr: 'تزود بها قبل دخول الأودية لندرة المحلات بالداخل.',
  },
  {
    id: 'price-karak-sambusa',
    itemEn: 'Hot Karak Tea & 2 Cheese Sambusas',
    itemAr: 'كوب شاي كرك ساخن مع حبتين سمبوسة',
    venueEn: 'Roadside Karak Café / Stall',
    venueAr: 'مقهى كرك / كشك طريق',
    priceRangeOmr: '0.150 – 0.350',
    noteEn: 'Sold fresh at karak cafés & coffee shops (not baqalas).',
    noteAr: 'يُحضّر طازجاً في مقاهي الكرك والأكشاك (وليس البقالة).',
  },
  {
    id: 'price-wadi-boat',
    itemEn: 'Wadi Shab Round-Trip Boat Ferry',
    itemAr: 'قارب عبور وادي شاب (ذهاب وعودة)',
    venueEn: 'Wadi Shab Highway Dock',
    venueAr: 'مرسى وادي شاب',
    priceRangeOmr: '1.000',
    noteEn: 'Cash per person; operates 08:00–17:00.',
    noteAr: 'نقداً للشخص الواحد؛ يعمل من ٨:٠٠ صباحاً حتى ٥:٠٠ عصراً.',
  },
  {
    id: 'price-tire-air',
    itemEn: '4x4 Dune Tire Deflation / Re-Inflation',
    itemAr: 'تنسيم وإعادة نفخ إطارات الدفع الرباعي',
    venueEn: 'Bidiyah (Wahiba Gate)',
    venueAr: 'بدية (مدخل رمال وهيبة)',
    priceRangeOmr: '1.000 – 2.000',
    noteEn: 'Deflate to 16–18 PSI before soft sand; re-inflate before tarmac.',
    noteAr: 'يُنسم إلى ١٦–١٨ قبل الرمال ويُعاد نفخه قبل الطريق المعبد.',
  },
  {
    id: 'price-halwa-tin',
    itemEn: 'Traditional Omani Halwa (500 g Tin)',
    itemAr: 'حلوى عُمانية أصلية (علبة ٥٠٠ جم)',
    venueEn: 'Nizwa / Muttrah Souq',
    venueAr: 'سوق نزوى / سوق مطرح',
    priceRangeOmr: '6.000 – 10.000',
    noteEn: 'Royal saffron & cardamom grade sits near the upper end.',
    noteAr: 'الحلوى الملكية بالزعفران والهيل تكون في الحد الأعلى.',
  },
  {
    id: 'price-rosewater',
    itemEn: 'Smoked Jebel Akhdar Rosewater (500 ml)',
    itemAr: 'ماء ورد الجبل الأخضر المقطر (٥٠٠ مل)',
    venueEn: 'Jebel Akhdar Villages',
    venueAr: 'قرى الجبل الأخضر',
    priceRangeOmr: '10.000 – 16.000',
    noteEn: 'Clay-kiln distilled mountain rosewater costs more than commercial blends.',
    noteAr: 'المقطر تقليدياً في أفران الطين أعلى جودة وسعراً من التجاري.',
  },
];
