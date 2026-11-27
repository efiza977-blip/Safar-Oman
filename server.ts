import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import { OMAN_CITIES, OMAN_REGIONS } from './src/data/omanLocations';
import type { OmanCityDef, WeatherZone } from './src/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const MAX_IMAGE_BASE64_BYTES = 8 * 1024 * 1024; // ~8MB cap

const REGION_BY_ID = new Map(OMAN_REGIONS.map((r) => [r.id, r]));
const CITY_BY_ID = new Map(OMAN_CITIES.map((c) => [c.id, c]));

function decodeWmoWeather(code: number): { en: string; ar: string } {
  if (code === 0) return { en: 'Clear Desert Sky', ar: 'سماء صافية' };
  if (code <= 3) return { en: 'Partly Cloudy', ar: 'غائم جزئياً' };
  if (code === 45 || code === 48) return { en: 'Mountain Mist / Fog', ar: 'ضباب خفيف' };
  if (code >= 51 && code <= 67) return { en: 'Rain Showers', ar: 'زخات مطر' };
  if (code >= 80 && code <= 82) return { en: 'Passing Wadi Showers', ar: 'أمطار متفرقة' };
  if (code >= 95) return { en: 'Thunderstorm Cell', ar: 'عواصف رعدية' };
  return { en: 'Variable Skies', ar: 'أجواء متقلبة' };
}

function evaluateSafety(
  loc: OmanCityDef,
  tempC: number,
  precipMm: number,
  precipProbMax: number,
  weatherCode: number
): {
  floodRisk: 'low' | 'moderate' | 'high';
  heatRisk: 'comfortable' | 'caution' | 'extreme';
  safetyAdviceEn: string;
  safetyAdviceAr: string;
} {
  let floodRisk: 'low' | 'moderate' | 'high' = 'low';
  if (precipMm >= 2.5 || weatherCode >= 95 || precipProbMax >= 65) {
    floodRisk = 'high';
  } else if (precipMm > 0.2 || precipProbMax >= 30 || (weatherCode >= 51 && weatherCode <= 82)) {
    floodRisk = 'moderate';
  }

  let heatRisk: 'comfortable' | 'caution' | 'extreme' = 'comfortable';
  if (tempC >= 39) {
    heatRisk = 'extreme';
  } else if (tempC >= 31) {
    heatRisk = 'caution';
  }

  let safetyAdviceEn = '';
  let safetyAdviceAr = '';

  if (floodRisk === 'high') {
    safetyAdviceEn = `Active rainfall or storm probability (${precipProbMax}%) near ${loc.nameEn}. Do not cross low-lying wadi beds or gorges.`;
    safetyAdviceAr = `أمطار أو احتمالية عواصف مرتفعة (${precipProbMax}٪) قرب ${loc.nameAr}. يُمنع عبور بطون الأودية نهائياً.`;
  } else if (floodRisk === 'moderate') {
    safetyAdviceEn = `Monitor upstream mountain clouds around ${loc.nameEn}; avoid narrow slot canyons if drizzle intensifies.`;
    safetyAdviceAr = `راقب السحب الجبلية في أعالي ${loc.nameAr} وتجنب الممرات الضيقة إذا اشتد الهطول.`;
  } else if (heatRisk === 'extreme') {
    safetyAdviceEn = `Peak thermal index (${tempC.toFixed(1)}°C). Shift outdoor hikes before 09:30 AM and shelter indoors 12:00–16:00.`;
    safetyAdviceAr = `حرارة عالية (${tempC.toFixed(1)}°م). خطط للمشي قبل ٩:٣٠ صباحاً والاحتماء بالظل من ١٢ إلى ٤ عصراً.`;
  } else if (heatRisk === 'caution') {
    safetyAdviceEn = `Dry wadi bed conditions. Carry 2L water per person and use shaded falaj paths at midday.`;
    safetyAdviceAr = `أجواء مستقرة في الأودية. احمل لترين ماء لكل شخص والتزم بمسارات الظل وقت الظهيرة.`;
  } else {
    safetyAdviceEn = `Clear conditions at ${loc.nameEn} (${tempC.toFixed(1)}°C). Ideal window for heritage walks and wadi trails.`;
    safetyAdviceAr = `أجواء ممتازة ومستقرة في ${loc.nameAr} (${tempC.toFixed(1)}°م). وقت مثالي للمسارات الجبلية والأودية.`;
  }

  return { floodRisk, heatRisk, safetyAdviceEn, safetyAdviceAr };
}

const cityWeatherCache = new Map<string, { timestamp: number; data: WeatherZone }>();
const WEATHER_CACHE_TTL_MS = 120_000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/weather', async (req: Request, res: Response) => {
    try {
      const rawCityIds = typeof req.query.cityIds === 'string' ? req.query.cityIds : 'mabela';
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

      const requestedIds = Array.from(
        new Set(
          rawCityIds
            .split(',')
            .map((id) => id.trim())
            .filter((id) => CITY_BY_ID.has(id))
        )
      ).slice(0, 12);

      if (requestedIds.length === 0) {
        return res.status(400).json({ error: 'Please select at least one valid Oman city.' });
      }

      const now = Date.now();
      const missingCities: OmanCityDef[] = [];
      for (const id of requestedIds) {
        const cached = cityWeatherCache.get(id);
        if (forceRefresh || !cached || now - cached.timestamp >= WEATHER_CACHE_TTL_MS) {
          const def = CITY_BY_ID.get(id);
          if (def) missingCities.push(def);
        }
      }

      if (missingCities.length > 0) {
        const lats = missingCities.map((l) => l.latitude).join(',');
        const lngs = missingCities.map((l) => l.longitude).join(',');
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&hourly=precipitation_probability&forecast_days=1&timezone=Asia%2FMuscat`;

        const upstream = await fetch(url);
        if (!upstream.ok) {
          return res.status(502).json({
            error: `Open-Meteo service returned HTTP ${upstream.status}. Please retry shortly.`,
          });
        }

        type OpenMeteoEntry = {
          current?: {
            temperature_2m?: number;
            apparent_temperature?: number;
            relative_humidity_2m?: number;
            precipitation?: number;
            weather_code?: number;
            wind_speed_10m?: number;
            time?: string;
          };
          hourly?: {
            precipitation_probability?: number[];
          };
        };

        const rawPayload = (await upstream.json()) as OpenMeteoEntry | OpenMeteoEntry[];
        const payloadList = Array.isArray(rawPayload) ? rawPayload : [rawPayload];

        if (payloadList.length !== missingCities.length) {
          return res.status(502).json({ error: 'Unexpected response format from Open-Meteo.' });
        }

        missingCities.forEach((loc, idx) => {
          const entry = payloadList[idx] ?? {};
          const current = entry.current ?? {};
          const tempC = Number(current.temperature_2m ?? 26);
          const apparentC = Number(current.apparent_temperature ?? tempC);
          const humidityPct = Number(current.relative_humidity_2m ?? 40);
          const precipMm = Number(current.precipitation ?? 0);
          const windSpeedKmh = Number(current.wind_speed_10m ?? 10);
          const weatherCode = Number(current.weather_code ?? 0);
          const probs = entry.hourly?.precipitation_probability ?? [0];
          const precipProbMax = Math.max(...probs.map((p) => Number(p) || 0));

          const condition = decodeWmoWeather(weatherCode);
          const safety = evaluateSafety(loc, tempC, precipMm, precipProbMax, weatherCode);
          const regionDef = REGION_BY_ID.get(loc.regionId);

          const zone: WeatherZone = {
            id: loc.id,
            regionId: loc.regionId,
            nameEn: loc.nameEn,
            nameAr: loc.nameAr,
            regionEn: regionDef?.nameEn ?? loc.regionId,
            regionAr: regionDef?.nameAr ?? loc.regionId,
            latitude: loc.latitude,
            longitude: loc.longitude,
            elevationM: loc.elevationM,
            temperatureC: tempC,
            apparentTemperatureC: apparentC,
            humidityPct,
            windSpeedKmh,
            precipitationMm: precipMm,
            precipitationProbMax: precipProbMax,
            weatherCode,
            conditionEn: condition.en,
            conditionAr: condition.ar,
            floodRisk: safety.floodRisk,
            heatRisk: safety.heatRisk,
            safetyAdviceEn: safety.safetyAdviceEn,
            safetyAdviceAr: safety.safetyAdviceAr,
            updatedAt: current.time ?? new Date().toISOString(),
          };

          cityWeatherCache.set(loc.id, { timestamp: Date.now(), data: zone });
        });
      }

      const zones = requestedIds
        .map((id) => cityWeatherCache.get(id)?.data)
        .filter((z): z is WeatherZone => Boolean(z));

      return res.json({ zones, cached: missingCities.length === 0 });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load Open-Meteo weather.';
      return res.status(502).json({ error: message });
    }
  });

  app.post('/api/scan-product', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || typeof mimeType !== 'string') {
        return res.status(400).json({ error: 'Missing imageBase64 or mimeType.' });
      }
      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        return res.status(400).json({ error: 'Unsupported image format. Use JPEG, PNG, or WebP.' });
      }
      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').trim();
      if (!cleanBase64 || Buffer.byteLength(cleanBase64, 'utf8') > MAX_IMAGE_BASE64_BYTES) {
        return res.status(400).json({ error: 'Image is empty or exceeds the 8 MB limit.' });
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text: `Analyze this product, baqala grocery item, or traditional Omani craft photo.
Provide accurate bidirectional English and Arabic translation of any visible packaging or label text, explain its ingredients or craft materials and cultural heritage in Oman, estimate its fair local baqala or souq price range in Omani Rials (OMR), and recommend the closest matching partnered Omani SME ID from this exact list:
- "sme-jebel-rosewater" (Clay-Pot Distilled Damask Rosewater — Al-Riyami Traditional Distillery, 4.500 OMR)
- "sme-al-riyami-rosebuds" (Dried Mountain Rosebuds — Al-Riyami Traditional Distillery, 3.000 OMR)
- "sme-sidr-honey" (Raw Mountain Samar Honey — Wadi Bani Habib Orchard Collective, 12.000 OMR)
- "sme-pomegranate-box" (Fresh Seasonal Pomegranate Box — Wadi Bani Habib Orchard Collective, 5.500 OMR)
- "sme-bahla-pottery" (Hand-thrown Bahla Clay Water Jug Jahlah — Al-Busaidi Heritage Pottery, 7.000 OMR)
- "sme-bahla-majmar" (Traditional Frankincense Burner Majmar — Al-Busaidi Heritage Pottery, 4.000 OMR)
- "sme-hojari-frankincense" (Royal Hojari Green Frankincense Resin — Dhofar Luban Harvesters, 8.500 OMR)
- "sme-royal-halwa" (Copper-Kettle Royal Saffron Halwa — Al-Amri Heritage Halwa House, 6.500 OMR)
- "sme-al-hamra-rose-blend" (Roasted Cardamom Kahwa & Rose Mist — Al-Abriyeen Mountain Craft Co-op, 8.000 OMR)`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are Safar Oman’s expert culinary, baqala grocery, and Omani heritage craft appraiser. Be truthful, accurate, and grounded in real Omani OMR market prices (1 OMR ≈ 2.60 USD). Cultural rule: in Oman, neighborhood baqalas strictly sell cold bottled water, juices, packaged snacks, and basic groceries—never hot karak tea or fresh sambusa (those are sold at roadside karak stalls, traditional coffee shops, and cafés).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              productNameEn: { type: Type.STRING },
              productNameAr: { type: Type.STRING },
              categoryEn: { type: Type.STRING },
              categoryAr: { type: Type.STRING },
              detectedTextOriginal: { type: Type.STRING },
              translatedTextEn: { type: Type.STRING },
              translatedTextAr: { type: Type.STRING },
              ingredientsOrMaterialsEn: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              ingredientsOrMaterialsAr: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              culturalSignificanceEn: { type: Type.STRING },
              culturalSignificanceAr: { type: Type.STRING },
              estimatedFairPriceOmrMin: { type: Type.NUMBER },
              estimatedFairPriceOmrMax: { type: Type.NUMBER },
              priceContextEn: { type: Type.STRING },
              priceContextAr: { type: Type.STRING },
              recommendedSmeId: { type: Type.STRING },
              recommendedSmeReasonEn: { type: Type.STRING },
              recommendedSmeReasonAr: { type: Type.STRING },
            },
            required: [
              'productNameEn',
              'productNameAr',
              'categoryEn',
              'categoryAr',
              'detectedTextOriginal',
              'translatedTextEn',
              'translatedTextAr',
              'ingredientsOrMaterialsEn',
              'ingredientsOrMaterialsAr',
              'culturalSignificanceEn',
              'culturalSignificanceAr',
              'estimatedFairPriceOmrMin',
              'estimatedFairPriceOmrMax',
              'priceContextEn',
              'priceContextAr',
              'recommendedSmeId',
              'recommendedSmeReasonEn',
              'recommendedSmeReasonAr',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({ result: parsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Vision analysis failed.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/sadeeq-planner', async (req: Request, res: Response) => {
    try {
      const {
        budgetOmr,
        days,
        startingCity,
        hasFourByFour,
        vehicleOwnership,
        rentalCostOmr,
        mood,
        travelerRole,
        message,
        history,
        pastRatingsSummary,
      } = req.body ?? {};
      const parsedBudget = Number(budgetOmr);
      const parsedDays = Number(days);
      const parsedRentalCost = Math.max(0, Number(rentalCostOmr) || 0);
      const ownership = vehicleOwnership === 'personal' ? 'personal' : 'rental';
      const role = travelerRole === 'resident' ? 'resident' : 'tourist';
      const ratingsContext =
        typeof pastRatingsSummary === 'string' && pastRatingsSummary.trim()
          ? pastRatingsSummary.trim().slice(0, 500)
          : '';

      if (!Number.isFinite(parsedBudget) || parsedBudget < 10 || parsedBudget > 100000) {
        return res.status(400).json({ error: 'The minimum value is 10omr' });
      }
      if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 365) {
        return res.status(400).json({ error: 'Duration must be between 1 and 365 days.' });
      }
      const validCity =
        typeof startingCity === 'string' && startingCity.trim() ? startingCity.trim().slice(0, 60) : 'Muscat';
      const has4x4 = Boolean(hasFourByFour);
      const validMood =
        typeof mood === 'string' && mood.trim() ? mood.trim().slice(0, 140) : 'Quiet Sunday wadi escape';
      const freeText =
        typeof message === 'string' && message.trim() ? message.trim().slice(0, 1000) : '';
      const safeHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .filter(
              (item): item is { role: string; text: string } =>
                Boolean(item && typeof item.role === 'string' && typeof item.text === 'string')
            )
            .map((item) => `${item.role === 'user' ? 'Traveler' : 'Sadeeq'}: ${item.text.slice(0, 300)}`)
            .join('\n')
        : '';

      const vehicleSummary =
        ownership === 'personal'
          ? `Personal owned ${has4x4 ? '4x4' : '2WD sedan'} — Vehicle Rental cost MUST be strictly 0 OMR.`
          : `Renting a ${has4x4 ? '4x4' : '2WD sedan'} with user-specified rental budget of ${parsedRentalCost} OMR.`;

      const roleInstruction =
        role === 'resident'
          ? `TRAVELER ROLE = OMAN RESIDENT (Local Weekend & Off-Road Explorer):
- Tone: Speak peer-to-peer like a seasoned Omani road-trip companion—skip beginner tourist 101 basics (like basic visa/SIM/currency intros).
- Recommendations: Prioritize hidden off-road tracks, quiet mountain ridges, lesser-known wadi/canyon side routes (e.g., Wadi Bani Awf backroads, Sharaf Al Alamayn wild camp ledges, Wadi Al Arbeieen upper pools, Wahiba/Empty Quarter dune corridors, Jebel Shams/Al Hamra hidden terraces, or Salalah upland escapes), exact 4L/tire-pressure (16–18 PSI) notes, and weekend-escape timing vs. weekday peace.`
          : `TRAVELER ROLE = INTERNATIONAL TOURIST (Cultural & Heritage Visitor):
- Tone: Speak like a warm, welcoming Omani cultural host introducing Oman clearly and safely.
- Recommendations: Include clear cultural etiquette & dress code reminders, helpful basic Arabic greeting/souq translation cues, smooth logistics (ferry boats, police checkpoints, fort & Al Hoota Cave visiting windows), and a balanced mix of iconic Omani landmarks and accessible hidden gems.`;

      const scheduleInstruction =
        parsedDays <= 7
          ? `Build a ${parsedDays}-day itinerary (days) weaving in the recommended destinations.`
          : `This is a ${parsedDays}-day (${Math.round((parsedDays / 30) * 10) / 10} month) extended Oman journey. Build a structured 6-phase blueprint (using dayNumber 1..6 to represent sequential multi-day/multi-week phases across the full ${parsedDays}-day stay, noting exact day ranges in regionEn/regionAr and themeEn/themeAr), while scaling budgetAllocation across the entire ${parsedDays}-day duration.`;

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Recent Sadeeq conversation:
${safeHistory || '(New planning session)'}

Unified Traveler Profile:
- Traveler Role: ${role === 'resident' ? 'Oman Resident' : 'International Tourist'}
- Target Budget: ${parsedBudget} OMR (STRICT CEILING: default total of budgetAllocation MUST be <= ${parsedBudget} OMR)
- Duration: ${parsedDays} days
- Starting City: ${validCity}
- Vehicle Plan: ${vehicleSummary}
- Mood / Vibe: ${validMood}
${freeText ? `- Traveler Question / Request: ${freeText}` : ''}
${ratingsContext ? `- Traveler Feedback on Past Plans (use to improve this route): ${ratingsContext}` : ''}

${roleInstruction}

Respond as Sadeeq ("Friend"), a warm, deeply knowledgeable Omani local companion and travel strategist.
CRITICAL OMANI CULTURAL ACCURACY RULE:
- NEVER suggest buying karak tea or sambusa from a baqala. In Oman, neighborhood baqalas strictly sell cold bottled water, canned/bottled juices, packaged snacks, ice, and basic grocery supplies. Hot karak chai and fresh sambusa come exclusively from local roadside karak stalls, traditional coffee shops (maqha), and cafés.

You MUST know and cover ALL of Oman's hidden gems AND famous hot spots, caves, and deserts when relevant:
- Hidden & Adventure Gems: Wadi Tiwi, Wadi Al Arbeieen, Wadi Bani Awf & Bilad Sayt, Misfat Al Abriyeen, Ain Al Thawwarah (Nakhal), Bandar Al Khairan, Wakan Village
- Famous Caves & Deserts: Al Hoota Cave (20°C limestone cavern near Al Hamra, ideal 12–4 PM shade), Wahiba Sands (Sharqiya Desert), Rub' al Khali (Empty Quarter dunes in Dhofar)
- Iconic Hot Spots & Coast: Jebel Akhdar (Saiq Plateau), Jebel Shams (Balcony Walk), Wadi Bani Khalid & Mukal Cave, Wadi Darbat (Salalah), Bimmah Sinkhole & Fins Beach, Daymaniyat Islands, Ras Al Jinz Turtle Reserve, Nizwa Fort & Friday Souq, Muttrah Corniche & Royal Opera House.

Requirements:
1. Provide a warm conversational reply from Sadeeq (sadeeqReplyEn & sadeeqReplyAr) addressing their role (${role}), budget (${parsedBudget} OMR), duration (${parsedDays} days), personal/rental vehicle (${ownership}), mood, and any question.
2. Output 3 tailored Oman destinations (recommendedGems) with:
   - Exact 4x4 vs 2WD access guidance and insider local tip tailored to a ${role === 'resident' ? 'Oman Resident off-road/weekend explorer' : 'Tourist needing cultural & logistical tips'}
   - Smart Crowd & Timing Forecast showing Best Days for Peace & Quiet (e.g., Sundays through Tuesdays before 09:00 AM with low highway traffic) and Peak Crowded Days (e.g., Fridays, Saturdays, and public holidays when local families & weekend traffic surge — great for lively social atmosphere or avoid for solitude)
   - Estimated OMR fuel/4x4, guide, and cave/boat/entry costs.
3. ${scheduleInstruction} Every day/phase MUST have 4 sequential blocks: Morning (07:30–11:30), Midday Shade Protocol (12:00–16:00 — strictly shaded/indoor museums, Al Hoota Cave, souqs, fort interiors, falaj oasis shade, or cool Jebel Akhdar altitude with isMiddayShaded=true), Late Afternoon (16:15–18:30), and Evening (19:00–21:30). Include peacefulDays and crowdedDays guidance for each day/phase.
4. Provide realistic itemized OMR costs (budgetAllocation) for the full ${parsedDays}-day stay covering accommodationOmr, fourByFourOmr (${ownership === 'personal' ? 'MUST be 0' : `rental cost around ${parsedRentalCost} OMR if it fits inside ${parsedBudget} OMR`}), campingGearOmr, tourGuideOmr, baqalaFoodOmr (baqala cold water/snacks + karak stall/café meals), and activitiesAndEntryOmr. The SUM of all 6 categories MUST NOT exceed ${parsedBudget} OMR.
5. Provide 3 live tour guide comparison tiers (guideComparisons): Tier 1 must be a budget-fitting self-guided or community audio tier (e.g. 0 to 8 OMR/day), Tier 2 a Ministry-Licensed Heritage Guide (e.g. 25–35 OMR/day), and Tier 3 a Private 4x4 Expedition Specialist (e.g. 45–65 OMR/day). Mark recommended=true ONLY on a tier whose total (${parsedDays} * dailyRateOmr) fits within ${parsedBudget} OMR.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          systemInstruction:
            'You are Sadeeq (صديق), Oman’s warm, trusted local AI friend and trip planner. Tailor advice distinctly when travelerRole is tourist (cultural/etiquette/translation cues) versus resident (off-road/weekend-escape tracks and hidden spots). All pricing is in Omani Rials (OMR). Always respect Omani cultural reality: baqalas only sell cold water, juices, snacks, and basic supplies, whereas karak tea and sambusa come from roadside karak stalls, traditional coffee shops, and cafés. Keep default budget sums strictly <= target budget. Always return fluent English and natural Arabic for all bilingual fields.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sadeeqReplyEn: { type: Type.STRING },
              sadeeqReplyAr: { type: Type.STRING },
              titleEn: { type: Type.STRING },
              titleAr: { type: Type.STRING },
              summaryEn: { type: Type.STRING },
              summaryAr: { type: Type.STRING },
              recommendedGems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    nameEn: { type: Type.STRING },
                    nameAr: { type: Type.STRING },
                    governorateEn: { type: Type.STRING },
                    governorateAr: { type: Type.STRING },
                    fourByFourRequired: { type: Type.BOOLEAN },
                    accessNoteEn: { type: Type.STRING },
                    accessNoteAr: { type: Type.STRING },
                    whyItFitsMoodEn: { type: Type.STRING },
                    whyItFitsMoodAr: { type: Type.STRING },
                    insiderTipEn: { type: Type.STRING },
                    insiderTipAr: { type: Type.STRING },
                    crowdForecast: {
                      type: Type.OBJECT,
                      properties: {
                        bestPeacefulDaysEn: { type: Type.STRING },
                        bestPeacefulDaysAr: { type: Type.STRING },
                        peakCrowdedDaysEn: { type: Type.STRING },
                        peakCrowdedDaysAr: { type: Type.STRING },
                        bestTimeWindow: { type: Type.STRING },
                        vibeLabelEn: { type: Type.STRING },
                        vibeLabelAr: { type: Type.STRING },
                      },
                      required: [
                        'bestPeacefulDaysEn',
                        'bestPeacefulDaysAr',
                        'peakCrowdedDaysEn',
                        'peakCrowdedDaysAr',
                        'bestTimeWindow',
                        'vibeLabelEn',
                        'vibeLabelAr',
                      ],
                    },
                    estimatedCostsOmr: {
                      type: Type.OBJECT,
                      properties: {
                        fuelAndFourByFourOmr: { type: Type.NUMBER },
                        guideCostOmr: { type: Type.NUMBER },
                        entryOrLocalFeeOmr: { type: Type.NUMBER },
                      },
                      required: ['fuelAndFourByFourOmr', 'guideCostOmr', 'entryOrLocalFeeOmr'],
                    },
                  },
                  required: [
                    'id',
                    'nameEn',
                    'nameAr',
                    'governorateEn',
                    'governorateAr',
                    'fourByFourRequired',
                    'accessNoteEn',
                    'accessNoteAr',
                    'whyItFitsMoodEn',
                    'whyItFitsMoodAr',
                    'insiderTipEn',
                    'insiderTipAr',
                    'crowdForecast',
                    'estimatedCostsOmr',
                  ],
                },
              },
              budgetAllocation: {
                type: Type.OBJECT,
                properties: {
                  accommodationOmr: { type: Type.NUMBER },
                  fourByFourOmr: { type: Type.NUMBER },
                  campingGearOmr: { type: Type.NUMBER },
                  tourGuideOmr: { type: Type.NUMBER },
                  baqalaFoodOmr: { type: Type.NUMBER },
                  activitiesAndEntryOmr: { type: Type.NUMBER },
                },
                required: [
                  'accommodationOmr',
                  'fourByFourOmr',
                  'campingGearOmr',
                  'tourGuideOmr',
                  'baqalaFoodOmr',
                  'activitiesAndEntryOmr',
                ],
              },
              guideComparisons: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    tierNameEn: { type: Type.STRING },
                    tierNameAr: { type: Type.STRING },
                    dailyRateOmr: { type: Type.NUMBER },
                    includesEn: { type: Type.STRING },
                    includesAr: { type: Type.STRING },
                    recommended: { type: Type.BOOLEAN },
                  },
                  required: [
                    'id',
                    'tierNameEn',
                    'tierNameAr',
                    'dailyRateOmr',
                    'includesEn',
                    'includesAr',
                    'recommended',
                  ],
                },
              },
              days: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayNumber: { type: Type.INTEGER },
                    regionEn: { type: Type.STRING },
                    regionAr: { type: Type.STRING },
                    themeEn: { type: Type.STRING },
                    themeAr: { type: Type.STRING },
                    peacefulDaysEn: { type: Type.STRING },
                    peacefulDaysAr: { type: Type.STRING },
                    crowdedDaysEn: { type: Type.STRING },
                    crowdedDaysAr: { type: Type.STRING },
                    estimatedDayCostOmr: { type: Type.NUMBER },
                    activities: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          timeWindow: { type: Type.STRING },
                          titleEn: { type: Type.STRING },
                          titleAr: { type: Type.STRING },
                          descriptionEn: { type: Type.STRING },
                          descriptionAr: { type: Type.STRING },
                          heatSafetyNoteEn: { type: Type.STRING },
                          heatSafetyNoteAr: { type: Type.STRING },
                          estimatedCostOmr: { type: Type.NUMBER },
                          isMiddayShaded: { type: Type.BOOLEAN },
                        },
                        required: [
                          'timeWindow',
                          'titleEn',
                          'titleAr',
                          'descriptionEn',
                          'descriptionAr',
                          'heatSafetyNoteEn',
                          'heatSafetyNoteAr',
                          'estimatedCostOmr',
                          'isMiddayShaded',
                        ],
                      },
                    },
                  },
                  required: [
                    'dayNumber',
                    'regionEn',
                    'regionAr',
                    'themeEn',
                    'themeAr',
                    'peacefulDaysEn',
                    'peacefulDaysAr',
                    'crowdedDaysEn',
                    'crowdedDaysAr',
                    'estimatedDayCostOmr',
                    'activities',
                  ],
                },
              },
            },
            required: [
              'sadeeqReplyEn',
              'sadeeqReplyAr',
              'titleEn',
              'titleAr',
              'summaryEn',
              'summaryAr',
              'recommendedGems',
              'budgetAllocation',
              'guideComparisons',
              'days',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        budgetAllocation: {
          accommodationOmr: number;
          fourByFourOmr: number;
          campingGearOmr: number;
          tourGuideOmr: number;
          baqalaFoodOmr: number;
          activitiesAndEntryOmr: number;
        };
        guideComparisons: Array<{
          id: string;
          tierNameEn: string;
          tierNameAr: string;
          dailyRateOmr: number;
          includesEn: string;
          includesAr: string;
          recommended: boolean;
        }>;
        days: Array<{
          estimatedDayCostOmr: number;
          [key: string]: unknown;
        }>;
        [key: string]: unknown;
      };

      // Enforce strict budget & vehicle rules deterministically
      const alloc = parsed.budgetAllocation;
      alloc.accommodationOmr = Math.max(0, Number(alloc.accommodationOmr) || 0);
      alloc.campingGearOmr = Math.max(0, Number(alloc.campingGearOmr) || 0);
      alloc.baqalaFoodOmr = Math.max(0, Number(alloc.baqalaFoodOmr) || 0);
      alloc.activitiesAndEntryOmr = Math.max(0, Number(alloc.activitiesAndEntryOmr) || 0);

      if (ownership === 'personal') {
        alloc.fourByFourOmr = 0;
      } else {
        alloc.fourByFourOmr = Math.max(0, parsedRentalCost > 0 ? parsedRentalCost : Number(alloc.fourByFourOmr) || 0);
      }

      // Select default guide tier that fits cleanly inside target budget
      const guides = Array.isArray(parsed.guideComparisons) ? parsed.guideComparisons : [];
      if (guides.length > 0) {
        let chosenIdx = guides.findIndex((g) => g.recommended);
        if (chosenIdx < 0) chosenIdx = 0;
        const chosenCost = Math.max(0, Number(guides[chosenIdx].dailyRateOmr) || 0) * parsedDays;
        if (chosenCost > parsedBudget * 0.5) {
          // Pick lowest-cost tier or clamp to self-guided (0 OMR)
          let minIdx = 0;
          for (let i = 1; i < guides.length; i++) {
            if ((Number(guides[i].dailyRateOmr) || 0) < (Number(guides[minIdx].dailyRateOmr) || 0)) {
              minIdx = i;
            }
          }
          chosenIdx = minIdx;
          if ((Number(guides[chosenIdx].dailyRateOmr) || 0) * parsedDays > parsedBudget * 0.5) {
            guides[chosenIdx].dailyRateOmr = 0;
          }
        }
        guides.forEach((g, idx) => {
          g.recommended = idx === chosenIdx;
        });
        alloc.tourGuideOmr = Math.max(0, (Number(guides[chosenIdx].dailyRateOmr) || 0) * parsedDays);
      } else {
        alloc.tourGuideOmr = 0;
      }

      // Guarantee total <= parsedBudget by default
      const sumAlloc = () =>
        alloc.accommodationOmr +
        alloc.fourByFourOmr +
        alloc.campingGearOmr +
        alloc.tourGuideOmr +
        alloc.baqalaFoodOmr +
        alloc.activitiesAndEntryOmr;

      const currentSum = sumAlloc();
      if (currentSum > parsedBudget && currentSum > 0) {
        // Keep personal fourByFourOmr = 0; if rental <= parsedBudget keep rental fixed if possible, else scale all
        const fixedRental = ownership === 'rental' && alloc.fourByFourOmr <= parsedBudget * 0.75 ? alloc.fourByFourOmr : 0;
        const flexiblePool = currentSum - fixedRental;
        const remainingBudget = Math.max(0, parsedBudget - fixedRental);
        const factor = flexiblePool > 0 ? remainingBudget / flexiblePool : 0;

        const floor3 = (n: number) => Math.floor(n * 1000) / 1000;
        alloc.accommodationOmr = floor3(alloc.accommodationOmr * factor);
        if (fixedRental === 0) {
          alloc.fourByFourOmr = ownership === 'personal' ? 0 : floor3(alloc.fourByFourOmr * factor);
        }
        alloc.campingGearOmr = floor3(alloc.campingGearOmr * factor);
        alloc.tourGuideOmr = floor3(alloc.tourGuideOmr * factor);
        alloc.baqalaFoodOmr = floor3(alloc.baqalaFoodOmr * factor);
        alloc.activitiesAndEntryOmr = floor3(alloc.activitiesAndEntryOmr * factor);
      }

      if (Array.isArray(parsed.days) && parsed.days.length > 0) {
        const daySum = parsed.days.reduce((s, d) => s + (Number(d.estimatedDayCostOmr) || 0), 0);
        if (daySum > parsedBudget && daySum > 0) {
          const dFactor = parsedBudget / daySum;
          parsed.days.forEach((d) => {
            d.estimatedDayCostOmr = Math.floor((Number(d.estimatedDayCostOmr) || 0) * dFactor * 1000) / 1000;
          });
        }
      }

      return res.json({ plan: parsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sadeeq Trip Planner failed.';
      return res.status(500).json({ error: message });
    }
  });

  const feedbackLog: Array<{
    id: string;
    kind: 'trip_rating' | 'spot_review' | 'app_feedback';
    rating: number;
    category: string;
    tags: string[];
    comment: string;
    planTitle?: string;
    spotName?: string;
    receivedAt: string;
  }> = [];

  app.get('/api/feedback', (_req: Request, res: Response) => {
    return res.json({ items: feedbackLog });
  });

  app.post('/api/feedback', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const kind: 'trip_rating' | 'spot_review' | 'app_feedback' =
      body.kind === 'trip_rating'
        ? 'trip_rating'
        : body.kind === 'spot_review'
          ? 'spot_review'
          : 'app_feedback';
    const rating = Number(body.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
    }
    const category =
      typeof body.category === 'string' && body.category.trim()
        ? body.category.trim().slice(0, 40)
        : 'general';
    const tags = Array.isArray(body.tags)
      ? body.tags.filter((t: unknown): t is string => typeof t === 'string').slice(0, 6)
      : [];
    const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 1000) : '';
    const planTitle =
      typeof body.planTitle === 'string' ? body.planTitle.trim().slice(0, 160) : undefined;
    const spotName =
      typeof body.spotName === 'string' ? body.spotName.trim().slice(0, 160) : undefined;

    const record = {
      id: `fb-${Date.now()}`,
      kind,
      rating: Math.round(rating),
      category,
      tags,
      comment,
      planTitle,
      spotName,
      receivedAt: new Date().toISOString(),
    };
    feedbackLog.unshift(record);
    if (feedbackLog.length > 100) {
      feedbackLog.length = 100;
    }

    return res.status(201).json({ ok: true, feedback: record });
  });

  const smePartnerApplications: Array<{
    id: string;
    businessName: string;
    villageWilayat: string;
    craftCategory: string;
    riyadaStatus: string;
    whatsappNumber: string;
    notes: string;
    submittedAt: string;
  }> = [];

  app.get('/api/sme-partner', (_req: Request, res: Response) => {
    return res.json({ applications: smePartnerApplications });
  });

  app.post('/api/sme-partner', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const businessName =
      typeof body.businessName === 'string' ? body.businessName.trim().slice(0, 120) : '';
    const villageWilayat =
      typeof body.villageWilayat === 'string' ? body.villageWilayat.trim().slice(0, 120) : '';
    const craftCategory =
      typeof body.craftCategory === 'string' ? body.craftCategory.trim().slice(0, 40) : '';
    const riyadaStatus =
      typeof body.riyadaStatus === 'string' ? body.riyadaStatus.trim().slice(0, 40) : '';
    const whatsappNumber =
      typeof body.whatsappNumber === 'string' ? body.whatsappNumber.trim().slice(0, 30) : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';

    if (!businessName || !villageWilayat || !whatsappNumber) {
      return res.status(400).json({
        error: 'Business name, Village/Wilayat, and WhatsApp number are required.',
      });
    }

    const record = {
      id: `SME-OM-${Math.floor(1000 + Math.random() * 9000)}`,
      businessName,
      villageWilayat,
      craftCategory: craftCategory || 'botanicals',
      riyadaStatus: riyadaStatus || 'active_riyada',
      whatsappNumber,
      notes,
      submittedAt: new Date().toISOString(),
    };
    smePartnerApplications.unshift(record);
    if (smePartnerApplications.length > 100) {
      smePartnerApplications.length = 100;
    }

    return res.status(201).json({ ok: true, application: record });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Safar Oman server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
