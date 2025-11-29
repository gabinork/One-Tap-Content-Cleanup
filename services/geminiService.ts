import { GoogleGenAI, Type } from "@google/genai";
import { EnhancementPreset, AspectRatio, GeneratedCaption, PRESET_DESCRIPTIONS } from "../types";

// Helper to convert Blob/File to Base64
const fileToGenericBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      // Remove data url prefix (e.g. "data:image/jpeg;base64,")
      const base64Data = base64String.split(',')[1];
      resolve(base64Data);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

export const cleanupImage = async (
  file: File,
  preset: EnhancementPreset,
  ratio: AspectRatio
): Promise<string> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const base64Data = await fileToGenericBase64(file);

  // Construct a prompt that guides the model to "edit" the image
  const ratioInstruction = ratio !== AspectRatio.ORIGINAL ? `Crop and resize to ${ratio} aspect ratio.` : "Maintain original aspect ratio.";
  const presetInstruction = PRESET_DESCRIPTIONS[preset];
  
  const prompt = `
    Act as a professional photo editor. 
    Task: Retouch and enhance this image. 
    Specific Instructions: ${presetInstruction}
    Clean up: Remove visual noise, compression artifacts, and distracting small objects in the background if any.
    Formatting: ${ratioInstruction}
    Ensure the output is photorealistic and high quality.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image', // Good balance of speed and editing capability
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Data,
              mimeType: file.type,
            },
          },
          {
            text: prompt,
          },
        ],
      },
      config: {
        // We do not set responseMimeType for image output as per guidelines for this model class mostly
        // However, we need to parse the parts to find the image
      }
    });

    // Iterate through parts to find the image
    const parts = response.candidates?.[0]?.content?.parts;
    if (!parts) throw new Error("No content generated");

    for (const part of parts) {
      if (part.inlineData && part.inlineData.data) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    
    throw new Error("Model did not return an image.");
  } catch (error) {
    console.error("Gemini Cleanup Error:", error);
    throw error;
  }
};

export const generateSmartCaptions = async (
  file: File
): Promise<GeneratedCaption> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const base64Data = await fileToGenericBase64(file);

  const prompt = "Analyze this image and generate a social media kit. Return JSON with: 'title' (a catchy short caption), 'hashtags' (array of 5 trending tags), and 'keywords' (array of 5 SEO keywords).";

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Data,
              mimeType: file.type,
            },
          },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
            keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    });

    const text = response.text;
    if (!text) throw new Error("No caption generated");
    
    return JSON.parse(text) as GeneratedCaption;

  } catch (error) {
    console.error("Gemini Caption Error:", error);
    // Fallback if AI fails
    return {
      title: "Just cleaned this up! ✨",
      hashtags: ["#onetap", "#cleanup", "#photoenhancement"],
      keywords: ["photo", "edit", "clean"],
    };
  }
};
