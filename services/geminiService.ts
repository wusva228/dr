import { GoogleGenAI } from "@google/genai";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  console.warn("API_KEY environment variable not set. Gemini features will not work.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY! });

export const generateTShirtStory = async (tshirtName: string): Promise<string> => {
  if (!API_KEY) {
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