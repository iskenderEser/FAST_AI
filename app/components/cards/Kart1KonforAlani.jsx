'use client';

import React, { useState, useEffect } from 'react';
import { Loader2, AlertCircle, CheckCircle2, SlidersHorizontal, ArrowLeftRight, Info } from 'lucide-react';
import { Accordion } from '../ui/Accordion';

// ============================================
// CONSTANTS
// ============================================

const BEHAVIORS = [
  'Duruş',
  'Ellerin Kullanımı',
  'Göz Teması',
  'İçerik',
  'Kelime Sayısı',
  'Konuşma Hızı',
  'Mimikler',
  'Sesin Hacmi'
];

const ENDPOINTS = {
  'Konuşma Hızı':      { low: 'Yavaş',     high: 'Hızlı'     },
  'Sesin Hacmi':       { low: 'Zayıf',     high: 'Güçlü'     },
  'Mimikler':          { low: 'Kontrollü', high: 'Hareketli' },
  'Göz Teması':        { low: 'Dolaylı',   high: 'Doğrudan'  },
  'Ellerin Kullanımı': { low: 'Az',        high: 'Çok'       },
  'Duruş':             { low: 'Çekingen',  high: 'Atak'      },
  'İçerik':            { low: 'Hikayeler', high: 'Gerçekler' },
  'Kelime Sayısı':     { low: 'Az',        high: 'Çok'       }
};

// ============================================
// HELPERS
// ============================================

function calculateBehaviorAnalysis(myVals, otherVals) {
  const differences = [];
  const similarities = [];

  BEHAVIORS.forEach((name, idx) => {
    const diff = Math.abs(myVals[idx] - otherVals[idx]);
    const item = {
      name,
      my: myVals[idx],
      other: otherVals[idx],
      diff,
      myLabel: myVals[idx] <= 3 ? 'Düşük' : myVals[idx] >= 7 ? 'Yüksek' : 'Orta',
      otherLabel: otherVals[idx] <= 3 ? 'Düşük' : otherVals[idx] >= 7 ? 'Yüksek' : 'Orta'
    };
    if (diff >= 3) differences.push(item);
    else similarities.push(item);
  });

  return { differences, similarities };
}

function parseSuggestions(suggestionsText) {
  const suggestionMap = {};

  function normalizeName(raw) {
    return raw
      .replace(/^#{1,6}\s*/, '')   // ## başlıklar
      .replace(/\*{1,2}/g, '')      // bold işaretleri
      .replace(/^[-•]\s*/, '')      // bullet işaretleri
      .replace(/:$/, '')            // trailing colon
      .trim();
  }

  function findBehavior(text) {
    const normalized = normalizeName(text);
    return BEHAVIORS.find(
      b => b.localeCompare(normalized, 'tr', { sensitivity: 'accent' }) === 0
    ) || null;
  }

  const blocks = suggestionsText.split(/\n\n+/);

  blocks.forEach(block => {
    const lines = block.trim().split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) return;

    const firstLine = lines[0];

    // Case 1: "**Duruş:** Açıklama..." veya "Duruş: Açıklama..." — isim ve içerik aynı satırda
    const inlineMatch = firstLine.match(/^(#{1,6}\s*)?(\*{1,2})?(.+?)(\*{1,2})?:\s*(.+)$/);
    if (inlineMatch) {
      const candidateName = normalizeName(inlineMatch[3]);
      const behavior = findBehavior(candidateName);
      if (behavior) {
        const inlineText = inlineMatch[5].trim();
        const rest = lines.slice(1).join(' ').trim();
        const full = [inlineText, rest].filter(Boolean).join(' ').trim();
        if (full.length > 0) suggestionMap[behavior] = full;
        return;
      }
    }

    // Case 2: "**Duruş**\nAçıklama..." — isim tek satır, içerik alt satırlarda
    const behavior = findBehavior(firstLine);
    if (behavior) {
      const rest = lines.slice(1).join(' ').trim();
      if (rest.length > 0) suggestionMap[behavior] = rest;
    }
  });

  return suggestionMap;
}

// ============================================
// BEHAVIOR SCALE LIST (v5.8)
// ============================================

function BehaviorScaleList({ activePerson, selections, onSelect }) {
  const peerKey = activePerson === 'other' ? 'me' : 'other';
  const activeArr = selections[activePerson];
  const peerArr = selections[peerKey];

  return (
    <div className="fast-behavior-list">
      {BEHAVIORS.map((name, idx) => {
        const ep = ENDPOINTS[name];
        const myVal = selections.me[idx];
        const otherVal = selections.other[idx];
        const diff = myVal !== null && otherVal !== null ? Math.abs(myVal - otherVal) : 0;

        return (
          <div key={name} className="fast-behavior-row">
            <div className="fast-behavior-label">
              <div className="fast-behavior-label__text">
                <span>{name}</span>
                {ep && (
                  <small className="fast-behavior-endpoints">
                    {ep.low} ↔ {ep.high}
                  </small>
                )}
              </div>
              {diff >= 3 && <span className="fast-diff-tag">Δ {diff}</span>}
            </div>

            <div className="fast-scale-strip" role="radiogroup" aria-label={name}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((v) => {
                const isSelected = activeArr[idx] === v;
                const isPeer = peerArr[idx] === v;
                const cls = [
                  'fast-scale-btn',
                  isSelected ? 'is-selected' : '',
                  isPeer ? 'is-peer' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={cls}
                    onClick={() => onSelect(idx, v)}
                  >
                    {v}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ============================================
// BEHAVIOR ANALYSIS CARD
// ============================================

function BehaviorAnalysisCard({ behavior, suggestion }) {
  return (
    <div className="fast-insight-card">
      <div className="fast-insight-card__top">
        <span>{behavior.name}</span>
        <span className="fast-diff-tag">
          Sizin: {behavior.my} · Onun: {behavior.other}
        </span>
      </div>
      <p>{suggestion || 'Görüşmede karşınızdakinin temposuna bir kademe yaklaşarak konfor alanı oluşturabilirsiniz.'}</p>
    </div>
  );
}

// ============================================
// LOADING STATE
// ============================================

function LoadingState() {
  return (
    <div className="kart1-loading ui-inline-icon ui-inline-icon--center">
      <Loader2 size={14} className="ui-spin" aria-hidden="true" />
      <span>Yapay zeka analiz yapıyor...</span>
    </div>
  );
}

// ============================================
// MAIN COMPONENT
// ============================================

function ComfortZoneContent({ selections, setSelections, results, setResults, loading, setLoading }) {
  const [activePerson, setActivePerson] = useState('other');

  useEffect(() => {
    const meDone = selections.me.every(v => v !== null);
    const otherDone = selections.other.every(v => v !== null);
    if (meDone && otherDone) {
      analyzeAndSuggest(selections.me, selections.other);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSelect(prefix, idx, val) {
    const updated = {
      ...selections,
      [prefix]: selections[prefix].map((v, i) => i === idx ? val : v)
    };
    setSelections(updated);

    const meDone = updated.me.every(v => v !== null);
    const otherDone = updated.other.every(v => v !== null);

    if (meDone && otherDone) {
      analyzeAndSuggest(updated.me, updated.other);
    } else {
      setResults(null);
    }
  }

  function handleReset(prefix) {
    setSelections(prev => ({ ...prev, [prefix]: Array(BEHAVIORS.length).fill(null) }));
    setResults(null);
  }

  function doneCount(prefix) {
    return selections[prefix].filter(v => v !== null).length;
  }

  async function analyzeAndSuggest(myVals, otherVals) {
    const { differences, similarities } = calculateBehaviorAnalysis(myVals, otherVals);
    setLoading(true);

    try {
      const response = await fetch('/fast/api/cpr/analyze-comfort', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ differences, similarities })
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.error);

      const suggestionMap = parseSuggestions(data.suggestions);
      setResults({ differences, similarities, suggestionMap });
    } catch (err) {
      console.error('Analiz hatası:', err);
      setResults({ error: true });
    } finally {
      setLoading(false);
    }
  }

  const activeCount = doneCount(activePerson);
  const otherMissing = BEHAVIORS.filter((_, idx) => selections.other[idx] === null);
  const meMissing = BEHAVIORS.filter((_, idx) => selections.me[idx] === null);
  const totalSelected = (BEHAVIORS.length - otherMissing.length) + (BEHAVIORS.length - meMissing.length);
  const isAnalysisComplete = otherMissing.length === 0 && meMissing.length === 0;

  const renderMissingGuide = () => {
    if (isAnalysisComplete || loading) return null;

    if (totalSelected === 0) {
      return (
        <div className="fast-missing-guide" role="status">
          <Info size={15} aria-hidden="true" />
          <span>
            Uyum ve uyumlanma önerilerini görmek için <strong>Onun Davranışları</strong> ve{' '}
            <strong>Benim Davranışlarım</strong> sekmelerindeki 8 davranışı derecelendirin.
          </span>
        </div>
      );
    }

    const activeMissing = activePerson === 'other' ? otherMissing : meMissing;
    const peerPerson = activePerson === 'other' ? 'me' : 'other';
    const peerMissing = activePerson === 'other' ? meMissing : otherMissing;
    const activeTitle = activePerson === 'other' ? 'Onun Davranışları' : 'Benim Davranışlarım';
    const peerTitle = peerPerson === 'other' ? 'Onun Davranışları' : 'Benim Davranışlarım';

    return (
      <div className="fast-missing-guide" role="status">
        <Info size={15} aria-hidden="true" />
        <div className="fast-missing-guide__content">
          {activeMissing.length > 0 && (
            <div>
              <strong>{activeTitle}</strong> sekmesinde eksik ({activeMissing.length}):{' '}
              <span>{activeMissing.join(', ')}</span>
            </div>
          )}
          {peerMissing.length > 0 && (
            <div>
              <button
                type="button"
                className="fast-missing-guide__switch"
                onClick={() => setActivePerson(peerPerson)}
              >
                {peerTitle} sekmesine geç
              </button>
              {' — '}
              {peerMissing.length === BEHAVIORS.length ? (
                <span>8 davranış henüz derecelendirilmedi</span>
              ) : (
                <>
                  eksik ({peerMissing.length}): <span>{peerMissing.join(', ')}</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="fast-card-section">
      <div className="fast-comfort-toolbar">
        <div className="fast-person-switch" role="group" aria-label="Davranış Profili">
          <button
            type="button"
            className={activePerson === 'other' ? 'is-active' : ''}
            onClick={() => setActivePerson('other')}
          >
            Onun Davranışları ({doneCount('other')}/{BEHAVIORS.length})
          </button>
          <button
            type="button"
            className={activePerson === 'me' ? 'is-active' : ''}
            onClick={() => setActivePerson('me')}
          >
            Benim Davranışlarım ({doneCount('me')}/{BEHAVIORS.length})
          </button>
        </div>

        <div className="fast-scale-legend">
          <span>
            <i className="fast-legend-dot" aria-hidden="true" />
            Diğer profilin puanı
          </span>
          {activeCount > 0 && (
            <button
              type="button"
              className="fast-inline-reset"
              onClick={() => handleReset(activePerson)}
            >
              Temizle
            </button>
          )}
        </div>
      </div>

      <BehaviorScaleList
        activePerson={activePerson}
        selections={selections}
        onSelect={(idx, val) => handleSelect(activePerson, idx, val)}
      />

      {renderMissingGuide()}

      {loading && <LoadingState />}

      {results && !loading && (
        <div className="fast-comfort-results">
          {results.error ? (
            <div className="kart1-error ui-inline-icon">
              <AlertCircle size={14} aria-hidden="true" />
              <span>Analiz yapılamadı, tekrar deneyin.</span>
            </div>
          ) : (
            <>
              {results.similarities.length > 0 && (
                <div className="fast-result-group fast-result-group--inline">
                  <div className="fast-result-group__head">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <h4>Uyumlu Davranışlarınız:</h4>
                  </div>
                  <div className="fast-similarity-chips">
                    {results.similarities.map(s => (
                      <span key={s.name} className="fast-similarity-chip">
                        ✓ {s.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {results.differences.length > 0 && (
                <div className="fast-result-group">
                  <div className="fast-result-group__head">
                    <ArrowLeftRight size={16} aria-hidden="true" />
                    <h4>Uyumlanma Fırsatlarınız</h4>
                  </div>
                  <div className="fast-comfort-insights">
                    {results.differences.map(d => (
                      <BehaviorAnalysisCard
                        key={d.name}
                        behavior={d}
                        suggestion={results.suggestionMap[d.name]}
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

export default function Kart1KonforAlani() {
  const [selections, setSelections] = useState({
    me: Array(BEHAVIORS.length).fill(null),
    other: Array(BEHAVIORS.length).fill(null)
  });
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const isAnalysisReady =
    selections.me.every(v => v !== null) &&
    selections.other.every(v => v !== null);

  return (
    <Accordion
      variant="step"
      stepLabel="Adım 01"
      icon={SlidersHorizontal}
      title="Konfor Alanı"
      subtitle={
        <>
          Karşınızdakinin gözlemlediğiniz davranışlarıyla kendi davranışlarınızı işaretleyin
          <br className="fast-subtitle-break" /> ve uyumlanabileceğiniz davranışlarınızın analizini görün
        </>
      }
      badgeTone={isAnalysisReady ? 'green' : 'neutral'}
      counterBadge={isAnalysisReady ? 'Analiz Hazır' : 'Seçim Bekleniyor'}
      defaultOpen={true}
    >
      <ComfortZoneContent
        selections={selections}
        setSelections={setSelections}
        results={results}
        setResults={setResults}
        loading={loading}
        setLoading={setLoading}
      />
    </Accordion>
  );
}