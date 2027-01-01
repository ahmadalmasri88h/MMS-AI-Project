(() => {
  "use strict";
  const config = window.MMS;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const imagePath = (kind, id) => config[kind].imageDir + id + "." + config[kind].imageExt;
  const previewPath = (kind, id) => kind === "enhanced" ? "assets/previews-v5/enhanced/" + id + ".jpg" : imagePath(kind,id);
  const fmtDims = img => img.naturalWidth && img.naturalHeight
    ? img.naturalWidth.toLocaleString("en-US") + " × " + img.naturalHeight.toLocaleString("en-US")
    : "—";
  const errorMessage = (node, path) => {
    const p = document.createElement("p");
    p.className = "media-error show";
    p.textContent = "تعذّر فتح الملف: " + path;
    if (node.parentElement) node.parentElement.append(p);
    return p;
  };
  const nav = $(".nav"), menu = $(".menu-toggle");
  if (nav && menu) {
    menu.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      menu.setAttribute("aria-expanded", String(open));
      menu.textContent = open ? "إغلاق" : "القائمة";
    });
  }
  $$("img[data-local-image]").forEach(img => {
    const kind = img.dataset.kind || "enhanced";
    const id = Number(img.dataset.id || config.heroPhoto);
    const path = imagePath(kind,id);
    img.addEventListener("error", () => {
      if (img.getAttribute("src") !== path) { img.src = path; return; }
      img.hidden = true;
      const fallback = document.createElement("div");
      fallback.className = "image-placeholder";
      fallback.textContent = "أضف الصورة في المسار المحدد: " + path;
      img.parentElement.append(fallback);
    });
    img.decoding = "async";
    img.src = previewPath(kind,id);
  });
  const addCaptionControls = media => {
    const tracks = new Map();
    const panel = document.createElement("div");
    panel.className = "caption-picker";
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", "لغة الترجمة");
    const title = document.createElement("span");
    title.className = "caption-picker-title";
    title.textContent = "لغة الترجمة";
    panel.append(title);
    const options = document.createElement("div");
    options.className = "caption-picker-options";
    panel.append(options);
    const status = document.createElement("span");
    status.className = "caption-picker-status";
    status.setAttribute("role", "status");
    status.hidden = true;
    panel.append(status);
    const buttons = new Map();
    const activeLanguage = () => {
      for (const [lang, element] of tracks) {
        if (element.track.mode === "showing") return lang;
      }
      return "off";
    };
    const sync = () => {
      const current = activeLanguage();
      for (const [lang, btn] of buttons) {
        btn.setAttribute("aria-pressed", String(current === lang));
      }
      const selected = tracks.get(current);
      const state = selected ? selected.readyState : 0;
      if (selected && state === 3) {
        status.textContent = "تعذّر تحميل ملف الترجمة. تحقق من وجود ملف VTT والمسار.";
        status.hidden = false;
      } else if (selected && state < 2) {
        status.textContent = "جارٍ تحميل الترجمة…";
        status.hidden = false;
      } else {
        status.textContent = "";
        status.hidden = true;
      }
    };
    for (const [lang, label] of [["ar","العربية"],["en","English"]]) {
      const track = document.createElement("track");
      track.kind = "subtitles";
      track.srclang = lang;
      track.label = label;
      track.src = config.subtitles[lang];
      tracks.set(lang, track);
      track.addEventListener("load", sync);
      track.addEventListener("error", sync);
      media.append(track);
    }
    const choose = lang => {
      // Disable other subtitle tracks so the two languages never overlap.
      for (const [code, element] of tracks) {
        element.track.mode = code === lang ? "showing" : "disabled";
      }
      sync();
    };
    for (const [lang, label] of [["ar","العربية"],["en","English"],["off","بدون ترجمة"]]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mini-btn caption-language";
      btn.textContent = label;
      btn.setAttribute("aria-pressed", String(lang === "off"));
      if (lang === "en") btn.lang = "en";
      btn.addEventListener("click", () => choose(lang));
      buttons.set(lang, btn);
      options.append(btn);
    }
    // Keep the buttons synchronized if the viewer uses the native CC menu.
    media.textTracks.addEventListener("change", sync);
    media.addEventListener("loadedmetadata", sync);
    const wrapper = media.closest(".video-box");
    if (wrapper) wrapper.append(panel);
    else media.insertAdjacentElement("afterend", panel);
    sync();
  };
  const registerMedia = media => {
    const kind = media.dataset.kind, type = media.tagName.toLowerCase();
    if (!config[kind]) return;
    const source = config[kind][type];
    if (type === "video" && media.dataset.captions === "true") {
      addCaptionControls(media);
    }
    media.addEventListener("error", () => errorMessage(media,source), {once:true});
    media.addEventListener("play", () => {
      $$("audio,video").filter(el => el !== media && !el.paused).forEach(el => el.pause());
    });
    media.src = source;
  };
  $$("audio[data-kind],video[data-kind]").forEach(registerMedia);

  // Product-style viewer. Use generated lightweight thumbnails where available.
  const gallery = $("[data-gallery]");
  if (gallery) {
    const kind = gallery.dataset.gallery;
    const rail = $("#thumbnail-rail");
    const view = $("#photo-view");
    const preview = $("#photo-preview");
    const modal = $("#photo-dialog");
    const modalImage = $("#dialog-image");
    const modalTitle = $("#dialog-title");
    const zoomLevel = $("#zoom-level");
    const zoomValue = $("#zoom-value");
    const zoomToggle = $("#zoom-toggle");
    const openImage = $("#open-image-file");
    const openFullscreen = $("#open-fullscreen");
    let selected = 0;
    let pinned = false;
    let hovering = false;
    const thumbnailButtons = [];
    let errorPanel = null;
    let generation = 0, fullRequest = null, dimensions = {};
    const updateDimensions = () => {
      const id = config.photos[selected].id;
      const path = imagePath(kind,id);
      const actual = preview.getAttribute("src") === path && preview.complete && preview.naturalWidth
        ? preview : dimensions[String(id)];
      const text = actual ? fmtDims(actual) : "—";
      $("#photo-dimensions").textContent = "الدقة: " + (text === "—" ? text : text + " بكسل");
    };
    if (kind === "enhanced") {
      fetch("assets/previews-v5/dimensions.json").then(response => {
        if (!response.ok) throw new Error("Preview metadata unavailable");
        return response.json();
      }).then(data => { dimensions = data; updateDimensions(); }).catch(() => {});
    }
    // Keep the preview visible while retrieving the full resolution on zoom.
    function ensureFullResolution() {
      if (kind !== "enhanced") return;
      const path = imagePath(kind,config.photos[selected].id);
      if (preview.getAttribute("src") === path || fullRequest) return;
      const ticket = generation;
      const request = new Image();
      fullRequest = request;
      request.onload = () => {
        if (ticket !== generation) return;
        fullRequest = null;
        preview.src = path;
      };
      request.onerror = () => {
        if (ticket === generation) fullRequest = null;
      };
      request.src = path;
    }
    const refreshZoom = () => {
      const active = pinned || hovering;
      view.classList.toggle("zooming", active);
      view.setAttribute("aria-pressed", String(pinned));
      zoomToggle.setAttribute("aria-pressed", String(pinned));
      zoomToggle.textContent = pinned ? "إلغاء التكبير" : "تكبير";
      if(active) ensureFullResolution();
    };
    const positionZoom = event => {
      const r = view.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = Math.max(0,Math.min(100,(event.clientX - r.left)/r.width*100));
      const y = Math.max(0,Math.min(100,(event.clientY - r.top)/r.height*100));
      view.style.setProperty("--zoom-origin", x + "% " + y + "%");
    };
    const setZoom = () => {
      view.style.setProperty("--zoom",zoomLevel.value);
      zoomValue.textContent = Number(zoomLevel.value).toFixed(1)+"×";
    };
    zoomLevel.addEventListener("input",setZoom);
    setZoom();
    view.addEventListener("pointerenter",e=>{ if(e.pointerType==="mouse"){hovering=true;positionZoom(e);refreshZoom();} });
    view.addEventListener("pointermove",e=>{ if(e.pointerType==="mouse" || pinned) positionZoom(e); });
    view.addEventListener("pointerleave",()=>{ hovering=false;refreshZoom(); });
    view.addEventListener("click",e=>{ if(e.pointerType !== "mouse") positionZoom(e); pinned=!pinned;refreshZoom(); });
    view.addEventListener("keydown",e=>{
      if(e.key==="Enter" || e.key===" "){e.preventDefault();pinned=!pinned;refreshZoom();}
    });
    zoomToggle.addEventListener("click",()=>{pinned=!pinned;view.style.setProperty("--zoom-origin","50% 50%");refreshZoom();});
    $("#dialog-close").addEventListener("click",()=>modal.close());
    modal.addEventListener("close",()=>modalImage.removeAttribute("src"));
    modal.addEventListener("click",e=>{if(e.target===modal) modal.close();});
    openFullscreen.addEventListener("click",()=>{
      const photo = config.photos[selected];
      modalTitle.textContent=photo.title;
      modalImage.src=imagePath(kind, photo.id);
      modalImage.alt=photo.title;
      modal.showModal();
    });
    preview.addEventListener("load",()=>{
      updateDimensions();
      if(errorPanel){errorPanel.remove();errorPanel=null;}
      preview.hidden=false;openFullscreen.disabled=false;
      openImage.removeAttribute("aria-disabled");
    });
    preview.addEventListener("error",()=>{
      const path = imagePath(kind,config.photos[selected].id);
      if (preview.getAttribute("src") !== path) { preview.src = path; return; }
      if(errorPanel) errorPanel.remove();
      errorPanel=document.createElement("div");
      errorPanel.className="image-placeholder";
      errorPanel.textContent="تعذّر فتح الصورة: "+imagePath(kind,config.photos[selected].id);
      view.append(errorPanel);preview.hidden=true;openFullscreen.disabled=true;
      openImage.setAttribute("aria-disabled","true");
    });
    function choose(index) {
      selected=index;
      generation++;
      fullRequest = null;
      const photo=config.photos[index];
      const path=imagePath(kind,photo.id);
      if(errorPanel){errorPanel.remove();errorPanel=null;}
      pinned=false;hovering=false;refreshZoom();
      view.style.setProperty("--zoom-origin","50% 50%");
      $("#photo-title").textContent=photo.title;
      $("#photo-position").textContent=(index+1)+" / "+config.photos.length;
      $("#photo-dimensions").textContent="الدقة: —";
      const desc=$("#photo-description");
      desc.textContent=photo.description||"";
      desc.hidden=!photo.description;
      openImage.href=path;
      preview.alt=photo.title;
      preview.hidden=false;
      preview.decoding="async";
      preview.src=previewPath(kind,photo.id);
      updateDimensions();
      thumbnailButtons.forEach((button,j)=>{
        button.classList.toggle("active",j===index);
        button.setAttribute("aria-pressed",String(j===index));
      });
    }
    config.photos.forEach((photo,index)=>{
      const btn=document.createElement("button");btn.type="button";btn.className="thumbnail-btn";
      btn.setAttribute("aria-label",photo.title);btn.setAttribute("aria-pressed","false");
      const thumbnail=document.createElement("img");thumbnail.alt="";thumbnail.loading="lazy";
      const actual=imagePath(kind,photo.id);
      const thumb="assets/thumbnails-v5/"+kind+"/"+photo.id+".jpg";
      let triedSource=false;
      thumbnail.addEventListener("error",()=>{
        if(!triedSource){triedSource=true;thumbnail.src=actual;}
        else{thumbnail.hidden=true;const fill=document.createElement("div");fill.className="thumbnail-fallback";fill.textContent=String(photo.id);btn.append(fill);}
      });
      thumbnail.src=thumb;
      const number=document.createElement("span");number.textContent=String(photo.id).padStart(2,"0");number.setAttribute("aria-hidden","true");
      btn.append(thumbnail,number);
      btn.addEventListener("click",()=>choose(index));
      thumbnailButtons.push(btn);rail.append(btn);
    });
    choose(0);
  }

  const compare = $("#compare-stage");
  if (compare) {
    const select = $("#photo-select"), slider = $("#compare-slider"), before = $("#img-before"), after = $("#img-after");
    const detail = $(".detail-compare"), detailZoom = $("#detail-zoom"), detailLock = $("#detail-lock");
    const source = [before, after];
    const views = [
      {img: $("#detail-img-before"), view: $("#detail-view-before"), dim: $("#detail-dim-before")},
      {img: $("#detail-img-after"), view: $("#detail-view-after"), dim: $("#detail-dim-after")}
    ];
    const sourceReady = [false,false], sourceFailed = [false,false], viewReady = [false,false];
    let focusX = 0.5, focusY = 0.5, locked = false, drawQueued = false;
    let dimensions = {}, selectedId = 0, generation = 0;
    let fullState = "preview", fullRequest = null;
    const fullButtons = [];
    const clamp = (v, min=0, max=1) => Math.min(max,Math.max(min,v));
    const formatPixels = n => n ? n.toLocaleString("en-US") : "—";

    config.photos.forEach(photo => {
      const option = document.createElement("option"); option.value = photo.id; option.textContent = photo.title; select.append(option);
    });
    const setSplit = val => {
      const value = clamp(Number(val),0,100);
      compare.style.setProperty("--split",value+"%");
      slider.value = String(value);
      $("#split-value").textContent = Math.round(value)+"%";
    };
    slider.addEventListener("input",()=>setSplit(slider.value));

    // Show measurements of the actual original/full-resolution files, not the web preview.
    const refresh = () => {
      const originalSize = sourceReady[0] && before.complete && before.naturalWidth ? before : null;
      const enhancedSize = sourceReady[1] && after.complete && after.naturalWidth &&
        after.getAttribute("src") === imagePath("enhanced", selectedId)
        ? after : dimensions[String(selectedId)];
      const sizes = [originalSize, enhancedSize];
      const dims = sizes.map(img => img ? fmtDims(img) : "—");
      const counts = sizes.map(img => img ? img.naturalWidth*img.naturalHeight : 0);
      $("#dim-before").textContent = dims[0];
      $("#dim-after").textContent = dims[1];
      $("#pixels-before").textContent = formatPixels(counts[0]);
      $("#pixels-after").textContent = formatPixels(counts[1]);
      $("#ratio").textContent = counts[0] && counts[1] ? (counts[1]/counts[0]).toLocaleString("en-US",{maximumFractionDigits:2})+"×" : "—";
      views.forEach((v,i)=>{v.dim.textContent=dims[i];});
      const messages = {
        preview: "معاينة سريعة. حمّل الدقة الكاملة لتحليل التفاصيل بدقة.",
        loading: "جارٍ تحميل الدقة الكاملة… يمكنك متابعة استخدام المعاينة.",
        full: "تعرض المقارنة الآن الملفات بالدقة الكاملة.",
        error: "تعذّر تحميل الدقة الكاملة. يمكنك إعادة المحاولة."
      };
      const labels = {
        preview: "تحميل الدقة الكاملة",
        loading: "جارٍ التحميل…",
        full: "الدقة الكاملة مفعّلة",
        error: "إعادة تحميل الدقة الكاملة"
      };
      const failed = sourceFailed.map((f,i)=>f ? ["الأصلية","المعالجة"][i] : "").filter(Boolean);
      const failure = failed.length ? "تعذّر فتح الصورة " + failed.join(" و") + ". " : "";
      $("#compare-status").textContent = failure + messages[fullState];
      let detailMessage = messages[fullState];
      if (counts.every(n=>n>0)) {
        const a=sizes[0].naturalWidth/sizes[0].naturalHeight, b=sizes[1].naturalWidth/sizes[1].naturalHeight;
        if(Math.abs(a/b-1)>.01) detailMessage += " تنبيه: نسب أبعاد الصورتين مختلفة؛ قد لا تتطابق المنطقة تماماً.";
      }
      $("#detail-status").textContent = detailMessage;
      fullButtons.forEach(btn=>{
        btn.textContent=labels[fullState];
        btn.disabled=fullState==="loading" || fullState==="full";
      });
    };

    // The preview stays visible while the user-requested high-resolution PNG downloads.
    // Updating both panes preserves the selected position and zoom.
    function requestFullResolution() {
      if(fullState==="loading" || fullState==="full") return;
      const current = generation, path = imagePath("enhanced", selectedId);
      const request = new Image();
      fullRequest = request;
      fullState = "loading";
      refresh();
      request.onload = () => {
        if(current !== generation) return;
        fullRequest = null;
        after.src = path;
        views[1].img.src = path;
        fullState = "full";
        refresh();
        queueDraw();
      };
      request.onerror = () => {
        if(current !== generation) return;
        fullRequest = null;
        fullState = "error";
        refresh();
      };
      request.src = path;
    }
    function createFullButton() {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mini-btn";
      btn.textContent = "تحميل الدقة الكاملة";
      btn.addEventListener("click", requestFullResolution);
      fullButtons.push(btn);
      return btn;
    }
    const topFullButton = createFullButton();
    topFullButton.id = "compare-full-resolution";
    topFullButton.style.marginTop = "8px";
    $("#compare-status").insertAdjacentElement("afterend", topFullButton);
    const detailFullButton = createFullButton();
    detailFullButton.id = "detail-full-resolution";
    $(".detail-actions",detail).append(detailFullButton);
    fetch("assets/previews-v5/dimensions.json").then(response=>{
      if(!response.ok) throw new Error("Preview metadata unavailable");
      return response.json();
    }).then(data=>{dimensions=data;refresh();}).catch(()=>{});

    // Both detail panes display the same normalized source position and zoom.
    // Web previews are used until the full-resolution button is pressed.
    const renderViews = () => {
      drawQueued = false;
      const scale = Number(detailZoom.value)/100;
      views.forEach((v,i) => {
        if(!viewReady[i]) return;
        const w=v.view.clientWidth, h=v.view.clientHeight;
        const iw=v.img.naturalWidth, ih=v.img.naturalHeight;
        if(!w || !h || !iw || !ih) return;
        const fit=Math.min(w/iw,h/ih), sw=iw*fit*scale, sh=ih*fit*scale;
        // Center the selected normalized point, clamping movement to image boundaries.
        const x=sw<=w ? (w-sw)/2 : clamp(w/2-focusX*sw,w-sw,0);
        const y=sh<=h ? (h-sh)/2 : clamp(h/2-focusY*sh,h-sh,0);
        v.img.style.width=sw+"px";
        v.img.style.height=sh+"px";
        v.img.style.transform="translate3d("+x+"px,"+y+"px,0)";
        v.img.hidden=false;
      });
    };
    const queueDraw = () => {
      if(!drawQueued){drawQueued=true;requestAnimationFrame(renderViews);}
    };
    const setFocus = (x,y) => { focusX=clamp(x);focusY=clamp(y);queueDraw(); };
    const setLocked = val => {
      locked=val;
      detail.classList.toggle("is-locked",locked);
      detailLock.setAttribute("aria-pressed",String(locked));
      detailLock.textContent=locked ? "إلغاء التثبيت" : "تثبيت الموضع";
    };
    const setDetailZoom = val => {
      detailZoom.value=String(clamp(Number(val),100,800));
      $("#detail-zoom-value").textContent=detailZoom.value+"%";
      queueDraw();
    };
    detailZoom.addEventListener("input",()=>setDetailZoom(detailZoom.value));
    detailLock.addEventListener("click",()=>setLocked(!locked));
    $("#detail-reset").addEventListener("click",()=>{
      setLocked(false);setDetailZoom(400);setFocus(.5,.5);
    });
    views.forEach((v,i) => {
      const placeholder=$(".detail-placeholder",v.view);
      v.img.addEventListener("load",()=>{
        viewReady[i]=true;placeholder.hidden=true;queueDraw();
      });
      v.img.addEventListener("error",()=>{
        viewReady[i]=false;v.img.hidden=true;placeholder.textContent=i===0?"تعذّر تحميل الصورة الأصلية":"تعذّر تحميل الصورة المعالجة";placeholder.hidden=false;
      });
      const move = event => {
        if(locked) return;
        const r=v.view.getBoundingClientRect();
        if(!r.width || !r.height) return;
        setFocus((event.clientX-r.left)/r.width,(event.clientY-r.top)/r.height);
      };
      v.view.addEventListener("pointerdown",e=>{
        if(e.pointerType==="mouse" && e.button!==0) return;
        if(e.pointerType!=="mouse") v.view.setPointerCapture(e.pointerId);
        move(e);
      });
      v.view.addEventListener("pointermove",e=>{
        if(e.pointerType==="mouse" || v.view.hasPointerCapture(e.pointerId)) move(e);
      });
      v.view.addEventListener("keydown",e=>{
        const keys={ArrowUp:[0,-.045],ArrowDown:[0,.045],ArrowLeft:[-.045,0],ArrowRight:[.045,0],Home:[.5-focusX,.5-focusY]};
        if(!keys[e.key]) return;
        e.preventDefault();
        if(!locked) setFocus(focusX+keys[e.key][0],focusY+keys[e.key][1]);
      });
    });
    if(typeof ResizeObserver!=="undefined"){
      const observer=new ResizeObserver(queueDraw);views.forEach(v=>observer.observe(v.view));
    } else window.addEventListener("resize",queueDraw);

    source.forEach((img,i)=>{
      img.addEventListener("load",()=>{ sourceReady[i]=true;sourceFailed[i]=false;refresh(); });
      img.addEventListener("error",()=>{
        sourceReady[i]=false;sourceFailed[i]=true;
        if(i===1 && img.getAttribute("src")===imagePath("enhanced",selectedId)){
          fullState="error";
          img.src=previewPath("enhanced",selectedId);
          views[1].img.src=previewPath("enhanced",selectedId);
        }
        refresh();
      });
    });
    const changePhoto = () => {
      const id = Number(select.value);
      generation++;
      selectedId=id;
      if(fullRequest){
        fullRequest.onload=null; fullRequest.onerror=null;
        fullRequest.removeAttribute("src"); fullRequest=null;
      }
      fullState="preview";
      sourceReady.fill(false);sourceFailed.fill(false);viewReady.fill(false);
      refresh();
      setLocked(false);setFocus(.5,.5);setSplit(50);
      const urls=[imagePath("original",id),previewPath("enhanced",id)];
      // Match the same pair in the split slider and synchronized detail view.
      views.forEach((v,i)=>{
        const placeholder=$(".detail-placeholder",v.view);
        placeholder.textContent="جارٍ تحميل الصورة…";placeholder.hidden=false;v.img.hidden=true;
        source[i].src=urls[i];v.img.src=urls[i];
        // Cached (including re-selected) images may already be complete.
        if(source[i].complete && source[i].naturalWidth){sourceReady[i]=true;sourceFailed[i]=false;}
        if(v.img.complete && v.img.naturalWidth){
          viewReady[i]=true;placeholder.hidden=true;
        }
      });
      refresh();queueDraw();
    };
    select.addEventListener("change",changePhoto);
    $("#prev-photo").addEventListener("click",()=>{ select.selectedIndex = (select.selectedIndex+select.options.length-1)%select.options.length; changePhoto(); });
    $("#next-photo").addEventListener("click",()=>{ select.selectedIndex = (select.selectedIndex+1)%select.options.length; changePhoto(); });
    let dragging = false;
    const pointer = event => {
      const r = compare.getBoundingClientRect();
      if(r.width) setSplit((event.clientX - r.left)/r.width*100);
    };
    compare.addEventListener("pointerdown",e=>{ if(e.pointerType==="mouse" && e.button!==0) return; dragging=true; compare.setPointerCapture(e.pointerId); pointer(e); });
    compare.addEventListener("pointermove",e=>{ if(dragging) pointer(e); });
    compare.addEventListener("pointerup",()=>dragging=false);
    compare.addEventListener("pointercancel",()=>dragging=false);
    compare.addEventListener("lostpointercapture",()=>dragging=false);
    changePhoto();
  }

  // A/B audio: each click carries the current listening position to the other version.
  const audioSwitch = $("#audio-switch");
  if (audioSwitch) {
    const a = $("#audio-original"), b = $("#audio-enhanced");
    const buttons = $$("[data-switch-audio]",audioSwitch);
    buttons.forEach(btn=>btn.addEventListener("click",async()=>{
      const dest = btn.dataset.switchAudio === "original" ? a : b;
      const src = dest === a ? b : a;
      if (!dest.paused) return;
      const t = src.currentTime;
      src.pause();
      if(Number.isFinite(dest.duration)&&t<dest.duration) dest.currentTime = t;
      try { await dest.play(); } catch { $("#audio-switch-status").textContent = "شغّل الملف من أداة التحكم الصوتية."; }
    }));
    [a,b].forEach(el=>el.addEventListener("play",()=>{
      buttons.forEach(btn=>btn.setAttribute("aria-pressed",String((el===a?"original":"enhanced")===btn.dataset.switchAudio)));
      $("#audio-switch-status").textContent = el===a ? "يتم تشغيل التسجيل الأصلي." : "يتم تشغيل التسجيل المعالج.";
    }));
  }
})();
