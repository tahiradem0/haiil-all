import { useState } from 'react';
import { Check, CheckCircle2, ChevronRight, Loader2 } from 'lucide-react';
import './index.css';

const questions = [
  {
    id: 'struggle',
    en: '1. What is your biggest struggle when trying to stay consistent with fitness?',
    am: '1. የአካል ብቃት እንቅስቃሴዎን አዘውትሮ ለመስራት ትልቁ ፈተናዎ ምንድነው?',
    options: [
      { id: 'time', en: 'Time', am: 'ጊዜ ማጣት' },
      { id: 'motivation', en: 'Motivation', am: 'መነሳሳት ማጣት' },
      { id: 'knowledge', en: 'Knowledge (Don\'t know what to do)', am: 'ምን መስራት እንዳለብኝ አላውቅም' },
      { id: 'cost', en: 'Cost', am: 'ውድ መሆን' }
    ]
  },
  {
    id: 'days_per_week',
    en: '2. How many days a week do you usually work out?',
    am: '2. በሳምንት ስንት ቀናት ስፖርት ይሰራሉ?',
    options: [
      { id: '0-1', en: '0-1 days', am: '0-1 ቀናት' },
      { id: '2-3', en: '2-3 days', am: '2-3 ቀናት' },
      { id: '4-5', en: '4-5 days', am: '4-5 ቀናት' },
      { id: '6-7', en: '6-7 days', am: '6-7 ቀናት' }
    ]
  },
  {
    id: 'gym_frustration',
    en: '3. What is the most frustrating part of your current gym experience?',
    am: '3. አሁን ባለዎት የጂም ተሞክሮ ውስጥ በጣም የሚያበሳጭዎ ነገር ምንድነው?',
    options: [
      { id: 'crowds', en: 'Too crowded', am: 'በጣም የተጨናነቀ ነው' },
      { id: 'equipment', en: 'Old/broken equipment', am: 'አሮጌ ወይም የተበላሹ እቃዎች' },
      { id: 'payment', en: 'Payment issues', am: 'የክፍያ ችግሮች' },
      { id: 'guidance', en: 'No guidance/coaching', am: 'ምንም አይነት እገዛ ወይም አሰልጣኝ የለም' }
    ]
  },
  {
    id: 'digital_pass',
    en: '4. Would you prefer a digital QR/NFC pass on your phone over a physical gym ID card?',
    am: '4. ከካርድ ይልቅ በስልክዎ ላይ ዲጂታል መግቢያ (QR) መጠቀምን ይመርጣሉ?',
    options: [
      { id: 'yes', en: 'Yes, definitely', am: 'አዎ፣ በእርግጠኝነት' },
      { id: 'no', en: 'No, I prefer physical cards', am: 'አይ፣ ካርድ እመርጣለሁ' },
      { id: 'maybe', en: 'Not sure', am: 'እርግጠኛ አይደለሁም' }
    ]
  },
  {
    id: 'multi_gym',
    en: '5. How appealing is a single membership that allows access to multiple gyms?',
    am: '5. በአንድ አባልነት ወደ ተለያዩ ጂሞች መግባት መቻል ምን ያህል ይማርክዎታል?',
    options: [
      { id: 'very', en: 'Very appealing', am: 'በጣም ይማርከኛል' },
      { id: 'somewhat', en: 'Somewhat appealing', am: 'በመጠኑ ይማርከኛል' },
      { id: 'not_really', en: 'Not really appealing', am: 'አይማርከኝም' }
    ]
  },
  {
    id: 'diet_struggle',
    en: '6. What is your biggest struggle with eating healthy?',
    am: '6. ጤናማ አመጋገብን ለመከተል ትልቁ ችግርዎ ምንድነው?',
    options: [
      { id: 'expensive', en: 'Too expensive', am: 'በጣም ውድ ነው' },
      { id: 'hard_to_cook', en: 'Hard/takes time to cook', am: 'ለማብሰል ጊዜ ይወስዳል' },
      { id: 'dont_know', en: 'Don\'t know what to eat', am: 'ምን መብላት እንዳለብኝ አላውቅም' },
      { id: 'cravings', en: 'Craving junk food', am: 'ለጣፋጭ ነገሮች ያለ ፍላጎት' }
    ]
  },
  {
    id: 'ai_recipe',
    en: '7. If an AI could scan your fridge and generate a healthy recipe, would you use it?',
    am: '7. ፎቶ በማንሳት ብቻ ካሉዎት ግብዓቶች ጤናማ ምግብ የሚያዘጋጅልዎ ቴክኖሎጂ ቢኖር ይጠቀማሉ?',
    options: [
      { id: 'yes_always', en: 'Yes, all the time', am: 'አዎ፣ ሁልጊዜ' },
      { id: 'yes_sometimes', en: 'Yes, sometimes', am: 'አዎ፣ አንዳንዴ' },
      { id: 'no', en: 'No, I prefer my own recipes', am: 'አይ፣ የራሴን ምግብ እመርጣለሁ' }
    ]
  },
  {
    id: 'fake_supplements',
    en: '8. Have you ever bought fake or expired fitness supplements?',
    am: '8. ከዚህ በፊት የውሸት ወይም ጊዜያቸው ያለፈባቸው ማሟያዎችን (Supplements) ገዝተው ያውቃሉ?',
    options: [
      { id: 'yes', en: 'Yes', am: 'አዎ' },
      { id: 'no', en: 'No', am: 'አይ' },
      { id: 'not_sure', en: 'Not sure', am: 'እርግጠኛ አይደለሁም' }
    ]
  },
  {
    id: 'buy_in_app',
    en: '9. Would you buy supplements directly through a gym app if it guaranteed authenticity and same-day delivery?',
    am: '9. ትክክለኛነታቸውን እና ፈጣን አቅርቦትን የሚያረጋግጥ የጂም መተግበሪያ ቢኖር ማሟያዎችን በዛው ይገዛሉ?',
    options: [
      { id: 'yes', en: 'Yes, absolutely', am: 'አዎ፣ በእርግጠኝነት' },
      { id: 'maybe', en: 'Maybe, depends on price', am: 'ምናልባት፣ በዋጋው ይወሰናል' },
      { id: 'no', en: 'No, I prefer physical stores', am: 'አይ፣ በአካል ሱቅ ሄጄ እመርጣለሁ' }
    ]
  },
  {
    id: 'rewards',
    en: '10. If an app rewarded you with discounts for hitting your weekly gym targets, would it motivate you?',
    am: '10. ሳምንታዊ ግቦችዎን በማሳካትዎ የዋጋ ቅናሽ ሽልማት ቢያገኙ ያነሳሳዎታል?',
    options: [
      { id: 'very_much', en: 'Yes, very much', am: 'አዎ፣ በጣም' },
      { id: 'a_little', en: 'Yes, a little', am: 'አዎ፣ ትንሽ' },
      { id: 'no', en: 'No, it wouldn\'t change my habits', am: 'አይ፣ ልምዴን አይቀይረውም' }
    ]
  },
  {
    id: 'leaderboard',
    en: '11. Would you enjoy competing on a public gym leaderboard for monthly prizes?',
    am: '11. ለወርሃዊ ሽልማቶች ከሌሎች አባላት ጋር መወዳደር ይፈልጋሉ?',
    options: [
      { id: 'yes', en: 'Yes, I love competition', am: 'አዎ፣ ውድድር እወዳለሁ' },
      { id: 'no', en: 'No, I prefer working out privately', am: 'አይ፣ ለብቻዬ መስራት እመርጣለሁ' }
    ]
  },
  {
    id: 'shake_preference',
    en: '12. Do you prefer your daily nutrition/food needs to be delivered as a milk shake or protein shake?',
    am: '12. ለሰውነትዎ የሚፈልጉትን ምግብ በሚልክ ሼክ ወይስ በፕሮቲን ሼክ መልክ ቢቀርብልዎ ይመርጣሉ?',
    options: [
      { id: 'milk_shake', en: 'Milk Shake', am: 'ሚልክ ሼክ (Milk Shake)' },
      { id: 'protein_shake', en: 'Protein Shake', am: 'ፕሮቲን ሼክ (Protein Shake)' },
      { id: 'solid_food', en: 'Solid Food', am: 'መደበኛ ምግብ (Solid Food)' },
      { id: 'both', en: 'A mix of shakes and food', am: 'የሁለቱም ቅልቅል' }
    ]
  },
  {
    id: 'smart_gym',
    en: '13. Are you comfortable using a fully automated/smart gym?',
    am: '13. ሙሉ በሙሉ በቴክኖሎጂ የተደገፈ (Smart) ጂም ለመጠቀም ምቹ ነዎት?',
    options: [
      { id: 'very_comfortable', en: 'Yes, very comfortable', am: 'አዎ፣ በጣም ምቹ ነው' },
      { id: 'with_help', en: 'Yes, if someone shows me how', am: 'አዎ፣ የሚያሳየኝ ሰው ካለ' },
      { id: 'no', en: 'No, I prefer traditional gyms', am: 'አይ፣ የተለመደው ጂም እመርጣለሁ' }
    ]
  },
  {
    id: 'buy_marketplace',
    en: '14. Are you comfortable buying gym products on an online marketplace?',
    am: '14. የጂም እቃዎችን እና ማሟያዎችን (Supplements) በኦንላይን ገበያ ላይ መግዛት ምቹ ነው?',
    options: [
      { id: 'yes', en: 'Yes, absolutely', am: 'አዎ፣ በእርግጠኝነት' },
      { id: 'maybe', en: 'Maybe, depends on the trust/seller', am: 'ምናልባት፣ በሻጩ ታማኝነት ይወሰናል' },
      { id: 'no', en: 'No, I prefer physical shops', am: 'አይ፣ በአካል ሱቅ መግዛት እመርጣለሁ' }
    ]
  },
  {
    id: 'single_dose_supplements',
    en: '15. Would you buy supplements in single-day dosages (e.g., buying one scoop of creatine for daily usage)?',
    am: '15. ማሟያዎችን ለዕለታዊ ፍጆታ (ለምሳሌ የአንድ ቀን ክሬቲን) በሚል ተከፋፍለው ቢሸጡ ይገዛሉ?',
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
    setAnswers(prev => ({
      ...prev,
      [questionId]: optionId
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return alert(t('Please enter your name', 'እባክዎ ስምዎን ያስገቡ'));
    if (Object.keys(answers).length < questions.length) {
      return alert(t('Please answer all questions before submitting.', 'እባክዎ ከመላክዎ በፊት ሁሉንም ጥያቄዎች ይመልሱ።'));
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('https://haiil-backend.onrender.com/survey/submit', {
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
          <p>{t('Help us build the ultimate fitness ecosystem.', 'የተሻለ የአካል ብቃት ስነ-ምህዳር እንድንገነባ ይርዱን።')}</p>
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
                    const isSelected = answers[q.id] === opt.id;
                    return (
                      <label key={opt.id} className={`option-label ${isSelected ? 'selected' : ''}`}>
                        <input 
                          type="radio" 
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
            disabled={isSubmitting || Object.keys(answers).length < questions.length || !name.trim()}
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
