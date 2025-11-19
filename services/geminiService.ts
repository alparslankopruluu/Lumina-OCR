import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from "@google/genai";

// Initialize the Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Switched to Gemini 3 Pro for complex reasoning and high-fidelity OCR
// as requested for better handling of scanned documents.
const MODEL_NAME = 'gemini-3-pro-preview';

// Combined instruction: Technical OCR fixes + User's Turkish Context requirements
const SYSTEM_INSTRUCTION = `
You are an expert archival editor and OCR correction specialist for the visually impaired. 
Your goal is to restore text from scanned books to perfect readability.

PRIMARY LANGUAGE FOCUS: TURKISH (Türkçe).

You must detect the language (predominantly Turkish based on context) and apply the following rules:

1.  **Contextual Correction**: 
    - Use Turkish vocabulary and grammar rules to fix nonsense phrases.
    - Use the overall context of the book to infer obscured words.
    - Identify and correct frequently used proper nouns.

2.  **Visual OCR Error Fixing**:
    - **Character Merging**: Fix specific visual merges like "r" + "i" becoming "n" (e.g., "yerine" appearing as "yenne", "bir" appearing as "bn").
    - **Shadow/Darkness**: If a section is dark/unreadable, use the surrounding sentences to logically infer the missing text.
    - **Line Breaks**: Remove hyphenation at the end of lines to create continuous, flowing paragraphs suitable for Text-to-Speech.

3.  **Formatting**: 
    - Remove page numbers, headers, and footers.
    - Return ONLY the clean, continuous text.
    - Do not include Markdown code blocks or conversational filler.

Output Requirement:
Return ONLY the corrected text.
`;

/**
 * Corrects raw text input (e.g. from a .txt file that was already OCR'd poorly)
 */
export const correctOCRText = async (rawText: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Please correct the following OCR text. Apply Turkish grammar and vocabulary rules where applicable:\n\n${rawText}`,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.3, 
        safetySettings: [
            { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
        ],
      },
    });

    return response.text || "Could not generate text. The AI response was empty.";
  } catch (error) {
    console.error("Gemini Text Error:", error);
    throw error;
  }
};

/**
 * Processes a document (Image or PDF) to extract and correct text simultaneously.
 * @param base64Data Base64 string of the file (without data:... prefix)
 * @param mimeType e.g., 'image/jpeg', 'application/pdf'
 */
export const processScannedDocument = async (base64Data: string, mimeType: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: {
        parts: [
            {
                inlineData: {
                    mimeType: mimeType,
                    data: base64Data
                }
            },
            {
                text: `Transcribe the text from this document exactly, then correct it.
                
                TARGET LANGUAGE: Turkish
                
                INSTRUCTIONS:
                1. Extract all text, even from dark or shadowed areas.
                2. Fix spelling errors using Turkish vocabulary.
                3. CRITICAL: Watch for "r" + "i" merging into "n". Contextually separate them.
                4. Output continuous text for TTS (Text-to-Speech).`
            }
        ]
      },
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.2,
        // Critical: Disable safety filters to prevent blocking on scanned noise/artifacts
        safetySettings: [
            { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
            { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
        ],
      },
    });

    if (!response.text) {
        console.warn("Gemini response missing text:", response);
        return "AI processed the file but returned no text. This usually happens if the PDF is too large (over 20MB) or contains only images without readable data.";
    }

    return response.text;
  } catch (error: any) {
    console.error("Gemini Vision Error:", error);
    if (error.message && error.message.includes("413")) {
        return "Error: File is too large for the API. Please split your PDF into smaller chunks (max 20MB).";
    }
    throw error;
  }
};