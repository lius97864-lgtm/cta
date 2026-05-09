import { YouTubeMetadata, AnalysisResult } from '../types';
import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export async function fetchYouTubeMetadata(url: string): Promise<YouTubeMetadata> {
  const response = await fetch('/api/youtube-metadata', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to fetch metadata');
  }

  return response.json();
}

export async function fetchYouTubeTranscript(url: string): Promise<{ transcript: string }> {
  const response = await fetch('/api/youtube-transcript', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });

  if (!response.ok) {
    return { transcript: '' };
  }

  return response.json();
}

export async function analyzeContent(metadata: YouTubeMetadata, transcript: string): Promise<AnalysisResult> {
  const hasTranscript = !!transcript && transcript.length > 0;

  const prompt = `
你是一位专业的海外视频营销专家和 Wondershare 产品顾问。请根据以下视频信息进行深度分析并决定是否匹配产品。

视频标题: ${metadata.title}
视频简介/摘要: ${metadata.description}
关键词: ${metadata.keywords}
${hasTranscript ? `视频字幕摘录: ${transcript}` : ""}

---
### 严格匹配准则 (最高优先级):
1. **决策保守性**: 宁可不推荐，也不要推荐不相关的产品。如果视频与产品仅有弱相关、泛相关或间接联系，必须输出“无适配产品”。
2. **产品匹配底线**:
   - **Filmora**: 必须直接涉及“视频后期、剪辑教程、AI影片创作工具、剪切/拼接、转场特效”。禁止仅因“录制、拍摄、上传、分享、YouTube平台相关、普通Vlog”而推荐。
   - **Dr.Fone**: 必须直接涉及“手机锁屏解除、数据修复、系统故障诊断、忘记密码、手机管理”。
   - **PDFelement**: 必须直接涉及“PDF修改、转换、办公协同、学习资料处理”。
   - **Recoverit**: 涉及“数据丢失、硬盘损坏恢复、误删文件找回”。
3. **语言对齐**: 生成的 CTA 语言必须严格跟随视频标题的主要语言。严禁生成英文 CTA，除非视频标题是英文。

---
### 任务要求:
如果匹配度高或中，请生成 **3条不同风格** 的定制化 CTA:
1. **Natural (自然/软植入)**: 语气轻快自然，像口语推荐。
2. **Pain-point (痛点导向)**: 直接针对视频中提到的问题或普遍痛点。
3. **Professional (专业/功能导向)**: 强调产品的核心功能和 AI 卖点。

---
### 返回格式 (JSON):
{
  "title": "视频标题",
  "detectedLanguage": "语言名称",
  "themeSummary": "视频主题总结及核心痛点",
  "productAnalyses": [
    { "product": "Filmora", "matchLevel": "高/中/低/无", "reason": "不推荐的具体原因或匹配理由" },
    { "product": "Dr.Fone", "matchLevel": "高/中/低/无", "reason": "不推荐的具体原因或匹配理由" },
    { "product": "PDFelement", "matchLevel": "高/中/低/无", "reason": "不推荐的具体原因或匹配理由" },
    { "product": "Recoverit", "matchLevel": "高/中/低/无", "reason": "不推荐的具体原因或匹配理由" }
  ],
  "recommendedProduct": "最终推荐的一个产品名 或 无适配产品",
  "ctaLanguage": "CTA 使用的语言",
  "ctas": [
    { "style": "Natural", "content": "CTA内容", "translation": "中文翻译" },
    { "style": "Pain-point", "content": "CTA内容", "translation": "中文翻译" },
    { "style": "Professional", "content": "CTA内容", "translation": "中文翻译" }
  ],
  "recommendationReason": "推荐理由或判定不推荐的详细原因"
}
`;

  const response = await ai.models.generateContent({
    model: "gemini-2.0-flash",
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          detectedLanguage: { type: Type.STRING },
          themeSummary: { type: Type.STRING },
          productAnalyses: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                product: { type: Type.STRING },
                matchLevel: { type: Type.STRING },
                reason: { type: Type.STRING }
              },
              required: ["product", "matchLevel", "reason"]
            }
          },
          recommendedProduct: { type: Type.STRING },
          ctaLanguage: { type: Type.STRING },
          ctas: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                style: { type: Type.STRING },
                content: { type: Type.STRING },
                translation: { type: Type.STRING }
              },
              required: ["style", "content", "translation"]
            }
          },
          recommendationReason: { type: Type.STRING }
        },
        required: ["title", "productAnalyses", "recommendedProduct", "detectedLanguage", "themeSummary"]
      }
    }
  });

  if (!response.text) {
    throw new Error("Empty response from AI");
  }

  try {
    const parsed = JSON.parse(response.text);
    return {
      ...parsed,
      description: metadata.description,
      keywords: metadata.keywords,
      transcript: transcript,
      hasTranscript: hasTranscript
    };
  } catch (e) {
    console.error("Failed to parse AI response:", response.text);
    throw new Error("Failed to parse analysis results. Please try again.");
  }
}
