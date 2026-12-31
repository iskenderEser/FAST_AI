'use client';

import { useState, useEffect } from 'react';
import { AlertTriangle, Loader2, Compass, ChevronDown, ClipboardCheck } from 'lucide-react';
import { useFastCPR } from '../../context/FastCPRContext';
import { Accordion } from '../ui/Accordion';

const LEARNING_STYLES = [
  {
    id: 'activist',
    label: 'ACTIVIST',
    name: 'Activist',
    desc: 'Yeniliğe ve gerçek deneyime açıktır; hızlıca denemek ister.',
  },
  {
    id: 'reflector',
    label: 'REFLECTOR',
    name: 'Reflector',
    desc: 'Farklı gözlem ve deneyimleri dikkatle dinler; çok yönlü değerlendirdikten sonra karar verir.',
  },
  {
    id: 'theorist',
    label: 'THEORIST',
    name: 'Theorist',
    desc: 'Bilimsel dayanağa, rasyonel çerçeveye ve neden-sonuç tutarlılığına önem verir.',
  },
  {
    id: 'pragmatist',
    label: 'PRAGMATIST',
    name: 'Pragmatist',
    desc: 'Uygulanabilirliğe odaklanır; pratikte hemen işe yarayan net çözümü ister.',
  }
];

const STYLE_TO_ID = {
  Activist:   'activist',
  Reflector:  'reflector',
  Theorist:   'theorist',
  Pragmatist: 'pragmatist'
};

const STYLE_MAP = {
  'CE+AE': 'Activist',
  'CE+RO': 'Reflector',
  'AC+RO': 'Theorist',
  'AC+AE': 'Pragmatist'
};

const ANA_MAX = 16;
const ALT_MAX = 8;

// ============================================
// SELECTABLE OPTION CARD
// ============================================

function SelectableOptionCard({ question, isSelected, onClick, isEven, disabled }) {
  const cardClass = [
    'kart2__option',
    isSelected ? 'kart2__option--selected' : '',
    isEven ? 'kart2__option--even' : 'kart2__option--odd',
    disabled && !isSelected ? 'kart2__locked' : ''
  ].filter(Boolean).join(' ');

  function handleKeyDown(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!disabled || isSelected) onClick();
    }
  }

  return (
    <div
      className={cardClass}
      onClick={() => { if (!disabled || isSelected) onClick(); }}
      role="button"
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      <div className={isSelected ? 'kart2__checkbox kart2__checkbox--selected' : 'kart2__checkbox'}>
        {isSelected && (
          <svg aria-hidden="true" width="9" height="7" viewBox="0 0 9 7" fill="none">
            <path d="M1 3.5L3.5 6L8 1" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        )}
      </div>
      <span className={isSelected ? 'kart2__option-text kart2__option-text--selected' : 'kart2__option-text'}>
        {question.soru}
      </span>
    </div>
  );
}

// ============================================
// WARNING MESSAGE
// ============================================

function WarningMessage({ message }) {
  if (!message) return null;
  return (
    <div className="kart2__warning ui-inline-icon">
      <AlertTriangle size={13} aria-hidden="true" className="ui-icon-shrink" />
      <span>{message}</span>
    </div>
  );
}

// ============================================
// SORU LİSTESİ
// ============================================

function QuestionList({ questions, selections, onCheck, anaKilitli }) {
  return (
    <div className="kart2__list">
      {questions.map((q, i) => {
        const isSelected = !!selections[q.sira];
        const disabled = anaKilitli && !isSelected;
        return (
          <SelectableOptionCard
            key={q.sira}
            question={q}
            isSelected={isSelected}
            onClick={() => onCheck(q.sira)}
            isEven={i % 2 === 0}
            disabled={disabled}
          />
        );
      })}
    </div>
  );
}

// ============================================
// LSA TEST CONTENT
// ============================================

function LSATestContent() {
  const { handleLSAStyleCalculated } = useFastCPR();

  const [questions, setQuestions]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [selections, setSelections] = useState({});

  const [acikAna, setAcikAna] = useState('algilama');
  const [acikAlt, setAcikAlt] = useState('CE');

  const [uyariAlg, setUyariAlg] = useState('');
  const [uyariIsl, setUyariIsl] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res  = await fetch('/fast/api/cpr/get-content?type=lsa');
        const data = await res.json();
        if (data.success && data.lsa) setQuestions(data.lsa);
      } catch (err) {
        console.error('LSA soruları yüklenemedi:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const ce = questions.filter(q => q.eksen === 'CE');
  const ac = questions.filter(q => q.eksen === 'AC');
  const ro = questions.filter(q => q.eksen === 'RO');
  const ae = questions.filter(q => q.eksen === 'AE');

  function getCount(list) {
    return list.filter(q => !!selections[q.sira]).length;
  }

  const ceCount  = getCount(ce);
  const acCount  = getCount(ac);
  const roCount  = getCount(ro);
  const aeCount  = getCount(ae);
  const algCount = ceCount + acCount;
  const islCount = roCount + aeCount;

  const algKilitli = algCount >= ANA_MAX;
  const islKilitli = islCount >= ANA_MAX;

  function handleCheck(sira) {
    const next = { ...selections, [sira]: !selections[sira] };
    setSelections(next);
    compute(next);
  }

  function compute(sel) {
    const scores = { CE: 0, AC: 0, AE: 0, RO: 0 };
    questions.forEach(q => { if (sel[q.sira]) scores[q.eksen]++; });

    const algEsit = scores.CE > 0 && scores.CE === scores.AC;
    const islEsit = scores.AE > 0 && scores.AE === scores.RO;

    setUyariAlg(algEsit
      ? `Yaşayarak (CE: ${scores.CE}) ve Kavramsallaştırarak (AC: ${scores.AC}) eşit. Birini öne çıkaracak şekilde seçimlerinizi gözden geçirin.`
      : '');
    setUyariIsl(islEsit
      ? `Gözlemleyerek (RO: ${scores.RO}) ve Yaparak (AE: ${scores.AE}) eşit. Birini öne çıkaracak şekilde seçimlerinizi gözden geçirin.`
      : '');

    const alg = scores.CE > scores.AC ? 'CE' : scores.AC > scores.CE ? 'AC' : null;
    const isl = scores.AE > scores.RO ? 'AE' : scores.RO > scores.AE ? 'RO' : null;

    if (alg && isl) {
      const styleKey = `${alg}+${isl}`;
      const stil = STYLE_MAP[styleKey];
      if (stil) handleLSAStyleCalculated(stil, STYLE_TO_ID);
    }
  }

  if (loading) {
    return (
      <div className="kart2__loading ui-inline-icon ui-inline-icon--center">
        <Loader2 size={14} className="ui-spin" aria-hidden="true" />
        <span>Yükleniyor...</span>
      </div>
    );
  }

  const renderAxisBlock = (axisKey, axisTitle, axisCount, warningMsg, subItems) => {
    const isAxisOpen = acikAna === axisKey;
    return (
      <div className={`fast-lsa-axis${isAxisOpen ? ' is-open' : ''}`}>
        <button
          type="button"
          className="fast-lsa-axis__head"
          aria-expanded={isAxisOpen}
          onClick={() => setAcikAna(prev => (prev === axisKey ? null : axisKey))}
        >
          <span className="fast-lsa-axis__title">{axisTitle}</span>
          <span className="fast-lsa-axis__right">
            <span className="fast-lsa-counter">{axisCount} / {ANA_MAX}</span>
            <ChevronDown size={16} className="fast-lsa-chev" aria-hidden="true" />
          </span>
        </button>

        {isAxisOpen && (
          <div className="fast-lsa-axis__body">
            {warningMsg && <WarningMessage message={warningMsg} />}

            {subItems.map(({ key, label, count, list, locked }) => {
              const isSubOpen = acikAlt === key;
              return (
                <div key={key} className={`fast-lsa-sub${isSubOpen ? ' is-open' : ''}`}>
                  <button
                    type="button"
                    className="fast-lsa-sub__head"
                    aria-expanded={isSubOpen}
                    onClick={() => setAcikAlt(prev => (prev === key ? null : key))}
                  >
                    <span className="fast-lsa-sub__title">{label}</span>
                    <span className="fast-lsa-axis__right">
                      <span className="fast-lsa-counter fast-lsa-counter--sub">{count} / {ALT_MAX}</span>
                      <ChevronDown size={15} className="fast-lsa-chev" aria-hidden="true" />
                    </span>
                  </button>

                  {isSubOpen && (
                    <div className="fast-lsa-sub__body">
                      <QuestionList
                        questions={list}
                        selections={selections}
                        onCheck={handleCheck}
                        anaKilitli={locked}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fast-lsa-stack">
      {renderAxisBlock('algilama', 'Bilgiyi Nasıl Algılıyor?', algCount, uyariAlg, [
        { key: 'CE', label: 'Yaşayarak', count: ceCount, list: ce, locked: algKilitli },
        { key: 'AC', label: 'Kavramsallaştırarak', count: acCount, list: ac, locked: algKilitli },
      ])}

      {renderAxisBlock('isleme', 'Bilgiyi Nasıl İşliyor?', islCount, uyariIsl, [
        { key: 'RO', label: 'Gözlemleyerek', count: roCount, list: ro, locked: islKilitli },
        { key: 'AE', label: 'Yaparak', count: aeCount, list: ae, locked: islKilitli },
      ])}
    </div>
  );
}

// ============================================
// MAIN EXPORT
// ============================================

export default function Kart2OgrenmStili() {
  const { learningStyles, handleLearningStyleToggle, handleToggleAll } = useFastCPR();
  const [lsaOpen, setLsaOpen] = useState(false);
  const allSelected = learningStyles.length === LEARNING_STYLES.length;
  const hasSelection = learningStyles.length > 0;

  const styleHeaderBadge =
    learningStyles.length === 1
      ? (LEARNING_STYLES.find((s) => s.id === learningStyles[0])?.name || learningStyles[0])
      : learningStyles.length > 1
        ? `${learningStyles.length} Stil`
        : 'Seçim Bekleniyor';

  return (
    <Accordion
      variant="step"
      stepLabel="Adım 02"
      icon={Compass}
      title="Öğrenme Stili"
      subtitle={
        <>
          Herkesin öğrenme stili farklıdır ve farklı öğrenir. Karşınızdakinin öğrenme stilini doğrudan seçebileceğiniz gibi
          <br className="fast-subtitle-break" /> LSA aracılığıyla belirleyebilirsiniz. FAST&apos;te öğrenme stili zorunludur.
        </>
      }
      defaultOpen={true}
      badgeTone={hasSelection ? 'green' : 'neutral'}
      counterBadge={styleHeaderBadge}
    >
      <section className="fast-card-section">
        <div className="fast-style-picker-top">
          <span className="fast-field-label" style={{ margin: 0 }}>
            Görüşülecek kişinin öğrenme stilini seçiniz
          </span>
          <button
            type="button"
            className="fast-text-action"
            style={{ margin: 0, padding: 0 }}
            onClick={() => handleToggleAll(LEARNING_STYLES)}
          >
            {allSelected ? 'Seçimi Kaldır' : 'Hepsini Seç'}
          </button>
        </div>

        <div className="fast-style-picker-grid">
          {LEARNING_STYLES.map((s) => {
            const isSelected = learningStyles.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                className={`fast-style-tile${isSelected ? ' is-selected' : ''}`}
                onClick={() => handleLearningStyleToggle(s.id)}
                aria-pressed={isSelected}
              >
                <div className="fast-style-tile__head">
                  <span>{s.name}</span>
                  <span className="fast-style-check" aria-hidden="true">
                    {isSelected ? '✓' : ''}
                  </span>
                </div>
                <div className="fast-style-tile__desc">{s.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="fast-card-section fast-card-section--lsa">
        <button
          type="button"
          className={`fast-lsa-section-toggle${lsaOpen ? ' is-open' : ''}`}
          aria-expanded={lsaOpen}
          onClick={() => setLsaOpen(prev => !prev)}
        >
          <span className="fast-lsa-section-toggle__left">
            <ClipboardCheck size={18} aria-hidden="true" />
            <span className="fast-lsa-section-toggle__title">
              Öğrenme Stili Değerlendirmesi (LSA)
            </span>
          </span>
          <span className="fast-lsa-section-toggle__right">
            <span className="fast-optional-tag">İsteğe bağlı</span>
            <ChevronDown size={18} className="fast-lsa-chev" aria-hidden="true" />
          </span>
        </button>

        {lsaOpen && (
          <div className="fast-lsa-section-body">
            <LSATestContent />
          </div>
        )}
      </section>
    </Accordion>
  );
}