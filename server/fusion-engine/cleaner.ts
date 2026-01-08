/**
 * Comprehensive text cleaning utility
 * Removes filler words, emojis, and AI-like patterns
 */
export function cleanText(text: string): string {
  if (!text) return "";
  
  let cleaned = String(text).trim();
  
  // Remove all non-ASCII characters (emojis)
  cleaned = cleaned.replace(/[^\x00-\x7F]/g, "");
  
  // Remove "Zenny" prefix in any form
  cleaned = cleaned.replace(/^Zenny\s*[🧠💬:]*\s*/gi, "");
  cleaned = cleaned.replace(/\bZenny\s*[🧠💬:]*\s*/gi, "");
  
  // Remove filler words - comprehensive list
  const fillerWords = [
    // Yeah variations
    /\b(yeah,\s*that's|yeah,\s*that|yeah,\s*it|yeah,\s*right)\b/gi,
    /\b(yeah\s+that's|yeah\s+that|yeah\s+it|yeah\s+right)\b/gi,
    /\b(yeah|woah|yeh|yep|yup)\b/gi,
    /\b(yeah,|woah,|yeh,|yep,|yup,)\b/gi,
    /\b(yeah\.|woah\.|yeh\.|yep\.|yup\.)\b/gi,
    
    // Other filler words
    /\b(wow[,!]?|wow\s+that|wow\s+that's)\b/gi,
    /\b(awesome[,!]?|awesome\s+that|awesome\s+that's)\b/gi,
    /\b(great[,!]?|great\s+to\s+hear|great\s+that|great\s+that's)\b/gi,
    /\b(congrats[,!]?|congratulations[,!]?)\b/gi,
    /\b(well[,!]?|well\s+that|well\s+that's)\b/gi,
    /\b(sounds\s+like|sounds\s+good|sounds\s+great)\b/gi,
    /\b(that's\s+awesome|that's\s+great|that's\s+good)\b/gi,
    /\b(that\s+is\s+awesome|that\s+is\s+great|that\s+is\s+good)\b/gi,
  ];
  
  // Apply all filler word patterns
  for (const pattern of fillerWords) {
    cleaned = cleaned.replace(pattern, "");
  }
  
  // Remove common filler phrases
  cleaned = cleaned
    .replace(/^(?:so[, ]+|well[, ]+|and[, ]+|oh[, ]+|um[, ]+|uh[, ]+)+/i, "")
    .replace(/\b(you know|I mean|like|you see)\b/gi, "")
    .replace(/\b(that's\s+really|that's\s+so|that's\s+very)\b/gi, "that's")
    .replace(/\b(I'm\s+glad|I'm\s+happy|I'm\s+pleased)\s+that\b/gi, "")
    .replace(/\b(thanks?\s+for\s+sharing|thanks?\s+for\s+telling)\b/gi, "");
  
  // Remove AI-like patterns
  cleaned = cleaned
    .replace(/\b(as an AI|as a language model|I'm an AI|I'm a chatbot)\b/gi, "")
    .replace(/\b(I understand that|I can see that|I notice that|I see that)\b/gi, "")
    .replace(/\b(how\s+can\s+I\s+help|what\s+can\s+I\s+do|is\s+there\s+anything)\b/gi, "");
  
  // Clean up punctuation and spacing
  cleaned = cleaned
    .replace(/^[,\s.]+/g, "")           // Remove leading commas/spaces/periods
    .replace(/[,\s.]+$/g, "")           // Remove trailing commas/spaces/periods
    .replace(/,\s*,/g, ",")             // Remove duplicate commas
    .replace(/\.\s*\./g, ".")           // Remove duplicate periods
    .replace(/\s+/g, " ")                // Normalize whitespace
    .replace(/\s+([.,!?;:])/g, "$1")    // Remove space before punctuation
    .replace(/([.,!?;:])\s*([.,!?;:])/g, "$1") // Remove duplicate punctuation
    .trim();
  
  // Final pass: remove any remaining "yeah" by direct string replacement
  const yeahVariations = ['yeah', 'Yeah', 'YEAH', 'yeah,', 'Yeah,', 'yeah.', 'Yeah.', 'yeah!', 'Yeah!'];
  for (const variation of yeahVariations) {
    cleaned = cleaned.split(variation).join('');
  }
  
  // Final cleanup
  cleaned = cleaned
    .replace(/^[,\s.]+/g, "")
    .replace(/[,\s.]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  
  return cleaned;
}

