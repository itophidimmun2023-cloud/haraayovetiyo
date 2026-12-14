import { GoogleGenAI, Type } from '@google/genai';
import fs from 'fs';
import path from 'path';
import { FRONTEND_DIR, UPLOADS_DIR } from '../config/env.js';
import { getDistrictCoordinates, haversineDistanceKm } from '../data/nepalLocations.js';
import { MatchModel } from '../models/MatchModel.js';

let cachedClient = null;

function getAiClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets');
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

function cosineSimilarity(a, b) {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return Math.max(0, Math.min(1, dot / (Math.sqrt(normA) * Math.sqrt(normB))));
}

function loadLocalImageInline(imgUrl) {
  try {
    if (!imgUrl) return null;
    if (imgUrl.startsWith('data:image/')) {
      const match = imgUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (match) return { mimeType: match[1], data: match[2] };
      return null;
    }
    if (imgUrl.startsWith('/uploads/') || imgUrl.startsWith('/src/assets/')) {
      const isUpload = imgUrl.startsWith('/uploads/');
      const baseDir = isUpload ? UPLOADS_DIR : path.resolve(FRONTEND_DIR, 'src/assets');
      const rel = imgUrl.replace(/^\/(uploads|src\/assets)\//, '');
      const resolved = path.resolve(baseDir, rel);
      if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) return null;
      const ext = path.extname(resolved).toLowerCase();
      const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      return { data: fs.readFileSync(resolved).toString('base64'), mimeType };
    }
    return null;
  } catch {
    return null;
  }
}

async function embedText(text) {
  try {
    const ai = getAiClient();
    const res = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: text,
    });
    return res.embeddings?.[0]?.values || null;
  } catch {
    return null;
  }
}

async function embedImageOrVisual(report) {
  try {
    const ai = getAiClient();
    const firstImg = report.images?.[0];
    const inline = firstImg ? loadLocalImageInline(firstImg) : null;
    if (inline) {
      const res = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: [{ inlineData: { data: inline.data, mimeType: inline.mimeType } }],
      });
      return res.embeddings?.[0]?.values || null;
    }
    const visualSummary = [
      report.itemName,
      report.brand || '',
      report.color || '',
      report.identifyingFeatures || '',
    ]
      .filter(Boolean)
      .join(' ');
    if (!visualSummary.trim()) return null;
    const res = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: visualSummary,
    });
    return res.embeddings?.[0]?.values || null;
  } catch {
    return null;
  }
}

function tokenJaccard(a, b) {
  const tokA = new Set(String(a || '').toLowerCase().split(/[^a-z0-9\u0900-\u097f]+/).filter((t) => t.length > 1));
  const tokB = new Set(String(b || '').toLowerCase().split(/[^a-z0-9\u0900-\u097f]+/).filter((t) => t.length > 1));
  if (tokA.size === 0 || tokB.size === 0) return 0;
  let inter = 0;
  for (const t of tokA) if (tokB.has(t)) inter++;
  return inter / (tokA.size + tokB.size - inter);
}

function computeAttributeScore(a, b) {
  let score = 0;
  if (String(a.category || '').toLowerCase() === String(b.category || '').toLowerCase()) score += 0.45;
  if (a.subcategory && b.subcategory && a.subcategory.toLowerCase() === b.subcategory.toLowerCase()) score += 0.1;
  if (a.brand && b.brand && a.brand.toLowerCase() === b.brand.toLowerCase()) score += 0.2;
  if (a.color && b.color && a.color.toLowerCase() === b.color.toLowerCase()) score += 0.15;
  score += 0.1 * tokenJaccard(a.itemName, b.itemName);
  return Math.min(1, score);
}

function computeLocationScore(a, b) {
  let distanceKm = null;
  const coordsA = a.lat && a.lng ? { lat: a.lat, lng: a.lng } : getDistrictCoordinates(a.district);
  const coordsB = b.lat && b.lng ? { lat: b.lat, lng: b.lng } : getDistrictCoordinates(b.district);
  if (coordsA && coordsB) {
    distanceKm = haversineDistanceKm(coordsA.lat, coordsA.lng, coordsB.lat, coordsB.lng);
  }

  let score = 0;
  if (String(a.district || '').toLowerCase() === String(b.district || '').toLowerCase()) {
    score = 0.75;
    if (a.localLevel && b.localLevel && a.localLevel.toLowerCase() === b.localLevel.toLowerCase()) {
      score = 0.95;
    }
    if (a.specificLocation && b.specificLocation) {
      score = Math.min(1, score + 0.1 * tokenJaccard(a.specificLocation, b.specificLocation));
    }
  } else if (String(a.province || '').toLowerCase() === String(b.province || '').toLowerCase()) {
    score = 0.35;
  } else if (distanceKm !== null) {
    score = Math.max(0, Math.exp(-distanceKm / 80) * 0.6);
  }
  return { score, distanceKm };
}

function computeDateScore(dateA, dateB) {
  const tA = Date.parse(dateA);
  const tB = Date.parse(dateB);
  if (Number.isNaN(tA) || Number.isNaN(tB)) return { score: 0.4, daysDiff: null };
  const daysDiff = Math.round(Math.abs(tA - tB) / (1000 * 60 * 60 * 24));
  const score = daysDiff === 0 ? 1 : Math.max(0, Math.exp(-daysDiff / 14));
  return { score, daysDiff };
}

function computeMetadataScore(a, b) {
  const tA = a.travelInfo || {};
  const tB = b.travelInfo || {};
  if (!tA.mode && !tB.mode) return 0.35;
  let score = 0;
  if (tA.mode && tB.mode && tA.mode === tB.mode) score += 0.35;
  if (tA.from && tB.from && tA.from.toLowerCase() === tB.from.toLowerCase()) score += 0.25;
  if (tA.to && tB.to && tA.to.toLowerCase() === tB.to.toLowerCase()) score += 0.25;
  if (tA.vehicleNumber && tB.vehicleNumber && tA.vehicleNumber.toLowerCase() === tB.vehicleNumber.toLowerCase()) score += 0.15;
  return Math.min(1, score);
}

export async function runAIMatchingForReport(source, candidates, weights, thresholds) {
  const targetType =
    source.type === 'LOST'
      ? 'FOUND'
      : source.type === 'FOUND'
      ? 'LOST'
      : source.type === 'MISSING_PERSON'
      ? 'FOUND_PERSON'
      : 'MISSING_PERSON';

  const filtered = candidates.filter(
    (c) => c.id !== source.id && c.type === targetType && c.status !== 'RETURNED' && c.status !== 'CLOSED'
  );
  if (filtered.length === 0) return [];

  const sourceText = `${source.title} ${source.itemName} ${source.category} ${source.brand || ''} ${source.color || ''} ${source.identifyingFeatures || ''} ${source.description}`;
  const [sourceTextEmb, sourceImgEmb] = await Promise.all([
    embedText(sourceText),
    embedImageOrVisual(source),
  ]);

  const totalWeight =
    weights.image + weights.description + weights.attributes + weights.location + weights.date + weights.metadata || 100;

  const scored = [];

  for (const cand of filtered.slice(0, 20)) {
    const attrScore = computeAttributeScore(source, cand);
    const { score: locScore, distanceKm } = computeLocationScore(source, cand);
    const { score: dateScore, daysDiff } = computeDateScore(source.eventDate, cand.eventDate);
    const metaScore = computeMetadataScore(source, cand);

    const candText = `${cand.title} ${cand.itemName} ${cand.category} ${cand.brand || ''} ${cand.color || ''} ${cand.identifyingFeatures || ''} ${cand.description}`;
    let descSim = tokenJaccard(sourceText, candText);
    if (sourceTextEmb) {
      const candEmb = await embedText(candText);
      if (candEmb) descSim = Math.max(descSim, cosineSimilarity(sourceTextEmb, candEmb));
    }

    let imgSim = attrScore * 0.6;
    if (sourceImgEmb && (source.images?.length || cand.images?.length)) {
      const candImgEmb = await embedImageOrVisual(cand);
      if (candImgEmb) imgSim = cosineSimilarity(sourceImgEmb, candImgEmb);
    }

    const weighted =
      (imgSim * weights.image +
        descSim * weights.description +
        attrScore * weights.attributes +
        locScore * weights.location +
        dateScore * weights.date +
        metaScore * weights.metadata) /
      totalWeight;

    const finalScore = Math.round(Math.min(99, Math.max(5, weighted * 100)));
    scored.push({
      candidate: cand,
      score: finalScore,
      distanceKm,
      daysDiff,
      breakdown: {
        image: Math.round(imgSim * 100),
        description: Math.round(descSim * 100),
        attributes: Math.round(attrScore * 100),
        location: Math.round(locScore * 100),
        date: Math.round(dateScore * 100),
        metadata: Math.round(metaScore * 100),
      },
    });
  }

  scored.sort((a, b) => b.score - a.score);
  const topCandidates = scored.filter((s) => s.score >= 30).slice(0, 5);
  if (topCandidates.length === 0) return [];

  const ai = getAiClient();
  const results = [];

  for (const item of topCandidates) {
    const lost = source.type === 'LOST' || source.type === 'MISSING_PERSON' ? source : item.candidate;
    const found = source.type === 'FOUND' || source.type === 'FOUND_PERSON' ? source : item.candidate;

    let explanation = `Matched on ${item.breakdown.attributes}% attribute alignment and ${item.breakdown.location}% location proximity in ${lost.district}. Verify hidden identifying details before handoff.`;
    let explanationNe = `${lost.district} क्षेत्रको स्थान नजिकपन (${item.breakdown.location}%) र वस्तुको विवरण मिलान (${item.breakdown.description}%) का आधारमा सम्भावित मेल देखिएको छ। हस्तान्तरण अघि स्वामित्व प्रमाणित गर्नुहोस्।`;

    try {
      const resp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Compare these two public Lost & Found reports in Nepal (NO private verification secrets are included). Give a concise, helpful 1-2 sentence explanation in English and Nepali explaining why they might match and what to verify.\nLOST: ${lost.title} | ${lost.itemName} | ${lost.category} | Brand: ${lost.brand || 'N/A'} | Color: ${lost.color || 'N/A'} | Features: ${lost.identifyingFeatures || 'N/A'} | Location: ${lost.localLevel || ''}, ${lost.district}, ${lost.province} | Date: ${lost.eventDate} | Desc: ${lost.description}\nFOUND: ${found.title} | ${found.itemName} | ${found.category} | Brand: ${found.brand || 'N/A'} | Color: ${found.color || 'N/A'} | Features: ${found.identifyingFeatures || 'N/A'} | Location: ${found.localLevel || ''}, ${found.district}, ${found.province} | Date: ${found.eventDate} | Desc: ${found.description}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              explanation: { type: Type.STRING },
              explanationNe: { type: Type.STRING },
            },
            required: ['explanation', 'explanationNe'],
          },
        },
      });
      if (resp.text) {
        const parsed = JSON.parse(resp.text);
        if (parsed.explanation) explanation = parsed.explanation;
        if (parsed.explanationNe) explanationNe = parsed.explanationNe;
      }
    } catch {
      // Keep deterministic explanation if Gemini explanation call throttles
    }

    const matchLevel = MatchModel.computeLevel(item.score, thresholds);

    results.push({
      lostReportId: lost.id,
      foundReportId: found.id,
      lostOwnerId: lost.ownerId,
      foundOwnerId: found.ownerId,
      score: item.score,
      matchLevel,
      distanceKm: item.distanceKm,
      daysDiff: item.daysDiff,
      breakdown: item.breakdown,
      explanation,
      explanationNe,
    });
  }

  return results;
}

export async function generateSmartReportFromText(inputText, language) {
  const ai = getAiClient();
  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Extract structured Lost & Found report fields from this user description (language preference: ${language}). Only use provinces from Nepal's 7 provinces (Koshi Province, Madhesh Province, Bagmati Province, Gandaki Province, Lumbini Province, Karnali Province, Sudurpashchim Province) if inferable.\n\nUser input: "${inputText}"`,
    config: {
      systemInstruction:
        'You are the Haraayo Vetiyo Smart Report Assistant for Nepal. Never include sensitive full document numbers or IMEIs in the public description; summarize safely.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          type: { type: Type.STRING, description: 'LOST, FOUND, MISSING_PERSON, or FOUND_PERSON' },
          title: { type: Type.STRING },
          itemName: { type: Type.STRING },
          category: { type: Type.STRING },
          brand: { type: Type.STRING },
          color: { type: Type.STRING },
          identifyingFeatures: { type: Type.STRING },
          description: { type: Type.STRING },
          province: { type: Type.STRING },
          district: { type: Type.STRING },
          specificLocation: { type: Type.STRING },
          eventDate: { type: Type.STRING, description: 'YYYY-MM-DD if known or empty' },
        },
        required: ['type', 'title', 'itemName', 'category', 'description'],
      },
    },
  });
  return JSON.parse(resp.text || '{}');
}
