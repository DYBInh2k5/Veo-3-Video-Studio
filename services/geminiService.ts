
import { GoogleGenAI } from "@google/genai";
import { VeoModel, GenerationSettings } from "../types";

export class GeminiService {
  private static getClient() {
    return new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  static async generateVideo(
    settings: GenerationSettings,
    onProgress: (msg: string) => void,
    refImages?: { data: string; mimeType: string }[]
  ): Promise<string> {
    const ai = this.getClient();
    
    onProgress("Bắt đầu khởi tạo yêu cầu...");

    const isHqWithRefs = settings.model === VeoModel.HQ && refImages && refImages.length > 0;
    
    let operation;

    try {
      if (isHqWithRefs) {
        // High Quality model supports up to 3 reference images
        const referenceImagesPayload = refImages!.map(img => ({
          image: {
            imageBytes: img.data,
            mimeType: img.mimeType,
          },
          referenceType: "ASSET" as any,
        }));

        operation = await ai.models.generateVideos({
          model: settings.model,
          prompt: settings.prompt,
          config: {
            numberOfVideos: 1,
            referenceImages: referenceImagesPayload,
            resolution: '720p', // Reference images only support 720p
            aspectRatio: '16:9'  // Reference images only support 16:9
          }
        });
      } else {
        // Standard Text-to-Video
        operation = await ai.models.generateVideos({
          model: settings.model,
          prompt: settings.prompt,
          config: {
            numberOfVideos: 1,
            resolution: settings.resolution,
            aspectRatio: settings.aspectRatio
          }
        });
      }

      onProgress("Đang xử lý video... Việc này có thể mất vài phút.");

      const messages = [
        "Đang phác thảo khung hình...",
        "Đang tô màu chuyển động...",
        "Đang tinh chỉnh ánh sáng...",
        "Đang kết xuất video cuối cùng...",
        "Gần xong rồi, kiên nhẫn một chút nhé..."
      ];
      let msgIndex = 0;

      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        
        // Cycle through friendly messages
        onProgress(messages[msgIndex % messages.length]);
        msgIndex++;

        operation = await ai.operations.getVideosOperation({ operation: operation });
      }

      if (operation.error) {
        throw new Error(operation.error.message || "Lỗi không xác định khi tạo video");
      }

      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
      if (!downloadLink) {
        throw new Error("Không tìm thấy đường dẫn tải video trong phản hồi.");
      }

      // Fetch the actual bytes to create a local blob URL for playback
      const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
      if (!response.ok) {
        throw new Error("Không thể tải video từ máy chủ.");
      }
      
      const blob = await response.blob();
      return URL.createObjectURL(blob);

    } catch (error: any) {
      console.error("Video Generation Error:", error);
      if (error.message?.includes("Requested entity was not found")) {
        throw new Error("AUTH_REQUIRED");
      }
      throw error;
    }
  }
}
