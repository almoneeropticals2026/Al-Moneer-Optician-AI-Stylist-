import { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Upload, Image as ImageIcon, Loader2, Sparkles, X, Globe, Video, Camera, StopCircle, FileText, LogOut, Download } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { supabase } from './supabaseClient';
import Auth from './components/Auth';

const apiKey = import.meta.env.VITE_GEMINI_API_KEY || (typeof process !== 'undefined' ? process.env.GEMINI_API_KEY : '');
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

const resizeImage = async (base64: string, maxWidth: number = 1024): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;
      if (width > maxWidth || height > maxWidth) {
        if (width > height) {
          height = (height / width) * maxWidth;
          width = maxWidth;
        } else {
          width = (width / height) * maxWidth;
          height = maxWidth;
        }
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.8).split(',')[1]);
    };
    img.src = `data:image/jpeg;base64,${base64}`;
  });
};

const formatError = (err: any): string => {
  let msg = err.message || "";
  
  try {
    if (msg.includes('{')) {
      const start = msg.indexOf('{');
      const end = msg.lastIndexOf('}') + 1;
      const jsonStr = msg.substring(start, end);
      const parsed = JSON.parse(jsonStr);
      if (parsed.error && parsed.error.message) {
        msg = parsed.error.message;
      }
    }
  } catch (e) {
    // Ignore parse error
  }

  if (msg.includes("limit: 0")) {
    return "This AI feature is currently restricted by Google in your region (Jordan) for the free tier. To enable this, you may need to use a VPN or upgrade to a paid Gemini API key.";
  }

  return msg || "An unexpected error occurred.";
};

const DualText = ({ ar, en, className = "", arClass = "text-[1.5em] leading-relaxed", enClass = "text-[0.85em] opacity-80 mt-1 font-sans block", direction = "col" }: { ar: string, en: string, className?: string, arClass?: string, enClass?: string, direction?: "col" | "row" | "row-between" }) => (
  <span className={`flex ${direction === 'col' ? 'flex-col' : direction === 'row-between' ? 'flex-row items-center justify-between w-full flex-wrap gap-4' : 'flex-row items-baseline gap-x-3 flex-wrap'} ${className}`}>
    <span className={arClass} dir="rtl">{ar}</span>
    <span className={`${enClass} ${direction !== 'col' ? '!mt-0' : ''}`} dir="ltr">{en}</span>
  </span>
);

const t = {
  title: { ar: "المنير للبصريات", en: "Al Moneer Opticals" },
  subtitle: { ar: "مستشار أزياء الذكاء الاصطناعي", en: "AI Fashion Consultant" },
  heading: { ar: "اكتشف إطارك المثالي", en: "Discover Your Perfect Frame" },
  description: {
    ar: "سجل مقطع فيديو تنظر فيه إلى الكاميرا ثم تدير رأسك إلى اليمين وتعود ثم إلى اليسار للحصول على قياسات دقيقة للوجه. لن تتمكن من رؤية ما تقوم بتسجيله حتى تنتهي، ثم يمكنك رؤية الفيديو بأكمله.",
    en: "Record a video looking at the camera then turning your head to the right and back then to the left for precise facial measurements (IPD & Face Width). You will not be able to see what you are recording till you finish, then you can see the whole video."
  },
  privacyNotice: {
    ar: "تنبيه الخصوصية: نحن لا نحفظ مقطع الفيديو الخاص بوجهك. يبقى الفيديو على جهازك فقط ولن يتم حفظه في أي مكان آخر لأسباب تتعلق بالخصوصية. يمكنك اختيار حفظ التوصيات الناتجة فقط إذا رغبت في ذلك.",
    en: "Privacy Notice: We do not save the video of your face. It remains on your device only and will not be saved anywhere for privacy reasons. You can choose to save the resulting recommendations only if you wish."
  },
  dragDrop: { ar: "اسحب وأفلت مقطع الفيديو", en: "Drag and drop your video" },
  browse: { ar: "أو انقر للتصفح من جهازك", en: "or click to browse from your device" },
  selectVideo: { ar: "اختر فيديو", en: "Select Video" },
  captureVideo: { ar: "تسجيل فيديو", en: "Record Video" },
  stopRecording: { ar: "إيقاف التسجيل", en: "Stop Recording" },
  consulting: { ar: "جاري تحليل الفيديو...", en: "Analyzing Video..." },
  analyze: { ar: "تحليل وتنظيم", en: "Analyze & Curate" },
  analyzing: { ar: "جاري تحليل بنية الوجه...", en: "Analyzing facial architecture..." },
  waiting: {
    ar: "ستظهر استشارتك المخصصة أو قياساتك هنا بمجرد تحليل الفيديو.",
    en: "Your bespoke consultation or measurements will appear here once your video is analyzed."
  },
  errorVideo: { ar: "فشلت معالجة الفيديو. يرجى محاولة تسجيل فيديو أقصر (أقل من 50 ميغابايت).", en: "Failed to process video. Please try a shorter video (under 50MB)." },
  errorAnalysis: { ar: "حدث خطأ أثناء التحليل.", en: "An error occurred during analysis." },
  noAnalysis: { ar: "لم يتم تقديم تحليل.", en: "No analysis provided." },
  cameraError: { ar: "تعذر الوصول إلى الكاميرا. يرجى التحقق من الأذونات.", en: "Could not access camera. Please check permissions." },
  measurements: { ar: "قياسات الوجه", en: "Facial Measurements" },
  ipd: { ar: "المسافة بين الحدقتين", en: "Pupillary Distance (IPD)" },
  faceWidth: { ar: "عرض الوجه", en: "Face Width" },
  keyframes: { ar: "الإطارات الرئيسية", en: "Key Frames" },
  frontView: { ar: "العرض الأمامي", en: "Front View" },
  leftProfile: { ar: "الجانب الأيسر", en: "Left Profile" },
  rightProfile: { ar: "الجانب الأيمن", en: "Right Profile" },
  optionalInfo: { ar: "معلومات إضافية (اختياري)", en: "Optional Information" },
  ipdLabel: { ar: "المسافة بين الحدقتين (IPD)", en: "Known IPD (mm)" },
  prescriptionLabel: { ar: "الوصفة الطبية", en: "Prescription" },
  analysisSummary: { ar: "تحليل الوجه التفصيلي", en: "Detailed Facial Architecture Analysis" },
  recommendedFrames: { ar: "مجموعة النظارات المختارة لك بعناية", en: "Your Curated Eyewear Collection" },
  shopVisitRemark: { 
    ar: "تفضل بزيارة فرعنا لتجربة هذه النظارات الرائعة على أرض الواقع! ما عليك سوى تزويد موظفينا ببريدك الإلكتروني المستخدم لتسجيل الدخول، وسيقوم فريقنا بمساعدتك في تجربة جميع الموديلات الموصى بها.",
    en: "Visit our shop to experience these stunning frames in person! Simply provide our staff with your login email address, and our team will assist you in trying on all your recommended models."
  },
  discountBonus: {
    ar: "تهانينا! لقد حصلت على خصم 5% لاستخدامك مستشار الذكاء الاصطناعي الخاص بنا. أظهر هذه الصفحة في المحل للمطالبة بخصمك.",
    en: "Congratulations! You've earned a 5% discount for using our AI Stylist. Show this page at the shop to claim your bonus."
  },
  logout: { ar: "تسجيل الخروج", en: "Log Out" }
};

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isVideo, setIsVideo] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const [videoResult, setVideoResult] = useState<any>(null);
  const [error, setError] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  
  // Optional info state
  const [manualIpd, setManualIpd] = useState<string>('');
  const [prescriptionFile, setPrescriptionFile] = useState<File | null>(null);
  
  // Camera state
  const [isCapturing, setIsCapturing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Cleanup stream on unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  useEffect(() => {
    if (!supabase) {
      setIsAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setIsAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-stone-400" />
      </div>
    );
  }

  if (!session) {
    return <Auth />;
  }

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 15 }
        }, 
        audio: false 
      });
      setStream(mediaStream);
      setIsCapturing(true);
      setError(null);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      setError(t.cameraError);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsCapturing(false);
    setIsRecording(false);
  };

  const startRecording = () => {
    if (!stream) return;
    
    chunksRef.current = [];
    const mediaRecorder = new MediaRecorder(stream, { 
      mimeType: 'video/webm',
      videoBitsPerSecond: 250000 // 250 kbps to keep file size small and processing fast
    });
    
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunksRef.current.push(e.data);
      }
    };

    mediaRecorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      const recordedFile = new File([blob], 'recorded-video.webm', { type: 'video/webm' });
      setFile(recordedFile);
      setPreviewUrl(URL.createObjectURL(recordedFile));
      setIsVideo(true);
      setResult(null);
      setVideoResult(null);
      stopCamera();
    };

    mediaRecorderRef.current = mediaRecorder;
    mediaRecorder.start();
    setIsRecording(true);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setPreviewUrl(URL.createObjectURL(selectedFile));
      setIsVideo(selectedFile.type.startsWith('video/'));
      setResult(null);
      setVideoResult(null);
      setError(null);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const selectedFile = e.dataTransfer.files?.[0];
    if (selectedFile && (selectedFile.type.startsWith('image/') || selectedFile.type.startsWith('video/'))) {
      setFile(selectedFile);
      setPreviewUrl(URL.createObjectURL(selectedFile));
      setIsVideo(selectedFile.type.startsWith('video/'));
      setResult(null);
      setVideoResult(null);
      setError(null);
    }
  };

  const clearVideo = () => {
    setFile(null);
    setPreviewUrl(null);
    setIsVideo(false);
    setResult(null);
    setVideoResult(null);
    setError(null);
    setSaveSuccess(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const saveFaceAnalysis = async () => {
    if (!session?.user?.id || !videoResult) return;
    
    const ipd = videoResult.measurements?.estimated_mm?.ipd || null;
    
    const { error } = await supabase
      .from('profiles')
      .upsert({ 
        id: session.user.id,
        face_analysis_raw: videoResult,
        ipd_measurement: ipd ? parseFloat(ipd) : null
      });
      
    if (error) throw error;
  };

  const saveRecommendations = async () => {
    if (!session?.user?.id || !videoResult?.recommendations) return;
    
    const recommendations = videoResult.recommendations.map((rec: any) => ({
      user_id: session.user.id,
      frame_name: rec.model_name || 'Unknown Frame',
      reasoning: `English:\n${rec.pitch_en}\n\nArabic:\n${rec.pitch_ar}`,
      image_url: rec.image_url || null
    }));
    
    const { error } = await supabase
      .from('recommendations')
      .insert(recommendations);
      
    if (error) throw error;
  };

  const handleSaveResults = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await saveFaceAnalysis();
      await saveRecommendations();
      setSaveSuccess(true);
    } catch (err: any) {
      console.error('Failed to save results:', err);
      setError(err.message || 'Failed to save results.');
    } finally {
      setIsSaving(false);
    }
  };

  const extractFramesFromVideo = async (videoFile: File, frameCount: number = 8): Promise<any[]> => {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      const url = URL.createObjectURL(videoFile);
      video.src = url;
      video.muted = true;
      video.playsInline = true;
      
      video.onloadedmetadata = async () => {
        try {
          const duration = video.duration;
          if (!duration || isNaN(duration) || duration === Infinity) {
            URL.revokeObjectURL(url);
            reject(new Error("Invalid video duration"));
            return;
          }

          const frames: any[] = [];
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          
          const targetWidth = 640;
          const targetHeight = (video.videoHeight / video.videoWidth) * targetWidth;
          canvas.width = targetWidth;
          canvas.height = targetHeight;

          const safeFrameCount = Math.max(2, frameCount);

          for (let i = 0; i < safeFrameCount; i++) {
            const time = (duration / (safeFrameCount - 1)) * i;
            video.currentTime = Math.min(time, duration - 0.1);
            
            await new Promise((r, rej) => {
              const timeout = setTimeout(() => {
                video.removeEventListener('seeked', onSeeked);
                rej(new Error(`Frame extraction timed out at ${time}s`));
              }, 5000); // 5 second timeout per frame

              const onSeeked = () => {
                clearTimeout(timeout);
                video.removeEventListener('seeked', onSeeked);
                ctx?.drawImage(video, 0, 0, targetWidth, targetHeight);
                frames.push({
                  inlineData: {
                    data: canvas.toDataURL('image/jpeg', 0.7).split(',')[1],
                    mimeType: 'image/jpeg'
                  }
                });
                r(null);
              };
              video.addEventListener('seeked', onSeeked);
            });
          }
          URL.revokeObjectURL(url);
          resolve(frames);
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      video.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Failed to load video for frame extraction"));
      };
    });
  };

  const analyzeVideo = async () => {
    if (!file) return;
    
    // Check file size (limit to 50MB)
    if (file.size > 50 * 1024 * 1024) {
      setError(t.errorVideo);
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    try {
      if (!ai) {
        setError("AI configuration is missing. Please check your API key.");
        return;
      }
      // Fetch inventory data directly before analysis
      let inventoryCsv = '';
      const { data: inventoryData, error: inventoryError } = await supabase.from('inventory').select('*');
      
      if (inventoryError) {
        console.error("Failed to fetch inventory:", inventoryError);
        throw new Error("Failed to load inventory data.");
      } else if (inventoryData && inventoryData.length > 0) {
        const headers = Object.keys(inventoryData[0]).join(',');
        const rows = inventoryData.map((row: any) => Object.values(row).map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        inventoryCsv = `${headers}\n${rows}`;
      } else {
        throw new Error("Inventory is empty.");
      }

      let videoParts: any[] = [];
      
      // If video is large, extract frames instead of sending the whole video
      if (isVideo && file.size > 15 * 1024 * 1024) {
        setProcessingStatus("Extracting frames for analysis...");
        videoParts = await extractFramesFromVideo(file);
      } else {
        setProcessingStatus("Reading file data...");
        const base64String = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = reader.result as string;
            if (result) resolve(result.split(',')[1]);
            else reject(new Error("Failed to read file"));
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        videoParts = [{
          inlineData: {
            data: base64String,
            mimeType: file.type,
          },
        }];
      }

      let prescriptionPart = null;
      if (prescriptionFile) {
        try {
          const rxBase64 = await new Promise<string>((resolve, reject) => {
            const rxReader = new FileReader();
            rxReader.onloadend = () => resolve((rxReader.result as string).split(',')[1]);
            rxReader.onerror = reject;
            rxReader.readAsDataURL(prescriptionFile);
          });
          prescriptionPart = {
            inlineData: {
              data: rxBase64,
              mimeType: prescriptionFile.type,
            }
          };
        } catch (e) {
          console.warn("Failed to read prescription file", e);
        }
      }

      let prompt = '';
      let config: any = {};

      const inventorySource = `Inventory Source\n- Live Inventory Data:\n\`\`\`csv\n${inventoryCsv}\n\`\`\``;

      const extraInfo = [];
      if (manualIpd) {
        extraInfo.push(`User's Known IPD: ${manualIpd}mm. IMPORTANT: You MUST use this exact value for the IPD measurement instead of estimating it from the face scan.`);
      }
      if (prescriptionFile) {
        extraInfo.push(`User's Prescription is attached. 
        - Analyze the prescription for IPD (Pupillary Distance). If found, use it as the primary measurement.
        - Analyze the lens strength (Sphere/SPH and Cylinder/CYL). 
        - If the prescription is high (e.g., SPH > +/- 4.00 or CYL > +/- 2.00), you MUST prioritize thicker frames (like acetate) and avoid thin metal frames or oversized lenses, as the lenses will be too thick and heavy. Explain this choice in your analysis summary.`);
      }
      const extraInfoText = extraInfo.length > 0 ? `\n\nAdditional User Information:\n${extraInfo.join('\n')}` : '';

      if (isVideo) {
        const isFrameSequence = videoParts.length > 1;
        const videoContext = isFrameSequence 
          ? "The attached images are 12 frames evenly sampled from a video of the user's face."
          : "Analyze the attached video to identify key facial landmarks for the user.";

        prompt = `You are an elite Luxury Fashion Consultant and Computer Vision expert at "Al Moneer Opticals". 
            
${videoContext}

Task:
1. Perform a deep, multi-dimensional "Facial Architecture Scan". Analyze bone structure, symmetry, skin undertones, and precise dimensions (Face Width & IPD).
2. Prescription Analysis (if attached): Extract the IPD and lens strength (SPH/CYL). If the prescription is high (SPH > +/- 4.00 or CYL > +/- 2.00), prioritize thicker acetate frames and avoid thin metal or oversized lenses to manage lens thickness and weight.
3. Identify and extract the specific timestamps (or frame indices if frames are provided) for three clear views: Front View, Left Profile, Right Profile.
4. Curate a bespoke eyewear collection from the live inventory. Your recommendations must be persuasive, sales-oriented, and deeply rooted in the user's unique facial geometry and optical needs.

CRITICAL SELECTION CRITERIA:
- PROPORTION: Match frame width to face width for a balanced, high-end look.
- OPTICAL PRECISION: Ensure the IPD aligns with the frame's optical center for maximum comfort.
- AESTHETIC HARMONY: Contrast face shape with frame shape (e.g., angular frames for soft features).
- MATERIAL LUXURY: Recommend materials (Acetate, Titanium, etc.) based on the user's perceived style and skin tone.
- OPTICAL FEASIBILITY: Ensure the frame can accommodate the user's prescription strength.

${inventorySource}${extraInfoText}

Technical Requirements:
- Calculate IPD and Face Width with scientific precision.
- If a reference object is present, use it. Otherwise, use standard biometric averages.

Output Format (JSON):
{
  "measurements": {
    "ipd_pixels": "number",
    "face_width_pixels": "number",
    "estimated_mm": { "ipd": "number", "face_width": "number" }
  },
  "extracted_frames": {
    "front_view_timestamp": "string",
    "left_side_timestamp": "string",
    "right_side_timestamp": "string"
  },
  "analysis_summary": {
    "en": "A sophisticated, elaborate, and sales-focused analysis of the user's facial architecture, highlighting their best features and explaining the logic behind the upcoming recommendations in a luxury boutique tone.",
    "ar": "تحليل متطور ومفصل ومركز على المبيعات لبنية وجه المستخدم، يسلط الضوء على أفضل ميزاته ويشرح المنطق وراء التوصيات القادمة بأسلوب بوتيك فاخر."
  },
  "recommendations": [
    {
      "model_name": "string",
      "pitch_en": "An elaborate, persuasive, and expert pitch explaining why this specific frame is a masterpiece for the user's face. Focus on style, fit, and the 'wow' factor.",
      "pitch_ar": "عرض مفصل ومقنع وخبير يشرح لماذا يعتبر هذا الإطار المحدد تحفة فنية لوجه المستخدم. ركز على الأسلوب والملاءمة وعامل الإبهار.",
      "image_url": "string"
    }
  ]
}

IMPORTANT: The analysis_summary and pitch MUST be elaborate (at least 3-4 sentences each). Use a luxury, expert, and highly persuasive tone. Output in BOTH English and Arabic. Do NOT mention the specific IPD (Pupillary Distance) measurement value in the text; use it only for your internal selection logic.`;
        config.responseMimeType = "application/json";
      } else {
        prompt = `You are the elite "Al Moneer Opticals" AI Fashion Stylist. Your goal is to perform a deep facial analysis and curate a high-end eyewear collection from the live inventory.

${inventorySource}${extraInfoText}

Process:
1. Deep Analysis: Identify face shape (Oval, Round, Square, Heart, Diamond), skin undertones, and facial architecture.
2. Prescription Analysis (if attached): Extract the IPD and lens strength (SPH/CYL). If the prescription is high (SPH > +/- 4.00 or CYL > +/- 2.00), prioritize thicker acetate frames and avoid thin metal or oversized lenses to manage lens thickness and weight.
3. Strategic Curation: Reason which frame shapes, colors, and materials provide the ultimate aesthetic balance and luxury appeal, ensuring optical feasibility for the user's prescription.
4. Expert Selection: Choose the 3 most stunning matches.

Output Format:
- Face Analysis: A sophisticated, elaborate, and flattering description of the user's facial architecture and features in BOTH English and Arabic (at least 2 paragraphs each). Use a luxury boutique tone.
- Top 3 Recommendations: For each, provide:
  - [Model Name/ID]
  - The Pitch: An elaborate, persuasive, and expert explanation of why this specific frame is a masterpiece for the user. Focus on style, fit, and the 'wow' factor in BOTH English and Arabic (at least 2 paragraphs each).
  - Image: Include the image of the frame using Markdown image syntax \`![Model Name](Image URL)\`.

Tone:
Expert, luxury-boutique, persuasive, and highly professional.

IMPORTANT: You MUST provide all descriptive text, analysis, and pitches in BOTH English and Arabic within your Markdown output. Make the content elaborate and sales-focused. Do NOT mention the specific IPD (Pupillary Distance) measurement value in the text; use it only for your internal selection logic.`;
      }

      const parts: any[] = [
        { text: prompt },
        ...videoParts,
      ];

      if (prescriptionPart) {
        parts.push({ text: "Prescription Document:" });
        parts.push(prescriptionPart);
      }

      setProcessingStatus("Consulting AI expert...");
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-preview',
        contents: [
          {
            role: 'user',
            parts: parts,
          },
        ],
        config,
      });

      if (isVideo) {
        try {
          const parsedResult = JSON.parse(response.text || '{}');
          setVideoResult(parsedResult);
        } catch (e) {
          setVideoResult(null);
          setResult(response.text || t.noAnalysis);
        }
      } else {
        setResult(response.text || t.noAnalysis);
      }
    } catch (err: any) {
      console.error(err);
      const errorMessage = formatError(err);
      const isQuotaError = err.status === 429 || 
                          errorMessage.toLowerCase().includes('quota') || 
                          errorMessage.toLowerCase().includes('exhausted') ||
                          errorMessage.toLowerCase().includes('rate limit');

      if (isQuotaError) {
        setError(`AI Limit Reached: ${errorMessage || "Please wait 60 seconds and try again."}`);
      } else {
        setError(`Error: ${errorMessage || t.errorAnalysis}`);
      }
    } finally {
      setIsAnalyzing(false);
      setProcessingStatus(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-200" dir="rtl">
      {!ai && (
        <div className="bg-amber-50 border-b border-amber-200 p-4 text-amber-800 text-center font-medium">
          <div className="max-w-4xl mx-auto flex items-center justify-center gap-3">
            <X className="w-5 h-5 rotate-45" />
            <DualText 
              ar="تنبيه: مفتاح Gemini API مفقود. يرجى ضبط VITE_GEMINI_API_KEY في إعدادات Netlify." 
              en="Warning: Gemini API key is missing. Please set VITE_GEMINI_API_KEY in Netlify settings." 
              arClass="text-sm"
              enClass="text-xs opacity-80 block"
            />
          </div>
        </div>
      )}
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur-lg sticky top-0 z-10 shadow-sm">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <img src="https://i.imgur.com/zpJPuWC.png" alt="Al Moneer Opticals" className="h-[92px] w-auto object-contain drop-shadow-sm" referrerPolicy="no-referrer" />
            <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600">
              <DualText ar={t.title.ar} en={t.title.en} />
            </h1>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-sm font-medium text-slate-500 hidden sm:block">
              <DualText ar={t.subtitle.ar} en={t.subtitle.en} />
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-red-600 hover:text-white bg-red-50 hover:bg-red-500 rounded-xl transition-all shadow-sm hover:shadow-md"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">
                <DualText ar={t.logout.ar} en={t.logout.en} />
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12 flex flex-col gap-12">
        <div className="space-y-8">
          <div className="relative w-full h-64 sm:h-80 rounded-3xl overflow-hidden shadow-lg mb-10">
            <img 
              src="https://images.unsplash.com/photo-1577803645773-f96470509666?auto=format&fit=crop&q=80&w=1200" 
              alt="Stylish eyewear" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent flex items-end p-8">
              <div className="text-white">
                <h3 className="text-3xl font-bold mb-2">رؤية جديدة، أناقة فريدة</h3>
                <p className="text-lg opacity-90 font-sans">A new vision, unique elegance</p>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-4xl font-bold mb-4 text-slate-800 leading-tight">
              <DualText ar={t.heading.ar} en={t.heading.en} direction="row-between" enClass="text-[0.85em] opacity-80 font-sans font-bold text-indigo-600" />
            </h2>
            <div className="text-slate-600 leading-relaxed whitespace-pre-wrap text-lg mb-4">
              <DualText ar={t.description.ar} en={t.description.en} />
            </div>
            <div className="text-red-600 font-bold leading-relaxed whitespace-pre-wrap text-base mb-6">
              <DualText ar={t.privacyNotice.ar} en={t.privacyNotice.en} arClass="text-[1.1em]" enClass="text-[0.85em] opacity-90 mt-1 font-sans block" />
            </div>
            <div className="w-full max-w-2xl mx-auto rounded-2xl overflow-hidden shadow-md border border-slate-200 bg-slate-100 aspect-video">
              <iframe 
                src="https://drive.google.com/file/d/1oPsgAM-sX7-cDpCWxZlGbWms5jTkZFrv/preview" 
                className="w-full h-full border-0" 
                allow="autoplay"
                title="Guide Video"
              ></iframe>
            </div>
          </div>

          <div
            className={`relative border-2 border-dashed rounded-3xl p-10 transition-all duration-300 ease-in-out text-center
              ${!file && !isCapturing ? 'border-indigo-200 hover:border-indigo-400 bg-indigo-50/50 hover:bg-indigo-50' : 'border-transparent bg-slate-100'}
            `}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          >
            {isCapturing ? (
              <div className="relative rounded-2xl overflow-hidden shadow-xl bg-black">
                <video 
                  ref={videoRef} 
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-auto max-h-[400px] object-cover scale-x-[-1]" 
                />
                <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-4">
                  {isRecording ? (
                    <button
                      onClick={stopRecording}
                      className="flex items-center gap-2 px-6 py-3 bg-red-500 hover:bg-red-600 text-white rounded-full font-bold transition-all text-sm shadow-lg hover:shadow-red-500/50 transform hover:-translate-y-1"
                    >
                      <StopCircle className="w-5 h-5" />
                      <DualText ar={t.stopRecording.ar} en={t.stopRecording.en} enClass="text-[0.7em] opacity-80 mt-0.5 font-sans block" />
                    </button>
                  ) : (
                    <button
                      onClick={startRecording}
                      className="flex items-center gap-2 px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-white rounded-full font-bold transition-all text-sm shadow-lg hover:shadow-emerald-500/50 transform hover:-translate-y-1"
                    >
                      <Video className="w-5 h-5" />
                      <DualText ar={t.captureVideo.ar} en={t.captureVideo.en} enClass="text-[0.7em] opacity-80 mt-0.5 font-sans block" />
                    </button>
                  )}
                  <button
                    onClick={stopCamera}
                    className="p-3 bg-black/50 hover:bg-black/70 text-white rounded-full transition-all backdrop-blur-md shadow-lg hover:scale-110"
                    aria-label="Close camera"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {isRecording && (
                  <div className="absolute top-4 left-4 flex items-center gap-2 bg-black/60 backdrop-blur-md px-4 py-2 rounded-full">
                    <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.8)]" />
                    <span className="text-white text-xs font-bold tracking-wider">REC</span>
                  </div>
                )}
              </div>
            ) : previewUrl ? (
              <div className="relative rounded-2xl overflow-hidden shadow-xl ring-1 ring-slate-200">
                {isVideo ? (
                  <video src={previewUrl} controls playsInline preload="auto" className="w-full h-auto max-h-[400px] bg-black" />
                ) : (
                  <img src={previewUrl} alt="Preview" className="w-full h-auto object-cover max-h-[400px]" referrerPolicy="no-referrer" />
                )}
                <button
                  onClick={clearVideo}
                  className="absolute top-4 left-4 p-2 bg-black/50 hover:bg-black/70 text-white rounded-full transition-all backdrop-blur-md z-10 hover:scale-110 shadow-lg"
                  aria-label="Clear video"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <div className="py-8 flex flex-col items-center justify-center">
                <div className="flex justify-center gap-4 mb-10 opacity-80">
                  <img src="https://images.unsplash.com/photo-1509695507497-903c140c43b0?auto=format&fit=crop&q=80&w=200&h=200" alt="Person with glasses" className="w-20 h-20 rounded-full object-cover shadow-md border-4 border-white transform -rotate-6" referrerPolicy="no-referrer" />
                  <img src="https://images.unsplash.com/photo-1589828135891-8848413b41d2?auto=format&fit=crop&q=80&w=200&h=200" alt="Person with glasses" className="w-24 h-24 rounded-full object-cover shadow-lg border-4 border-white z-10" referrerPolicy="no-referrer" />
                  <img src="https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&q=80&w=200&h=200" alt="Person with glasses" className="w-20 h-20 rounded-full object-cover shadow-md border-4 border-white transform rotate-6" referrerPolicy="no-referrer" />
                </div>
                <div className="text-slate-800 font-bold mb-2 text-lg">
                  <DualText ar={t.dragDrop.ar} en={t.dragDrop.en} />
                </div>
                <div className="text-slate-500 text-sm mb-8">
                  <DualText ar={t.browse.ar} en={t.browse.en} />
                </div>
                
                <div className="flex flex-wrap justify-center gap-4">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*,video/*"
                    className="hidden"
                    id="file-upload"
                  />
                  <label
                    htmlFor="file-upload"
                    className="cursor-pointer inline-flex items-center gap-2 px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full font-bold transition-all text-sm shadow-lg hover:shadow-indigo-500/30 transform hover:-translate-y-0.5"
                  >
                    <Upload className="w-5 h-5" />
                    <DualText ar={t.selectVideo.ar} en={t.selectVideo.en} enClass="text-[0.7em] opacity-80 mt-0.5 font-sans block" />
                  </label>
                  
                  <button
                    onClick={startCamera}
                    className="inline-flex items-center gap-2 px-8 py-3.5 bg-white hover:bg-slate-50 text-indigo-700 rounded-full font-bold transition-all text-sm border border-indigo-100 shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
                  >
                    <Camera className="w-5 h-5" />
                    <DualText ar={t.captureVideo.ar} en={t.captureVideo.en} enClass="text-[0.7em] opacity-80 mt-0.5 font-sans block" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl p-8 shadow-xl shadow-slate-200/40 border border-slate-100">
            <h3 className="text-xl font-bold mb-6 text-slate-800 flex items-center gap-2">
              <FileText className="w-5 h-5 text-indigo-500" />
              <DualText ar={t.optionalInfo.ar} en={t.optionalInfo.en} />
            </h3>
            <div className="grid sm:grid-cols-1 gap-6">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">
                  <DualText ar={t.prescriptionLabel.ar} en={t.prescriptionLabel.en} />
                </label>
                <div className="relative">
                  <input 
                    type="file" 
                    accept="image/*,application/pdf"
                    onChange={(e) => setPrescriptionFile(e.target.files?.[0] || null)}
                    className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm file:ml-4 file:py-1.5 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 transition-all bg-slate-50"
                  />
                  {prescriptionFile && (
                    <button 
                      onClick={() => setPrescriptionFile(null)}
                      className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 bg-slate-200 hover:bg-red-100 hover:text-red-600 rounded-full transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {file && (
            <button
              onClick={analyzeVideo}
              disabled={isAnalyzing}
              className="w-full py-5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:from-slate-300 disabled:to-slate-300 disabled:cursor-not-allowed text-white rounded-2xl font-bold transition-all flex items-center justify-center gap-3 text-xl shadow-xl hover:shadow-indigo-500/30 transform hover:-translate-y-1"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <DualText ar={t.consulting.ar} en={t.consulting.en} enClass="text-[0.6em] opacity-80 mt-0.5 font-sans block" />
                </>
              ) : (
                <>
                  <Sparkles className="w-6 h-6" />
                  <DualText ar={t.analyze.ar} en={t.analyze.en} enClass="text-[0.6em] opacity-80 mt-0.5 font-sans block" />
                </>
              )}
            </button>
          )}

          {error && (
            <div className="p-5 bg-red-50 text-red-700 rounded-2xl text-sm border border-red-100 flex items-center gap-3 font-medium">
              <X className="w-5 h-5 flex-shrink-0" />
              <DualText ar={typeof error === 'string' ? error : error.ar} en={typeof error === 'string' ? '' : error.en} />
            </div>
          )}
        </div>

        <div className="bg-white rounded-[2rem] p-8 md:p-10 shadow-2xl shadow-slate-200/50 border border-slate-100 min-h-[400px] relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-indigo-50/50 to-transparent pointer-events-none" />
          
          <div className="relative z-10 h-full">
            {isAnalyzing ? (
              <div className="h-full flex flex-col items-center justify-center text-indigo-400 space-y-6">
                <div className="relative">
                  <div className="absolute inset-0 bg-indigo-400 blur-xl opacity-20 rounded-full animate-pulse" />
                  <Loader2 className="w-12 h-12 animate-spin relative z-10" />
                </div>
                <div className="animate-pulse font-medium text-lg text-indigo-600 text-center">
                  <DualText ar={processingStatus || t.analyzing.ar} en={processingStatus || t.analyzing.en} />
                </div>
              </div>
            ) : videoResult ? (
              <div className="space-y-8">
                <div>
                  <h4 className="font-bold text-lg mb-4 text-slate-800">
                    <DualText ar={t.keyframes.ar} en={t.keyframes.en} />
                  </h4>
                  <ul className="space-y-3 text-sm text-slate-600 bg-slate-50 p-6 rounded-3xl border border-slate-100">
                    <li className="flex justify-between items-center border-b border-slate-200 pb-3">
                      <span className="font-medium"><DualText ar={t.frontView.ar} en={t.frontView.en} /></span>
                      <span className="font-mono bg-white px-3 py-1 rounded-lg shadow-sm text-indigo-600 font-bold" dir="ltr">{videoResult.extracted_frames?.front_view_timestamp || 'N/A'}</span>
                    </li>
                    <li className="flex justify-between items-center border-b border-slate-200 pb-3">
                      <span className="font-medium"><DualText ar={t.leftProfile.ar} en={t.leftProfile.en} /></span>
                      <span className="font-mono bg-white px-3 py-1 rounded-lg shadow-sm text-indigo-600 font-bold" dir="ltr">{videoResult.extracted_frames?.left_side_timestamp || 'N/A'}</span>
                    </li>
                    <li className="flex justify-between items-center">
                      <span className="font-medium"><DualText ar={t.rightProfile.ar} en={t.rightProfile.en} /></span>
                      <span className="font-mono bg-white px-3 py-1 rounded-lg shadow-sm text-indigo-600 font-bold" dir="ltr">{videoResult.extracted_frames?.right_side_timestamp || 'N/A'}</span>
                    </li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-bold text-lg mb-4 text-slate-800">
                    <DualText ar={t.analysisSummary.ar} en={t.analysisSummary.en} />
                  </h4>
                  <div className="bg-indigo-50/50 p-6 rounded-3xl border border-indigo-100">
                    <p className="text-slate-700 leading-relaxed text-xl sm:text-2xl font-medium">
                      {videoResult.analysis_summary?.ar || "لم يتم تقديم تحليل."}
                    </p>
                  </div>
                  <div className="mt-4 bg-slate-50 p-6 rounded-3xl border border-slate-100" dir="ltr">
                    <p className="text-slate-600 leading-relaxed text-lg sm:text-xl">
                      {videoResult.analysis_summary?.en || videoResult.analysis_summary}
                    </p>
                  </div>
                </div>

                {videoResult.recommendations && videoResult.recommendations.length > 0 && (
                  <div className="pt-4">
                    <h4 className="font-bold mb-6 text-2xl text-slate-800 flex items-center gap-3">
                      <Sparkles className="w-6 h-6 text-amber-500" />
                      <DualText ar={t.recommendedFrames.ar} en={t.recommendedFrames.en} />
                    </h4>
                    <div className="space-y-6">
                      {videoResult.recommendations.map((rec: any, idx: number) => (
                        <div key={idx} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-lg shadow-slate-200/40 flex flex-col gap-6 hover:border-indigo-300 transition-all group">
                          {rec.image_url && (
                            <div className="w-full bg-slate-50 rounded-2xl overflow-hidden flex items-center justify-center p-8">
                              <img src={rec.image_url} alt={rec.model_name} className="w-full max-w-md h-auto object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-500" referrerPolicy="no-referrer" />
                            </div>
                          )}
                          <div className="flex flex-col justify-center">
                            <h5 className="font-black text-3xl mb-4 text-indigo-900 text-center">{rec.model_name}</h5>
                            <p className="text-slate-700 text-xl sm:text-2xl leading-relaxed mb-6">{rec.pitch_ar}</p>
                            <p className="text-slate-500 text-lg sm:text-xl leading-relaxed border-t border-slate-100 pt-6" dir="ltr">{rec.pitch_en}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-12 p-8 bg-indigo-50 rounded-[2rem] border border-indigo-100 space-y-6">
                  <div className="flex items-start gap-4">
                    <Globe className="w-8 h-8 text-indigo-600 shrink-0 mt-1" />
                    <div className="flex-1">
                      <DualText ar={t.shopVisitRemark.ar} en={t.shopVisitRemark.en} arClass="text-xl leading-relaxed" enClass="text-lg opacity-80 mt-1 font-sans block" />
                      <div className="mt-3 font-bold text-2xl text-indigo-700 font-mono break-all" dir="ltr">
                        {session?.user?.email}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-4 pt-6 border-t border-indigo-200">
                    <Sparkles className="w-8 h-8 text-amber-500 shrink-0 mt-1" />
                    <div className="flex-1">
                      <DualText ar={t.discountBonus.ar} en={t.discountBonus.en} arClass="text-2xl font-bold text-amber-900" enClass="text-lg text-amber-800 font-sans" />
                    </div>
                  </div>
                </div>

                <div className="pt-8 flex justify-center">
                  <button
                    onClick={handleSaveResults}
                    disabled={isSaving || saveSuccess}
                    className={`px-8 py-4 rounded-2xl font-bold transition-all flex items-center gap-3 shadow-lg ${
                      saveSuccess 
                        ? 'bg-emerald-500 text-white shadow-emerald-500/30' 
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/30 hover:-translate-y-1'
                    }`}
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <DualText ar="جاري الحفظ..." en="Saving..." enClass="text-[0.7em] opacity-80 mt-0.5 font-sans block" />
                      </>
                    ) : saveSuccess ? (
                      <>
                        <Sparkles className="w-5 h-5" />
                        <DualText ar="تم حفظ النتائج" en="Saved Results" enClass="text-[0.7em] opacity-80 mt-0.5 font-sans block" />
                      </>
                    ) : (
                      <>
                        <FileText className="w-5 h-5" />
                        <DualText ar="حفظ النتائج" en="Save Results" enClass="text-[0.7em] opacity-80 mt-0.5 font-sans block" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : result ? (
              <div className="prose prose-slate prose-p:leading-relaxed prose-headings:font-bold prose-a:text-indigo-600 max-w-none prose-lg md:prose-xl">
                <ReactMarkdown 
                  remarkPlugins={[remarkGfm]}
                  components={{
                    img: ({node, ...props}) => (
                      <img {...props} referrerPolicy="no-referrer" className="rounded-3xl shadow-lg max-w-full h-auto border border-slate-100" />
                    )
                  }}
                >
                  {typeof result === 'string' ? result : result.ar + '\n\n' + result.en}
                </ReactMarkdown>

                <div className="mt-12 p-8 bg-indigo-50 rounded-[2rem] border border-indigo-100 space-y-6">
                  <div className="flex items-start gap-4">
                    <Globe className="w-8 h-8 text-indigo-600 shrink-0 mt-1" />
                    <div className="flex-1">
                      <DualText ar={t.shopVisitRemark.ar} en={t.shopVisitRemark.en} arClass="text-xl leading-relaxed" enClass="text-lg opacity-80 mt-1 font-sans block" />
                      <div className="mt-3 font-bold text-2xl text-indigo-700 font-mono break-all" dir="ltr">
                        {session?.user?.email}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-4 pt-6 border-t border-indigo-200">
                    <Sparkles className="w-8 h-8 text-amber-500 shrink-0 mt-1" />
                    <div className="flex-1">
                      <DualText ar={t.discountBonus.ar} en={t.discountBonus.en} arClass="text-2xl font-bold text-amber-900" enClass="text-lg text-amber-800 font-sans" />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center px-8">
                <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                  <Sparkles className="w-10 h-10 text-slate-300" />
                </div>
                <div className="whitespace-pre-wrap text-lg font-medium text-slate-500">
                  <DualText ar={t.waiting.ar} en={t.waiting.en} />
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
