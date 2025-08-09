import { GoogleGenAI } from "@google/genai";

// Безопасно получаем API ключ, чтобы избежать ошибки "process is not defined" в браузере.
const API_KEY = (typeof process !== 'undefined' && process.env) ? process.env.API_KEY : undefined;

let ai: GoogleGenAI | null = null;

// Инициализируем AI клиент только если ключ существует.
if (API_KEY) {
  ai = new GoogleGenAI({ apiKey: API_KEY });
} else {
  console.warn("API_KEY environment variable not set. Gemini features will not work.");
}

export const generateTShirtStory = async (tshirtName: string): Promise<string> => {
  // Проверяем наличие инстанса `ai`, а не только ключа.
  if (!ai) {
    return "Ключ API не настроен. Функция недоступна.";
  }

  try {
    const prompt = `Создай короткую, мифическую историю или легенду на 3-4 предложения, вдохновленную названием футболки: "${tshirtName}". История должна отражать славянский фольклор и дух. Будь креативным и поэтичным. Напиши на русском языке.`;
    
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
    });

    return response.text;
  } catch (error) {
    console.error("Error generating story with Gemini:", error);
    return "Не удалось сотворить легенду для этой рубахи. Древние духи сегодня не в настроении.";
  }
};