import React, { useState, useRef } from 'react';
import { Volume2, VolumeX, ArrowRight, Smartphone, CreditCard, ShoppingBag, ShieldCheck, Activity, Zap, Flame, BarChart3, Users, Globe } from 'lucide-react';
import './index.css';

const content = {
  en: {
    toggleLang: 'አማ',
    badge: 'The Future of Fitness Operations',
    heroTitle: 'Turn your gym into a',
    heroSpan: 'Smart Ecosystem.',
    heroDesc: 'Stop managing spreadsheets and start scaling your business. HAIIL automates your operations, secures your entry, and unlocks entirely new revenue streams through integrated commerce.',
    upgradeBtn: 'Upgrade Your Gym',
    sectionTitle: 'Everything you need. Nothing you don\'t.',
    commerceTitle: 'Integrated Commerce',
    commerceDesc: 'Your gym shouldn\'t just sell memberships; it should be a complete wellness hub. Through our app, members buy high-quality meals and supplements instantly. We handle the stock, the packaging, and the delivery. You simply collect a new, passive revenue stream without the inventory risk.',
    gymosTitle: 'Gym OS',
    gymosDesc: 'Total control from one stunning dashboard. Manage memberships, track powerful analytics, and oversee your entire facility from anywhere in the world.',
    paymentsTitle: 'Automated Payments',
    paymentsDesc: 'Never chase a member for cash again. Automated reminders and seamless digital payments ensure your revenue flows effortlessly, on time, every time.',
    entryTitle: 'Smart Entry & Security',
    entryDesc: 'Say goodbye to lost cards and unauthorized access. Our digital QR pass syncs directly with smart locks and turnstiles. Members walk in seamlessly, and you get real-time attendance analytics without lifting a finger.',
    appTitle: 'The Member App',
    appDesc: 'Give your clients the premium experience they deserve. A single app for digital entry, booking classes, tracking workouts, and ordering supplements.',
    nutritionTitle: 'AI-Driven Nutrition',
    nutritionDesc: 'Members receive personalized, AI-generated nutrition plans based on their exact fitness goals, seamlessly linked to the meals available in your gym\'s commerce store.',
    gamificationTitle: 'Member Gamification',
    gamificationDesc: 'Keep members addicted to their progress with automated workout streaks, habit tracking, and gym leaderboards.',
    analyticsTitle: 'Advanced Analytics',
    analyticsDesc: 'Deep insights into your peak hours, revenue growth, and retention rates so you can make data-driven decisions.',
    affiliateTitle: 'Affiliate Portal',
    affiliateDesc: 'Turn your best members into your marketing team with our built-in referral and affiliate tools.',
    ctaTitle: 'Ready to modernize?',
    ctaDesc: 'Join the growing network of smart fitness centers in Ethiopia today.',
    createAccBtn: 'Create Your Account Now'
  },
  am: {
    toggleLang: 'EN',
    badge: 'የወደፊቱ የጂም አሰራር',
    heroTitle: 'ጂምዎን ወደ',
    heroSpan: 'ዘመናዊ ስነ-ምህዳር ይቀይሩት።',
    heroDesc: 'በስፕሬድሺት መስራትን ትተው ጂምዎን ያሳድጉ። HAIIL አሰራርዎን ያዘምናል፣ መግቢያዎን በዘመናዊ ቴክኖሎጂ ያስተዳድራል፣ እንዲሁም በተቀናጀ የሽያጭ ስርዓት አዳዲስ የገቢ ምንጮችን ይከፍታል።',
    upgradeBtn: 'ጂምዎን ያዘምኑ',
    sectionTitle: 'የሚፈልጉት ሁሉም ነገር በአንድ ቦታ።',
    commerceTitle: 'የተቀናጀ የሽያጭ ስርዓት',
    commerceDesc: 'ጂምዎ አባልነትን ብቻ መሸጥ የለበትም። አባላት በመተግበሪያው ላይ ምግቦችን እና ማሟያዎችን (Supplements) መግዛት ይችላሉ። እኛ እናደርሳለን፣ እርስዎ ያለ ምንም ድካም እና ኢንቨስትመንት አዲስ ገቢ ያገኛሉ።',
    gymosTitle: 'Gym OS',
    gymosDesc: 'ሙሉ ጂምዎን በአንድ ዘመናዊ ዳሽቦርድ ይቆጣጠሩ። አባላትን ይመዝግቡ፣ ሪፖርቶችን ይከታተሉ፣ እና ሁሉንም ነገር ከየትኛውም ቦታ ሆነው ያስተዳድሩ።',
    paymentsTitle: 'አውቶማቲክ ክፍያዎች',
    paymentsDesc: 'አባላትን ለክፍያ መጨቅጨቅ ይቅር። አውቶማቲክ ማሳሰቢያዎች እና ዲጂታል ክፍያዎች ገቢዎ ያለችግር እና በሰዓቱ እንዲሰበሰብ ያደርጋሉ።',
    entryTitle: 'ዘመናዊ መግቢያ (Smart Entry)',
    entryDesc: 'የጠፉ መታወቂያ ካርዶች እና ያልተፈቀደ መግቢያን ያስቀሩ። አባላት በዲጂታል QR ኮድ ሲገቡ እርስዎ የገቡበትን ጊዜ በቀላሉ መከታተል ይችላሉ።',
    appTitle: 'የአባላት መተግበሪያ (Member App)',
    appDesc: 'ደንበኞችዎ የሚገባቸውን ፕሪሚየም አገልግሎት ይስጧቸው። ዲጂታል መግቢያ፣ ክላስ መመዝገቢያ እና ስልጠና መከታተያ በአንድ መተግበሪያ።',
    nutritionTitle: 'በ AI የተደገፈ አመጋገብ',
    nutritionDesc: 'አባላት ለግብዎ የተዘጋጀ እና በ AI የሚሰራ የአመጋገብ እቅድ ያገኛሉ። ይህ እቅድ ከጂምዎ የሽያጭ ስርዓት ጋር የተገናኘ ነው።',
    gamificationTitle: 'አባላትን ማነቃቂያ (Gamification)',
    gamificationDesc: 'አባላት እንዳይሰለቹ በስትሪክ (Streak) እና የደረጃ ሰንጠረዥ (Leaderboard) አማካኝነት ስፖርትን አዝናኝ እና ሱስ የሚያስይዝ ያድርጉት።',
    analyticsTitle: 'ጥልቅ ትንታኔ (Analytics)',
    analyticsDesc: 'ስለ ጂምዎ ከፍተኛ የሰው ብዛት፣ የገቢ እድገት እና የአባላት ቆይታ ጥልቅ መረጃ እና ትንታኔ ያግኙ።',
    affiliateTitle: 'የአፊሊየት ፖርታል',
    affiliateDesc: 'በተሰራው ሪፈራል ሲስተም ምርጥ አባላትዎን ወደ ማስታወቂያ ሰራተኛነት ይቀይሯቸው እና አዳዲስ ደንበኞችን ያግኙ።',
    ctaTitle: 'ጂምዎን ለማሳደግ ዝግጁ ነዎት?',
    ctaDesc: 'ዛሬውኑ የኢትዮጵያ ዘመናዊ የጂም ኔትወርክን ይቀላቀሉ።',
    createAccBtn: 'አካውንትዎን አሁን ይፍጠሩ'
  }
};

function App() {
  const [lang, setLang] = useState('en');
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef(null);

  const t = content[lang];

  const toggleMute = () => {
    setIsMuted(!isMuted);
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
    }
  };

  const toggleLanguage = () => {
    setLang(lang === 'en' ? 'am' : 'en');
  };

  return (
    <div>
      {/* Background Blobs */}
      <div className="bg-blob blob-1"></div>
      <div className="bg-blob blob-2"></div>
      <div className="bg-blob blob-3"></div>

      <div className="header-wrapper">
        <header className="header" style={{ maxWidth: '1440px', margin: '0 auto' }}>
          <div className="logo" style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
            <img src="logo.png" alt="HAIIL Logo" style={{ height: '36px', borderRadius: '8px' }} />
            <span style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.04em', color: '#1d1d1f' }}>HAIIL</span>
          </div>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          <button 
            onClick={toggleLanguage} 
            className="lang-toggle-btn" 
          >
            <Globe size={18} />
            {t.toggleLang}
          </button>
          <a href="https://haiil-frontend.onrender.com/signup" className="btn-primary">
            Join HAIIL
          </a>
        </div>
        </header>
      </div>

      {/* Hero Section */}
      <section className="hero">
        <video 
          ref={videoRef}
          className="hero-video-bg" 
          autoPlay 
          loop 
          muted={isMuted} 
          playsInline
        >
          <source src="hero-video.mp4" type="video/mp4" />
        </video>
        
        <div className="hero-content">
          <div className="badge">{t.badge}</div>
          <h1 style={{ wordBreak: 'keep-all' }}>{t.heroTitle} <span>{t.heroSpan}</span></h1>
          <p>
            {t.heroDesc}
          </p>
          <div className="hero-actions">
            <a href="https://haiil-frontend.onrender.com/signup" className="btn-primary" style={{ padding: '16px 36px', fontSize: '1.15rem' }}>
              {t.upgradeBtn} <ArrowRight size={20} />
            </a>
          </div>
        </div>
      </section>

      {/* Audio Control Floating Button */}
      <div className="audio-control" onClick={toggleMute} title={isMuted ? "Unmute Video" : "Mute Video"}>
        {isMuted ? <VolumeX size={24} /> : <Volume2 size={24} />}
      </div>

      {/* Bento Grid Section */}
      <section className="bento-section container">
        <h2 className="section-title">{t.sectionTitle}</h2>

        <div className="bento-grid">
          
          {/* Row 1 */}
          <div className="bento-card col-8">
            <div className="bento-icon">
              <ShoppingBag size={28} />
            </div>
            <h3>{t.commerceTitle}</h3>
            <p>{t.commerceDesc}</p>
            <div className="showcase-image-wrapper">
              <img src="delivery-package.jpg" alt="HAIIL Nutrition" className="showcase-image" />
            </div>
          </div>

          <div className="bento-card col-4">
            <div className="bento-icon">
              <ShieldCheck size={28} />
            </div>
            <h3>{t.gymosTitle}</h3>
            <p>{t.gymosDesc}</p>
          </div>

          {/* Row 2 */}
          <div className="bento-card col-4">
            <div className="bento-icon">
              <CreditCard size={28} />
            </div>
            <h3>{t.paymentsTitle}</h3>
            <p>{t.paymentsDesc}</p>
          </div>

          <div className="bento-card col-8">
            <div className="bento-icon">
              <Smartphone size={28} />
            </div>
            <h3>{t.entryTitle}</h3>
            <p>{t.entryDesc}</p>
            <div className="showcase-image-wrapper">
              <img src="door-lock.png" alt="Smart Door Access" className="showcase-image" style={{ objectFit: 'cover' }} />
            </div>
          </div>

          {/* Row 3 (New Features) */}
          <div className="bento-card col-4">
            <div className="bento-icon">
              <Flame size={28} />
            </div>
            <h3>{t.gamificationTitle}</h3>
            <p>{t.gamificationDesc}</p>
          </div>

          <div className="bento-card col-4">
            <div className="bento-icon">
              <Users size={28} />
            </div>
            <h3>{t.affiliateTitle}</h3>
            <p>{t.affiliateDesc}</p>
          </div>

          <div className="bento-card col-4">
            <div className="bento-icon">
              <BarChart3 size={28} />
            </div>
            <h3>{t.analyticsTitle}</h3>
            <p>{t.analyticsDesc}</p>
          </div>

          {/* Row 4 */}
          <div className="bento-card col-6">
            <div className="bento-icon">
              <Activity size={28} />
            </div>
            <h3>{t.appTitle}</h3>
            <p>{t.appDesc}</p>
          </div>

          <div className="bento-card col-6">
            <div className="bento-icon">
              <Zap size={28} />
            </div>
            <h3>{t.nutritionTitle}</h3>
            <p>{t.nutritionDesc}</p>
          </div>

        </div>
      </section>

      {/* CTA Section */}
      <div className="cta-wrapper container">
        <section className="cta-section">
          <h2>{t.ctaTitle}</h2>
          <p>{t.ctaDesc}</p>
          <a href="https://haiil-frontend.onrender.com/signup" className="btn-primary" style={{ padding: '18px 48px', fontSize: '1.25rem' }}>
            {t.createAccBtn}
          </a>
        </section>
      </div>
    </div>
  );
}

export default App;
