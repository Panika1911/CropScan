import { createContext, useContext } from 'react'
import type { Lang } from './types'

const T = {
  scan: ['Scan', 'स्कैन', 'ಸ್ಕ್ಯಾನ್'], history: ['History', 'इतिहास', 'ಇತಿಹಾಸ'], dashboard: ['Dashboard', 'डैशबोर्ड', 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್'],
  library: ['Diseases', 'रोग', 'ರೋಗಗಳು'], field: ['Field check', 'खेत जांच', 'ಹೊಲ ಪರೀಕ್ಷೆ'], weather: ['Alerts', 'चेतावनी', 'ಎಚ್ಚರಿಕೆಗಳು'], about: ['The model', 'मॉडल', 'ಮಾದರಿ'],
  settings: ['Settings', 'सेटिंग्स', 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು'], admin: ['Admin', 'एडमिन', 'ಅಡ್ಮಿನ್'], login: ['Log in', 'लॉग इन', 'ಲಾಗಿನ್'], logout: ['Log out', 'लॉग आउट', 'ಲಾಗ್ ಔಟ್'],
  menu: ['Menu', 'मेनू', 'ಮೆನು'],
  heroTitle: ['Point your phone at a leaf. See what is wrong with it.', 'फ़ोन को पत्ती की ओर करें। जानें उसमें क्या समस्या है।', 'ಫೋನನ್ನು ಎಲೆಯತ್ತ ಹಿಡಿಯಿರಿ. ಸಮಸ್ಯೆ ಏನೆಂದು ತಿಳಿಯಿರಿ.'],
  heroText: ['CropScan names the likely disease, shows where it looked, and tells you how to treat and prevent it.', 'CropScan संभावित रोग बताता है, पत्ती का प्रभावित भाग दिखाता है, और उपचार व बचाव समझाता है।', 'CropScan ಸಂಭವನೀಯ ರೋಗವನ್ನು ಹೇಳುತ್ತದೆ, ಎಲೆಯ ಭಾಗವನ್ನು ತೋರಿಸುತ್ತದೆ, ಚಿಕಿತ್ಸೆ ಮತ್ತು ತಡೆಗಟ್ಟುವಿಕೆ ತಿಳಿಸುತ್ತದೆ.'],
  start: ['Scan a leaf', 'पत्ती स्कैन करें', 'ಎಲೆ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ'],
  scanTitle: ['Scan a leaf', 'पत्ती स्कैन करें', 'ಎಲೆ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ'], scanHint: ['One leaf, close up, in daylight.', 'एक पत्ती, पास से, दिन की रोशनी में।', 'ಒಂದು ಎಲೆ, ಹತ್ತಿರದಿಂದ, ಹಗಲಿನ ಬೆಳಕಿನಲ್ಲಿ.'],
  take: ['Take photo', 'फोटो लें', 'ಫೋಟೋ ತೆಗೆಯಿರಿ'], choose: ['Choose photo', 'फोटो चुनें', 'ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ'], live: ['Live scan', 'लाइव स्कैन', 'ಲೈವ್ ಸ್ಕ್ಯಾನ್'],
  crop: ['Crop', 'फसल', 'ಬೆಳೆ'], anyCrop: ['Not sure, detect it', 'पता नहीं, पहचानें', 'ಗೊತ್ತಿಲ್ಲ, ಗುರುತಿಸಿ'], region: ['Region', 'क्षेत्र', 'ಪ್ರದೇಶ'],
  analyze: ['Analyze leaf', 'पत्ती की जांच करें', 'ಎಲೆ ಪರೀಕ್ಷಿಸಿ'], analyzing: ['Analyzing…', 'जांच हो रही है…', 'ಪರೀಕ್ಷಿಸಲಾಗುತ್ತಿದೆ…'], retake: ['Use another photo', 'दूसरी फोटो लें', 'ಬೇರೆ ಫೋಟೋ ಬಳಸಿ'],
  confidence: ['Confidence', 'विश्वास स्तर', 'ವಿಶ್ವಾಸಾರ್ಹತೆ'], severity: ['Severity', 'गंभीरता', 'ತೀವ್ರತೆ'], None: ['None', 'नहीं', 'ಇಲ್ಲ'], Mild: ['Mild', 'हल्का', 'ಸೌಮ್ಯ'], Moderate: ['Moderate', 'मध्यम', 'ಮಧ್ಯಮ'], Severe: ['Severe', 'गंभीर', 'ತೀವ್ರ'],
  todo: ['What to do', 'क्या करें', 'ಏನು ಮಾಡಬೇಕು'], symptoms: ['Symptoms', 'लक्षण', 'ಲಕ್ಷಣಗಳು'], cause: ['Cause', 'कारण', 'ಕಾರಣ'],
  chemical: ['Chemical options', 'रासायनिक उपचार', 'ರಾಸಾಯನಿಕ ಚಿಕಿತ್ಸೆ'], organic: ['Organic options', 'जैविक उपचार', 'ಸಾವಯವ ಚಿಕಿತ್ಸೆ'], prevention: ['Prevention', 'बचाव', 'ತಡೆಗಟ್ಟುವಿಕೆ'], soil: ['Soil advice', 'मिट्टी की सलाह', 'ಮಣ್ಣಿನ ಸಲಹೆ'],
  matches: ['Closest matches', 'निकटतम मिलान', 'ಹತ್ತಿರದ ಹೊಂದಾಣಿಕೆಗಳು'], pdf: ['Download PDF', 'PDF डाउनलोड करें', 'PDF ಡೌನ್‌ಲೋಡ್'], listen: ['Read aloud', 'सुनें', 'ಕೇಳಿ'], photo: ['Photo', 'फोटो', 'ಫೋಟೋ'], heat: ['Heat map', 'हीट मैप', 'ಹೀಟ್ ಮ್ಯಾಪ್'],
} as const
export type Key = keyof typeof T
export const translate = (l: Lang, k: Key) => T[k][l === 'hi' ? 1 : l === 'kn' ? 2 : 0]
export const LANGS: [Lang, string][] = [['en', 'English'], ['hi', 'हिन्दी'], ['kn', 'ಕನ್ನಡ']]
export const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: 'en', setLang: () => {} })
export function useT() { const { lang } = useContext(LangContext); return (k: Key) => translate(lang, k) }
