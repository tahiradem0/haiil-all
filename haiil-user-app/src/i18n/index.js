import { useGlobalContext } from '../context/GlobalContext';
import en from './en.json';
import am from './am.json';

export const useTranslation = () => {
  const { isAmharic } = useGlobalContext();
  const dict = isAmharic ? am : en;

  const t = (key) => {
    const keys = key.split('.');
    let val = dict;
    for (const k of keys) {
      if (val[k] === undefined) {
        // Fallback to English if missing in Amharic
        let fallbackVal = en;
        for (const fbK of keys) {
          if (fallbackVal[fbK] === undefined) return key;
          fallbackVal = fallbackVal[fbK];
        }
        return fallbackVal;
      }
      val = val[k];
    }
    return val;
  };

  return { t, isAmharic };
};
