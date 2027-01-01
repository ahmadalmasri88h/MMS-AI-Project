/*
   Keep the file paths below exactly as they exist on disk.
   "inhanced" and "Video" match the supplied Windows folder names.
   Replace the optional captions after matching each numbered photo to its subject.
*/
window.MMS = {
  original: {
    imageDir: "original/images/",
    imageExt: "jpg",
    audio: "original/audio/original_audio.wav",
    video: "original/Video/original_video.mp4"
  },
  enhanced: {
    imageDir: "inhanced/images/",
    imageExt: "jpg",
    audio: "inhanced/audio/audio-enhanced.wav",
    video: "inhanced/video/multimedia_project.mp4"
  },
  subtitles: {
    ar: "subtitles/MMS_subtitles_ar.vtt",
    en: "subtitles/MMS_subtitles_en.vtt"
  },
  photos: [
  {
    id: 1,
    title: "خزانة تجهيزات الشبكة (Network Rack)",
    description: "تجهيزات ربط الشبكات وتوزيع الاتصالات داخل المؤسسة."
  },
  {
    id: 2,
    title: "خزائن مركز البيانات (Data Center Racks)",
    description: "تنظيم تجهيزات البنية التحتية وحمايتها وتسهيل صيانتها."
  },
  {
    id: 3,
    title: "محطات العمل (Workstations)",
    description: "أجهزة الحاسب المستخدمة للوصول إلى التطبيقات المؤسسية."
  },
  {
    id: 4,
    title: "الخوادم ووحدات التخزين (Servers & Storage)",
    description: "تشغيل الخدمات والتطبيقات المركزية وتخزين البيانات."
  },
  {
    id: 5,
    title: "نظام المراقبة بالكاميرات (CCTV)",
    description: "المراقبة الأمنية وإمكانية تحليل الفيديو باستخدام الرؤية الحاسوبية."
  }
],
heroPhoto: 4
};
