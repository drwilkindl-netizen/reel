// Smart Spanish Instagram Reel generator (local zero-key engine + optional Gemini API mode)

const DOMAIN_PACKS = [
  {
    match: /(caf[eé]|cocina|receta|comida|desayuno|almuerzo|cena|postre|batido|bebida|barista)/i,
    tags: ['#recetas', '#cocinafacil', '#tipscocina', '#foodie', '#hechoencasa'],
    hooks: (t) => [
      `El secreto detrás de ${t}`,
      `Dejaste de hacer mal ${t} hoy`,
      `3 claves para dominar ${t}`,
    ],
    points: [
      { badge: '01 · BASE', headline: 'La proporción lo cambia todo', subtext: 'Mide bien tus ingredientes antes de empezar. La precisión garantiza sabor constante.' },
      { badge: '02 · TEMPERATURA', headline: 'Controla el calor y el tiempo', subtext: 'El apuro arruina la textura. Dale el punto exacto para resaltar cada nota.' },
      { badge: '03 · DETALLE FINAL', headline: 'El toque que eleva el resultado', subtext: 'Sirve en el momento justo y cuida la presentación. Entra primero por los ojos.' },
    ],
  },
  {
    match: /(gym|gimnasio|ejercicio|rutina|abdominal|entrena|fitness|m[uú]sculo|bajar de peso|correr|salud|dieta)/i,
    tags: ['#fitness', '#entrenamiento', '#salud', '#habitossaludables', '#rutina'],
    hooks: (t) => [
      `La verdad sobre ${t} que pocos te dicen`,
      `No cometas este error con ${t}`,
      `Así transformas tu resultado en ${t}`,
    ],
    points: [
      { badge: '01 · TÉCNICA', headline: 'Prioriza la forma sobre el peso', subtext: 'Una repetición limpia vale el doble que diez apuradas y sin control.' },
      { badge: '02 · CONSTANCIA', headline: 'La intensidad real es semanal', subtext: 'No necesitas matarte un día; necesitas cumplir incluso cuando no hay ganas.' },
      { badge: '03 · RECUPERACIÓN', headline: 'Dormir y comer bien es entrenar', subtext: 'El progreso ocurre cuando descansas. Proteína, agua y sueño de calidad.' },
    ],
  },
  {
    match: /(dinero|ahorra|finanza|invert|negocio|venta|cliente|ingreso|emprend|marketing|instagram|crecer)/i,
    tags: ['#finanzaspersonales', '#emprendimiento', '#negocios', '#marketingdigital', '#crecimiento'],
    hooks: (t) => [
      `Lo que hubiera querido saber sobre ${t}`,
      `Por esto la mayoría se estanca en ${t}`,
      `Aplica esta regla hoy en ${t}`,
    ],
    points: [
      { badge: '01 · CLARIDAD', headline: 'Mide antes de escalar', subtext: 'Lo que no revisas en números se te escapa en decisiones impulsivas.' },
      { badge: '02 · SISTEMA', headline: 'Automatiza lo repetitivo', subtext: 'Separa primero lo importante antes de gastar energía o presupuesto.' },
      { badge: '03 · VALOR', headline: 'Resuelve un problema concreto', subtext: 'Cuando tu mensaje es específico, la confianza y los resultados llegan solos.' },
    ],
  },
  {
    match: /(foto|c[aá]mara|video|reel|edici[oó]n|celular|luz|iluminaci[oó]n|dise[ñn]o|contenido)/i,
    tags: ['#fotografia', '#creadordecontenido', '#videotips', '#ediciondevideo', '#reelsinstagram'],
    hooks: (t) => [
      `El truco sencillo para ${t}`,
      `Tu contenido mejora hoy con ${t}`,
      `3 ajustes rápidos para ${t}`,
    ],
    points: [
      { badge: '01 · LUZ', headline: 'Busca la mejor luz natural', subtext: 'Ponte frente a una ventana suave. La luz correcta supera cualquier cámara cara.' },
      { badge: '02 · ENCUADRE', headline: 'Limpia el fondo y acerca el plano', subtext: 'Elimina distracciones alrededor del sujeto y deja aire para tus subtítulos.' },
      { badge: '03 · RITMO', headline: 'Cambia de plano cada 3 segundos', subtext: 'El movimiento constante retiene la mirada hasta el último segundo del reel.' },
    ],
  },
  {
    match: /(h[aá]bito|productiv|tiempo|enfoc|estudi|leer|mente|disciplina|rutina|motivaci[oó]n|estr[eé]s)/i,
    tags: ['#productividad', '#habitos', '#disciplina', '#desarrollopersonal', '#enfoque'],
    hooks: (t) => [
      `La regla de 5 minutos para ${t}`,
      `Deja de posponer ${t} con esto`,
      `Lo que realmente funciona en ${t}`,
    ],
    points: [
      { badge: '01 · EMPIEZA PEQUEÑO', headline: 'Reduce la fricción inicial', subtext: 'Haz que empezar tome menos de dos minutos. La inercia hace el resto.' },
      { badge: '02 · BLOQUEA RUIDO', headline: 'Una sola tarea a la vez', subtext: 'Silencia notificaciones por 25 minutos y protege tu mejor bloque del día.' },
      { badge: '03 · RECOMPENSA', headline: 'Registra tu racha diaria', subtext: 'Ver tu progreso acumulado mantiene la motivación cuando el entusiasmo baja.' },
    ],
  },
  {
    match: /(viaje|playa|pa[ií]s|ciudad|turismo|oc[eé]ano|espacio|historia|dato|curios|ciencia|mundo)/i,
    tags: ['#datoscuriosos', '#sabiasque', '#aprendealgo', '#culturageneral', '#descubre'],
    hooks: (t) => [
      `Casi nadie conoce esto sobre ${t}`,
      `3 datos sobre ${t} que te sorprenden`,
      `Esto cambia cómo ves ${t}`,
    ],
    points: [
      { badge: '01 · EL INICIO', headline: 'Un detalle que pasa desapercibido', subtext: 'A simple vista parece común, pero esconde una historia increíble detrás.' },
      { badge: '02 · LA CLAVE', headline: 'La escala real impresiona', subtext: 'Cuando comparas las cifras con tu día a día, todo toma otra perspectiva.' },
      { badge: '03 · EL DATO FINAL', headline: 'Todavía queda mucho por explorar', subtext: 'Cada año aparecen hallazgos nuevos que desafían lo que creíamos saber.' },
    ],
  },
];

const FALLBACK_PACK = {
  tags: ['#reels', '#consejos', '#aprende', '#viral', '#instagramreels'],
  hooks: (t) => [
    `Lo esencial sobre ${t} en segundos`,
    `Así dominas ${t} sin complicarte`,
    `El error más común con ${t}`,
  ],
  points: [
    { badge: '01 · ENFOQUE', headline: 'Define lo más importante primero', subtext: 'Antes de actuar, elimina el ruido y quédate con lo que realmente mueve la aguja.' },
    { badge: '02 · ACCIÓN', headline: 'Aplica un paso simple hoy', subtext: 'Una pequeña prueba real te enseña más que horas pensando en la teoría.' },
    { badge: '03 · RESULTADO', headline: 'Ajusta rápido y repite', subtext: 'Revisa qué funcionó mejor, mejora ese detalle y conviértelo en tu ventaja.' },
  ],
};

function makeId(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function cleanTopic(raw) {
  return String(raw || '').trim().replace(/\s+/g, ' ');
}

function toShortTag(topic) {
  const words = topic
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !['como', 'para', 'sobre', 'mejor', 'hacer', 'este', 'esta', 'unos', 'unas', 'todo', 'cada'].includes(w));
  if (!words.length) return '#reelsenespanol';
  return `#${words.slice(0, 2).join('')}`;
}

function formatTopicCase(topic) {
  const cleaned = cleanTopic(topic);
  if (!cleaned) return 'tu tema';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function extractRequestedCount(topic) {
  const match = topic.match(/\b([2-5])\b/);
  return match ? Number(match[1]) : 3;
}

function getToneCopy(tone, topicLower) {
  switch (tone) {
    case 'educativo':
      return {
        hookBadge: 'GUÍA RÁPIDA',
        ctaHeadline: 'Guárdalo para aplicarlo luego',
        ctaSub: 'Compártelo con alguien que también necesite esta guía.',
        captionLead: `Guía rápida y práctica sobre ${topicLower}.`,
        ctaBadge: 'GUARDA ESTE REEL',
      };
    case 'storytelling':
      return {
        hookBadge: 'HISTORIA REAL',
        ctaHeadline: '¿Te ha pasado algo parecido?',
        ctaSub: 'Cuéntamelo en los comentarios y sígueme para la parte 2.',
        captionLead: `Una reflexión honesta sobre ${topicLower}.`,
        ctaBadge: 'TU TURNO',
      };
    case 'motivacional':
      return {
        hookBadge: 'EMPIEZA HOY',
        ctaHeadline: 'El mejor momento es hoy',
        ctaSub: 'Guarda este recordatorio y etiqueta a quien va a lograrlo contigo.',
        captionLead: `Un recordatorio corto para avanzar con ${topicLower}.`,
        ctaBadge: 'DA EL PRIMER PASO',
      };
    case 'producto':
      return {
        hookBadge: 'NOVEDAD',
        ctaHeadline: 'Pruébalo antes que nadie',
        ctaSub: 'Comenta «INFO» o entra al enlace del perfil para todos los detalles.',
        captionLead: `Descubre por qué todos están hablando de ${topicLower}.`,
        ctaBadge: 'COMENTA «INFO»',
      };
    case 'viral':
    default:
      return {
        hookBadge: 'NO TE LO PIERDAS',
        ctaHeadline: 'Guarda esto antes de olvidarlo',
        ctaSub: 'Sígueme para más ideas prácticas y comenta qué tema quieres ver.',
        captionLead: `Esto resume lo más útil sobre ${topicLower} en segundos.`,
        ctaBadge: 'SÍGUEME Y GUARDA',
      };
  }
}

export function generateLocalReel({
  topic,
  tone = 'viral',
  targetDuration = 30,
  paletteId = 'coral',
  captionStyle = 'bold-pop',
  musicMood = 'lofi',
  handle = '@tu_cuenta',
}) {
  const cleaned = formatTopicCase(topic || '3 hábitos para ser más productivo');
  const topicLower = cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
  const pack = DOMAIN_PACKS.find((p) => p.match.test(cleaned)) || FALLBACK_PACK;
  const toneCopy = getToneCopy(tone, topicLower);
  const altHooks = pack.hooks(topicLower);
  const motions = ['zoom-in', 'pan-right', 'zoom-out', 'pan-left', 'pulse'];

  // Pick number of middle points based on requested duration or topic number
  const reqCount = extractRequestedCount(cleaned);
  let pointCount = Math.min(Math.max(reqCount, 3), 4);
  if (targetDuration <= 15) pointCount = 2;
  else if (targetDuration >= 45) pointCount = Math.max(pointCount, 4);

  const selectedPoints = [];
  for (let i = 0; i < pointCount; i += 1) {
    if (i < pack.points.length) {
      selectedPoints.push(pack.points[i]);
    } else {
      selectedPoints.push({
        badge: `0${i + 1} · EXTRA`,
        headline: 'Mantén el ritmo y la constancia',
        subtext: `Repetir lo básico en ${topicLower} siempre supera buscar atajos mágicos.`,
      });
    }
  }

  // Distribute duration across hook + points + CTA cleanly
  const totalScenes = selectedPoints.length + 2;
  const hookDur = Math.max(3, Math.round(targetDuration * 0.18));
  const ctaDur = Math.max(3, Math.round(targetDuration * 0.16));
  const middleTotal = Math.max(totalScenes * 2, targetDuration - hookDur - ctaDur);
  const perMiddle = Math.max(3, Math.round(middleTotal / selectedPoints.length));

  const scenes = [
    {
      id: makeId('scene'),
      role: 'Gancho',
      badge: toneCopy.hookBadge,
      headline: cleaned,
      subtext: altHooks[0] !== cleaned ? 'Quédate hasta el final. El último punto marca la diferencia.' : 'En menos de un minuto tienes la clave completa.',
      duration: hookDur,
      motion: 'zoom-in',
    },
    ...selectedPoints.map((pt, idx) => ({
      id: makeId('scene'),
      role: `Punto ${idx + 1}`,
      badge: pt.badge,
      headline: pt.headline,
      subtext: pt.subtext,
      duration: perMiddle,
      motion: motions[(idx + 1) % motions.length],
    })),
    {
      id: makeId('scene'),
      role: 'CTA',
      badge: toneCopy.ctaBadge,
      headline: toneCopy.ctaHeadline,
      subtext: toneCopy.ctaSub,
      duration: ctaDur,
      motion: 'pulse',
    },
  ];

  const dynamicTag = toShortTag(cleaned);
  const hashtags = [...new Set([dynamicTag, ...pack.tags, '#reels', '#parati'])].slice(0, 7);

  const captionLines = [
    `${cleaned} 👇`,
    '',
    toneCopy.captionLead,
    '',
    ...selectedPoints.map((pt, i) => `${i + 1}. ${pt.headline}`),
    '',
    toneCopy.ctaSub,
    '',
    hashtags.join(' '),
  ];

  return {
    id: makeId('reel'),
    topic: cleaned,
    tone,
    paletteId,
    captionStyle,
    musicMood,
    targetDuration,
    handle,
    scenes,
    caption: captionLines.join('\n'),
    hashtags,
    altHooks,
    source: 'local',
    updatedAt: new Date().toISOString(),
  };
}

// Optional live Gemini API generator (client-side using the user's own API key)
export async function generateGeminiReel({
  topic,
  tone = 'viral',
  targetDuration = 30,
  paletteId = 'coral',
  captionStyle = 'bold-pop',
  musicMood = 'lofi',
  handle = '@tu_cuenta',
  apiKey,
  model = 'gemini-2.5-flash',
}) {
  const cleaned = formatTopicCase(topic);
  const sceneCount = targetDuration <= 15 ? 4 : targetDuration <= 30 ? 5 : 6;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = `Eres un director creativo experto en Instagram Reels virales en español.
Crea un Reel completo sobre el tema: "${cleaned}".
Tono deseado: ${tone}.
Duración total aproximada: ${targetDuration} segundos.
Número exacto de escenas: ${sceneCount} (primera escena = Gancho, últimas escena = CTA, intermedias = Puntos de valor).

Responde ÚNICAMENTE con un objeto JSON válido con esta estructura exacta (sin markdown, sin comillas invertidas):
{
  "altHooks": ["gancho alternativo 1", "gancho alternativo 2", "gancho alternativo 3"],
  "scenes": [
    {
      "role": "Gancho",
      "badge": "2-3 PALABRAS MAYUSCULAS",
      "headline": "Título corto y potente (máximo 9 palabras)",
      "subtext": "Texto de apoyo claro y directo (máximo 20 palabras)",
      "duration": 5
    }
  ],
  "caption": "Descripción lista para publicar en Instagram con saltos de línea y llamada a la acción",
  "hashtags": ["#tag1", "#tag2", "#tag3", "#tag4", "#tag5", "#tag6"]
}

Asegúrate de que la suma de duration sea cercana a ${targetDuration} segundos, en español natural, directo y sin relleno.`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.85,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API respondió ${res.status}: ${errText.slice(0, 180) || 'Revisa tu clave API o modelo.'}`);
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const jsonText = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(jsonText);

  if (!parsed?.scenes || !Array.isArray(parsed.scenes) || parsed.scenes.length < 2) {
    throw new Error('La respuesta de Gemini no incluyó escenas válidas.');
  }

  const motions = ['zoom-in', 'pan-right', 'zoom-out', 'pan-left', 'pulse'];
  const scenes = parsed.scenes.map((s, idx) => ({
    id: makeId('scene'),
    role: String(s.role || (idx === 0 ? 'Gancho' : idx === parsed.scenes.length - 1 ? 'CTA' : `Punto ${idx}`)),
    badge: String(s.badge || `0${idx + 1}`).toUpperCase().slice(0, 26),
    headline: String(s.headline || cleaned).slice(0, 110),
    subtext: String(s.subtext || '').slice(0, 220),
    duration: Math.max(2, Math.min(15, Number(s.duration) || Math.round(targetDuration / parsed.scenes.length))),
    motion: motions[idx % motions.length],
  }));

  const hashtags = Array.isArray(parsed.hashtags) && parsed.hashtags.length
    ? parsed.hashtags.map((h) => (String(h).startsWith('#') ? String(h) : `#${h}`)).slice(0, 8)
    : [toShortTag(cleaned), '#reels', '#parati'];

  return {
    id: makeId('reel'),
    topic: cleaned,
    tone,
    paletteId,
    captionStyle,
    musicMood,
    targetDuration,
    handle,
    scenes,
    caption: String(parsed.caption || `${cleaned}\n\n${hashtags.join(' ')}`),
    hashtags,
    altHooks: Array.isArray(parsed.altHooks) && parsed.altHooks.length
      ? parsed.altHooks.map(String).slice(0, 3)
      : FALLBACK_PACK.hooks(cleaned.toLowerCase()),
    source: 'gemini',
    updatedAt: new Date().toISOString(),
  };
}
