import { GoogleGenAI, Type } from "@google/genai";
import { toast } from "sonner";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface AIServiceRecommendation {
  category: string;
  urgency: 'low' | 'medium' | 'high';
  estimatedPrice: string;
  professionalType: string;
  explanation: string;
}

export async function analyzeProblem(description: string, imageBase64?: string): Promise<AIServiceRecommendation | null> {
  if (!description && !imageBase64) return null;

  try {
    const parts: any[] = [{ text: `Analise o seguinte problema postado por um cliente em um marketplace de serviços on-demand e retorne uma recomendação estruturada em JSON. Problema: "${description || 'Análise por imagem'}"` }];
    
    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType: "image/jpeg",
          data: imageBase64.split(',')[1] || imageBase64
        }
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: { parts },
      config: {
        systemInstruction: "Você é um especialista em logística de serviços. Identifique a categoria correta, determine a urgência, estime um valor médio de mercado em Reais (BRL) e sugira o tipo de profissional. Retorne APENAS JSON.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            category: { type: Type.STRING, description: "Categoria do serviço (ex: Encanamento, Elétrica, TI)" },
            urgency: { type: Type.STRING, enum: ["low", "medium", "high"], description: "Nível de urgência baseado no risco ou dano" },
            estimatedPrice: { type: Type.STRING, description: "Faixa de preço estimada (ex: R$ 80 - R$ 150)" },
            professionalType: { type: Type.STRING, description: "Tipo de profissional recomendado (ex: Encanador)" },
            explanation: { type: Type.STRING, description: "Uma breve explicação do porquê dessa recomendação" }
          },
          required: ["category", "urgency", "estimatedPrice", "professionalType", "explanation"]
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text.trim());
    }
    
    toast.error("Não foi possível analisar o problema. Tente novamente.");
    return null;
  } catch (error) {
    console.error("AI Analysis Error:", error);
    toast.error("Erro na análise de IA. Por favor, tente novamente mais tarde.");
    return null;
  }
}
