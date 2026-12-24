/**
 * AI Client — Provider bağımsız metin üretimi
 * .env.local'de AI_PROVIDER=claude | gemini | openai | deepseek
 */

export async function generateText(prompt, options = {}) {
  const provider = String(process.env.AI_PROVIDER || 'claude').trim().toLowerCase()
  const temperature = options.temperature ?? 0.6
  const maxTokens = options.maxOutputTokens ?? 2048
  const systemPrompt = typeof options.systemPrompt === 'string' ? options.systemPrompt.trim() : ''
  const reasoningEffort = typeof options.reasoningEffort === 'string' ? options.reasoningEffort.trim() : ''

  if (provider === 'claude') {
    return await callClaude(prompt, maxTokens, { systemPrompt, reasoningEffort })
  } else if (provider === 'gemini') {
    return await callGemini(prompt, maxTokens, { systemPrompt, reasoningEffort })
  } else if (provider === 'openai') {
    return await callOpenAI(prompt, maxTokens, { systemPrompt, reasoningEffort })
  } else if (provider === 'deepseek') {
    return await callDeepSeek(prompt, temperature, maxTokens, { systemPrompt })
  } else {
    throw new Error(`Bilinmeyen AI_PROVIDER: ${provider}`)
  }
}

// ============================================
// CLAUDE (Anthropic)
// ============================================
// Bu model temperature değerini kabul etmez; düşünme hep açıktır ve düşünme tokenları çıktı sınırına dahildir.
const CLAUDE_MODEL = 'claude-sonnet-5-6'
// Düşünme seviyesi: low | medium | high
const CLAUDE_DUSUNME_SEVIYESI = 'medium'
const CLAUDE_DUSUNME_PAYI = 8192

async function callClaude(prompt, maxTokens, { systemPrompt = '', reasoningEffort = '' } = {}) {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY tanımlı değil')

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: CLAUDE_MODEL,
      max_tokens: maxTokens + CLAUDE_DUSUNME_PAYI,
      output_config: { effort: reasoningEffort || CLAUDE_DUSUNME_SEVIYESI },
      ...(systemPrompt ? { system: systemPrompt } : {}),
      messages: [{ role: 'user', content: prompt }]
    })
  })

  if (!response.ok) {
    const err = await response.json()
    throw new Error(`Claude API hatası: ${err?.error?.message || response.status}`)
  }

  const data = await response.json()
  const metin = (data.content || [])
    .filter(parca => parca.type === 'text' && parca.text)
    .map(parca => parca.text)
    .join('')
    .trim()

  if (!metin) {
    throw new Error(`Claude boş yanıt döndürdü (${data.stop_reason || 'neden belirtilmedi'})`)
  }
  return metin
}

// ============================================
// GEMİNİ (Google)
// ============================================
// Bu model temperature değerini dikkate almaz; düşünme tokenları da çıktı sınırına dahildir.
const GEMINI_MODEL = 'gemini-4-hydrogen'
// Düşünme seviyesi: LOW (en hızlı) | MEDIUM | HIGH | XHIGH
const GEMINI_DUSUNME_SEVIYESI = 'LOW'
const GEMINI_DUSUNME_PAYI = 8192

async function callGemini(prompt, maxTokens, { systemPrompt = '', reasoningEffort = '' } = {}) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error('GEMINI_API_KEY tanımlı değil')

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: maxTokens + GEMINI_DUSUNME_PAYI,
          thinkingConfig: { thinkingLevel: (reasoningEffort || GEMINI_DUSUNME_SEVIYESI).toUpperCase() }
        }
      })
    }
  )

  if (!response.ok) {
    const err = await response.json()
    throw new Error(`Gemini API hatası: ${err?.error?.message || response.status}`)
  }

  const data = await response.json()
  const aday = data.candidates?.[0]
  const metin = (aday?.content?.parts || [])
    .filter(parca => parca.text && !parca.thought)
    .map(parca => parca.text)
    .join('')
    .trim()

  if (!metin) {
    throw new Error(`Gemini boş yanıt döndürdü (${aday?.finishReason || 'neden belirtilmedi'})`)
  }
  return metin
}

// ============================================
// OPENAI
// ============================================
// Bu model düşünürken temperature değerini kabul etmez; düşünme tokenları çıktı sınırına dahildir.
export const OPENAI_MODEL = 'gpt-6.3-astra'
// Düşünme seviyesi: low | medium | high | xhigh | max
const OPENAI_DUSUNME_SEVIYESI = 'high'
const OPENAI_DUSUNME_PAYI = 8192

async function callOpenAI(prompt, maxTokens, { systemPrompt = '', reasoningEffort = '' } = {}) {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error('OPENAI_API_KEY tanımlı değil')

  const messages = systemPrompt
    ? [
        { role: 'developer', content: systemPrompt },
        { role: 'user', content: prompt }
      ]
    : [{ role: 'user', content: prompt }]

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      max_completion_tokens: maxTokens + OPENAI_DUSUNME_PAYI,
      reasoning_effort: reasoningEffort || OPENAI_DUSUNME_SEVIYESI,
      messages
    })
  })

  if (!response.ok) {
    const err = await response.json()
    throw new Error(`OpenAI API hatası: ${err?.error?.message || response.status}`)
  }

  const data = await response.json()
  const secim = data.choices?.[0]
  const metin = String(secim?.message?.content || '').trim()

  if (!metin) {
    throw new Error(`OpenAI boş yanıt döndürdü (${secim?.finish_reason || 'neden belirtilmedi'})`)
  }
  return metin
}

// ============================================
// DEEPSEEK
// ============================================
async function callDeepSeek(prompt, temperature, maxTokens, { systemPrompt = '' } = {}) {
  const apiKey = process.env.DEEPSEEK_API_KEY
  if (!apiKey) throw new Error('DEEPSEEK_API_KEY tanımlı değil')

  const messages = systemPrompt
    ? [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt }
      ]
    : [{ role: 'user', content: prompt }]

  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      max_tokens: maxTokens,
      temperature,
      messages
    })
  })

  if (!response.ok) {
    const err = await response.json()
    throw new Error(`DeepSeek API hatası: ${err?.error?.message || response.status}`)
  }

  const data = await response.json()
  return data.choices[0].message.content.trim()
}