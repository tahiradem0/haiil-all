import { useState } from 'react';
import { Check, CheckCircle2, ChevronRight, Loader2 } from 'lucide-react';
import './index.css';

const questions = [
  {
    id: 'struggle',
    en: '1. What is your biggest struggle when trying to stay consistent with fitness?',
    am: '1. Gym ወይም ሌሎች እንቅስቃሴዎችን እናዳይሰሩ ያስቸገርዎት ነገር ምንድን ነው?',
    options: [
      { id: 'time', en: 'Time', am: 'ጊዜ ማጣት' },
      { id: 'motivation', en: 'Motivation', am: 'መነሳሳት ማጣት' },
      { id: 'knowledge', en: 'Knowledge (Don\'t know what to do)', am: 'ምን መስራት እንዳለብኝ አላውቅም' },
      { id: 'cost', en: 'Cost', am: 'ውድ መሆን' }
    ]
  },
  {
    id: 'gym_frustration',
    en: '2. What is the most frustrating part of your current gym experience?',
    am: '2. አሁን ባሉበት ወይም በነበሩበት የ Gym ቆይታ ምን ነገሮች ያበሳጭዎታል?',
    options: [
      { id: 'crowds', en: 'Too crowded', am: 'በጣም የተጨናነቀ ነው' },
      { id: 'equipment', en: 'Old/broken equipment', am: 'አሮጌ ወይም የተበላሹ እቃዎች' },
      { id: 'payment', en: 'Payment issues', am: 'የክፍያ ችግሮች' },
      { id: 'guidance', en: 'No guidance/coaching', am: 'ምንም አይነት እገዛ ወይም አሰልጣኝ የለም' }
    ]
  },
  {
    id: 'diet_struggle',
    en: '3. What is your biggest struggle with eating healthy?',
    am: '3. ጤናማ አመጋገብ እንዳይከተሉ ያደረግዎ ምንድን ነው?',
    options: [
      { id: 'expensive', en: 'Too expensive', am: 'በጣም ውድ ነው' },
      { id: 'hard_to_cook', en: 'Hard/takes time to cook', am: 'ለማብሰል ጊዜ ይወስዳል' },
      { id: 'dont_know', en: 'Don\'t know what to eat', am: 'ምን መብላት እንዳለብኝ አላውቅም' },
      { id: 'cravings', en: 'Craving junk food', am: 'ለጣፋጭ ነገሮች ያለ ፍላጎት' }
    ]
  },
  {
    id: 'ai_recipe',
    en: '4. What if you had an app that suggests daily nutrition foods and tells you exactly how much your body needs to reach your goal?',
    am: '4. ግብዎን ወይም fitness goal (የሰውነት ቅርፅ ፣ ጤናማነት...) ለማሳካት ሚጠቅም application ወይም መተግበሪያ ቢኖር ይጠቀማሉ?',
    options: [
      { id: 'yes_definitely', en: 'Yes, definitely', am: 'አዎ፣ በእርግጠኝነት' },
      { id: 'maybe', en: 'Maybe', am: 'ምናልባት' },
      { id: 'no_prefer_self', en: 'No, I prefer deciding myself', am: 'አይ፣ ራሴ መወሰን እመርጣለሁ' }
    ]
  },
  {
    id: 'fake_supplements',
    en: '5. Have you ever bought fake or expired fitness supplements?',
    am: '5. ከዚህ በፊት ጊዜያቸው ያለፈባቸው (Supplements) ገዝተው ያውቃሉ?',
    options: [
      { id: 'yes', en: 'Yes', am: 'አዎ' },
      { id: 'no', en: 'No', am: 'አይ' },
      { id: 'not_sure', en: 'Not sure', am: 'እርግጠኛ አይደለሁም' }
    ]
  },
  {
    id: 'buy_in_app',
    en: '6. Would you buy supplements directly through a gym app if it guaranteed authenticity and same-day delivery?',
    am: '6. ትክክለኛ እና ፈጣን የሆነ online መተግበሪያ (application) ቢያገኙ supplement (creatinine ,protein powder ...) እና ሌሎችን ለሰውነት ግንባታ ሚጠቅሙ ነገሮችን ይገዛሉ?',
    options: [
      { id: 'yes', en: 'Yes, absolutely', am: 'አዎ፣ በእርግጠኝነት' },
      { id: 'maybe', en: 'Maybe, depends on price', am: 'ምናልባት፣ በዋጋው ይወሰናል' },
      { id: 'no', en: 'No, I prefer physical stores', am: 'አይ፣ በአካል ሱቅ ሄጄ እመርጣለሁ' }
    ]
  },
  {
    id: 'rewards',
    en: '7. If an app rewarded you with discounts for hitting your weekly gym targets, would it motivate you?',
    am: '7. በሳምንት ውስጥ ከእረፍት ቀናቶች ውጭ ያለማቋረጥ እንቅስቃሴ ስላደረጉ ወይም gym ስላልቀሩ ሽልማት ቢያገኙ gym ይቀሩ ነበር?',
    options: [
      { id: 'very_much', en: 'Yes, very much', am: 'አዎ፣ በጣም' },
      { id: 'a_little', en: 'Yes, a little', am: 'አዎ፣ ትንሽ' },
      { id: 'no', en: 'No, it wouldn\'t change my habits', am: 'አይ፣ ልምዴን አይቀይረውም' }
    ]
  },
  {
    id: 'leaderboard',
    en: '8. Would you enjoy competing on a public gym leaderboard for monthly prizes?',
    am: '8. ጂም streak ወይም ጅም ላለመቅረት ከጓደኛዎ ጋር መወዳደር ይፈልጋሉ?',
    options: [
      { id: 'yes', en: 'Yes, I love competition', am: 'አዎ፣ ውድድር እወዳለሁ' },
      { id: 'no', en: 'No, I prefer working out privately', am: 'አይ፣ ለብቻዬ መስራት እመርጣለሁ' }
    ]
  },
  {
    id: 'shake_preference',
    en: '9. Do you prefer your daily nutrition/food needs to be delivered as a milk shake or protein shake?',
    am: '9. ለሰውነትዎ የሚፈልጉትን ምግብ በሚልክ ሼክ ወይስ በፕሮቲን ሼክ መልክ ቢቀርብልዎ ይመርጣሉ?',
    options: [
      { id: 'milk_shake', en: 'Milk Shake', am: 'ሚልክ ሼክ (Milk Shake)' },
      { id: 'protein_shake', en: 'Protein Shake', am: 'ፕሮቲን ሼክ (Protein Shake)' },
      { id: 'solid_food', en: 'Solid Food', am: 'መደበኛ ምግብ (Solid Food)' },
      { id: 'both', en: 'A mix of shakes and food', am: 'የሁለቱም ቅልቅል' }
    ]
  },
  {
    id: 'smart_gym',
    en: '10. Are you comfortable using a fully automated/smart gym?',
    am: '10. ሙሉ በሙሉ በቴክኖሎጂ የተደገፈ (Smart) ጂም ለመጠቀም ምቹ ነዎት?',
    options: [
      { id: 'very_comfortable', en: 'Yes, very comfortable', am: 'አዎ፣ በጣም ምቹ ነው' },
      { id: 'with_help', en: 'Yes, if someone shows me how', am: 'አዎ፣ የሚያሳየኝ ሰው ካለ' },
      { id: 'no', en: 'No, I prefer traditional gyms', am: 'አይ፣ የተለመደው ጂም እመርጣለሁ' }
    ]
  },
  {
    id: 'buy_marketplace',
    en: '11. Are you comfortable buying gym products on an online marketplace?',
    am: '11. የጂም እቃዎችን እና ማሟያዎችን (Supplements) በኦንላይን ገበያ ላይ መግዛት ምቹ ነው?',
    options: [
      { id: 'yes', en: 'Yes, absolutely', am: 'አዎ፣ በእርግጠኝነት' },
      { id: 'maybe', en: 'Maybe, depends on the trust/seller', am: 'ምናልባት፣ በሻጩ ታማኝነት ይወሰናል' },
      { id: 'no', en: 'No, I prefer physical shops', am: 'አይ፣ በአካል ሱቅ መግዛት እመርጣለሁ' }
    ]
  },
  {
    id: 'single_dose_supplements',
    en: '12. Would you buy supplements in single-day dosages (e.g., buying one scoop of creatine for daily usage)?',
    am: '12. ማሟያዎችን ለዕለታዊ ፍጆታ (ለምሳሌ የአንድ ቀን ክሬቲን) በሚል ተከፋፍለው ቢሸጡ ይገዛሉ?',
    options: [
      { id: 'yes_convenient', en: 'Yes, it is very convenient', am: 'አዎ፣ በጣም አመቺ ነው' },
      { id: 'sometimes', en: 'Only sometimes (e.g., when I forget mine)', am: 'አንዳንዴ ብቻ (የራሴን ስረሳ)' },
      { id: 'no_bulk', en: 'No, I prefer buying bulk/tubs', am: 'አይ፣ በጅምላ/በእቃው መግዛት እመርጣለሁ' }
    ]
  }
];

function App() {
  const [lang, setLang] = useState('en');
  const [name, setName] = useState('');
  const [answers, setAnswers] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const t = (en, am) => lang === 'en' ? en : am;

  const handleSelect = (questionId, optionId) => {
    setAnswers(prev => {
      const current = prev[questionId] || [];
      if (current.includes(optionId)) {
        return { ...prev, [questionId]: current.filter(id => id !== optionId) };
      } else {
        return { ...prev, [questionId]: [...current, optionId] };
      }
    });
  };

  const isFormValid = name.trim() && Object.keys(answers).filter(k => answers[k].length > 0).length === questions.length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return alert(t('Please enter your name', 'እባክዎ ስምዎን ያስገቡ'));
    if (!isFormValid) {
      return alert(t('Please answer all questions before submitting.', 'እባክዎ ከመላክዎ በፊት ሁሉንም ጥያቄዎች ይመልሱ።'));
    }

    setIsSubmitting(true);
    try {
      const res = await fetchWithFailover('/survey/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, language: lang, answers })
      });
      if (res.ok) {
        setIsSuccess(true);
      } else {
        alert(t('Something went wrong. Please try again.', 'ችግር አጋጥሟል። እባክዎ እንደገና ይሞክሩ።'));
      }
    } catch (error) {
      console.error(error);
      alert(t('Network error. Please try again.', 'የኔትወርክ ችግር። እባክዎ እንደገና ይሞክሩ።'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetSurvey = () => {
    setName('');
    setAnswers({});
    setIsSuccess(false);
    window.scrollTo(0, 0);
  };

  if (isSuccess) {
    return (
      <div className="container">
        <div className="card">
          <div className="success-state">
            <div className="success-icon">
              <CheckCircle2 size={40} />
            </div>
            <h2>{t('Thank You!', 'እናመሰግናለን!')}</h2>
            <p>{t('Your feedback is incredibly valuable in helping us build the future of fitness in Ethiopia.', 'የእርስዎ አስተያየት በኢትዮጵያ ውስጥ የአካል ብቃት የወደፊት ጉዞን እንድንገነባ ይረዳናል።')}</p>
            <button className="btn-primary" onClick={resetSurvey} style={{ marginTop: '20px' }}>
              {t('Submit Another Response', 'ሌላ አስተያየት አስገባ')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="card">
        <div className="header">
          <h1>{t('HAIIL Survey', 'የ HAIIL መጠይቅ')}</h1>
          <p>{t('Help us build the ultimate fitness ecosystem.', 'በኢትዮጵያ ውስጥ ምርጥ የ Fitness Ecosystem ለመገንባት ሀሳብዎን ያካፍሉን!')}</p>
        </div>

        <div className="lang-toggle">
          <button 
            className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
            onClick={() => setLang('en')}
          >
            English
          </button>
          <button 
            className={`lang-btn ${lang === 'am' ? 'active' : ''}`}
            onClick={() => setLang('am')}
          >
            አማርኛ
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>
          
          <div className="form-group">
            <label>{t('Your Name', 'ስምዎ')}</label>
            <input 
              type="text" 
              placeholder={t('Enter your full name', 'ሙሉ ስምዎን ያስገቡ')} 
              value={name}
              onChange={e => setName(e.target.value)}
              required
            />
          </div>

          <div className="questions-container">
            {questions.map((q) => (
              <div key={q.id} className="question">
                <div className="question-title">{t(q.en, q.am)}</div>
                <div className="options-grid">
                  {q.options.map(opt => {
                    const isSelected = (answers[q.id] || []).includes(opt.id);
                    return (
                      <label key={opt.id} className={`option-label ${isSelected ? 'selected' : ''}`}>
                        <input 
                          type="checkbox" 
                          name={q.id} 
                          value={opt.id}
                          checked={isSelected}
                          onChange={() => handleSelect(q.id, opt.id)}
                        />
                        <span>{t(opt.en, opt.am)}</span>
                        {isSelected && <Check size={18} color="var(--primary-color)" style={{ marginLeft: 'auto' }} />}
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <button 
            type="submit" 
            className="btn-primary" 
            disabled={isSubmitting || !isFormValid}
          >
            {isSubmitting ? (
              <Loader2 className="animate-spin" />
            ) : (
              <>
                {t('Submit Survey', 'መጠይቁን ላክ')} <ChevronRight size={18} />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default App;


async function fetchWithFailover(endpoint, options = {}) {
  const servers = ['https://haiil-backend-2.onrender.com', 'https://haiil-backend-2.onrender.com'];
  let activeIndex = parseInt(localStorage.getItem('activeServerIndex') || '0');
  for (let i = 0; i < servers.length; i++) {
    const idx = (activeIndex + i) % servers.length;
    try {
      const res = await fetch(servers[idx] + endpoint, options);
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 404)) {
        localStorage.setItem('activeServerIndex', idx.toString());
        return res;
      }
    } catch (e) { console.warn('Server ' + servers[idx] + ' failed'); }
  }
  throw new Error('All servers failed');
}
