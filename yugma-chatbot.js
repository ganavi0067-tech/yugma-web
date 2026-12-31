/* YUGMA voice chatbot.
   Add before </body>:  <script src="yugma-chatbot.js" defer></script>
   It answers from the text on the page. No API key or server code needed. */
(function () {
  "use strict";

  // 1. Styles
  const style = document.createElement("style");
  style.textContent = `
  #yc-open,#yc-box{position:fixed;right:16px;z-index:99999;font-family:system-ui,sans-serif}
  #yc-open{bottom:16px;padding:14px 20px;border:0;border-radius:30px;background:#14503c;color:#fff;font-size:15px;cursor:pointer}
  #yc-box{bottom:76px;width:min(360px,calc(100vw - 32px));height:min(520px,calc(100vh - 100px));display:flex;flex-direction:column;background:#faf6ee;color:#1c1c1c;border:2px solid #14503c;border-radius:14px;overflow:hidden}
  #yc-box[hidden]{display:none}
  #yc-head{display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:#14503c;color:#fff}
  #yc-head button{background:none;border:1px solid #fff;color:#fff;border-radius:6px;margin-left:6px;padding:4px 8px;cursor:pointer}
  #yc-log{flex:1;overflow-y:auto;padding:12px;font-size:14px;line-height:1.5}
  .yc-msg{white-space:pre-wrap;margin:0 0 10px;padding:9px 11px;border-radius:10px;background:#fff;max-width:90%}
  .yc-user{margin-left:auto;background:#d9eadf}
  #yc-row{display:flex;gap:6px;padding:10px;border-top:1px solid #ccc}
  #yc-input{flex:1;min-width:0;padding:8px;border:1px solid #999;border-radius:8px;font-size:16px}
  #yc-row button{border:0;border-radius:8px;background:#14503c;color:#fff;padding:0 12px;cursor:pointer}
  #yc-row #yc-mic.on{background:#b3261e}`;
  document.head.appendChild(style);

  // 2. Chat window
  const root = document.createElement("div");
  root.id = "yc-root";
  root.innerHTML = `
  <button id="yc-open" type="button">Ask YUGMA</button>
  <section id="yc-box" role="dialog" aria-label="YUGMA assistant" hidden>
    <div id="yc-head"><strong>YUGMA assistant</strong>
      <span><button id="yc-voice" type="button">Voice on</button><button id="yc-close" type="button">Close</button></span></div>
    <div id="yc-log" aria-live="polite"></div>
    <div id="yc-row">
      <input id="yc-input" placeholder="Type your question" aria-label="Your question">
      <button id="yc-mic" type="button">Speak</button>
      <button id="yc-send" type="button">Send</button>
    </div>
  </section>`;
  document.body.appendChild(root);
  const $ = (id) => document.getElementById(id);

  // 3. Read the website into chunks: one chunk per heading
  function readSite() {
    const chunks = [];
    let chunk = { title: "About", id: "", lines: [] };
    let lastBlock = null;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const el = node.parentElement;
      const text = node.textContent.replace(/\s+/g, " ").trim();
      if (!text || el.closest("#yc-root,script,style,noscript,nav")) continue;
      const heading = el.closest("h1,h2,h3,h4");
      const block = heading || el.closest("p,li,div,dt,dd,td,label,summary,button,a") || el;
      if (block === lastBlock) {
        if (heading) chunk.title += " " + text;
        else chunk.lines[chunk.lines.length - 1] += " " + text;
        continue;
      }
      lastBlock = block;
      if (heading) {
        chunks.push(chunk);
        const section = el.closest("section[id]");
        chunk = { title: text, id: section ? section.id : "", lines: [] };
      } else {
        chunk.lines.push(text);
      }
    }
    chunks.push(chunk);
    return chunks.filter((c) => c.lines.length);
  }

  // 4. Find the best answer
  const STOP = new Set("a an the is are am be to of in on for and or i we you me my our it this that what which how do does can will there any about tell please give know want yugma hackathon website".split(" "));
  const SYNONYMS = {
    when: ["date", "timeline"], where: ["venue", "campus"],
    fee: ["free", "entry"], cost: ["free", "entry"], price: ["prize", "free"],
    food: ["menu", "meal"], prize: ["pool", "award"],
    contact: ["email", "touch"], register: ["team", "registration"],
    shirt: ["tshirt", "size"], domain: ["track"], organiser: ["organizing", "committee"]
  };

  function words(text) {
    return text.toLowerCase().replace(/t[- ]shirt/g, "tshirt")
      .split(/[^a-z0-9]+/).filter(Boolean)
      .map((w) => (w.length > 3 ? w.replace(/s$/, "") : w));
  }

  function answer(question) {
    if (/^\s*(hi|hello|hey|namaste)\b[\s!.]*$/i.test(question))
      return "Hello! Ask me about dates, venue, tracks, prizes, food, T-shirts or registration.";

    let query = words(question);
    query.forEach((w) => { if (SYNONYMS[w]) query = query.concat(SYNONYMS[w]); });
    query = [...new Set(query.filter((w) => !STOP.has(w)))];

    const site = readSite();
    const count = (text) => { const set = new Set(words(text)); return query.filter((w) => set.has(w)).length; };
    const ranked = site.map((c) => ({
      c,
      score: count(c.title) * 3 + count(c.id) * 4 + count(c.lines.join(" "))
    })).sort((a, b) => b.score - a.score);

    let best = ranked[0] && ranked[0].score > 0 ? ranked[0].c : null;
    if (!query.length) best = site.find((c) => c.id === "about") || site[0];
    if (!best)
      return "I couldn't find that on this website. Try asking about dates, venue, tracks, prizes or registration, or email iseieeejnnce@gmail.com.";

    let lines = best.lines.filter((l) => count(l) > 0);
    if (lines.length < 2) lines = best.lines;
    return best.title + "\n" + lines.slice(0, 6).join("\n");
  }

  // 5. Voice output (text to speech)
  let voiceOn = true;
  const canSpeak = "speechSynthesis" in window;
  function stopSpeaking() { if (canSpeak) speechSynthesis.cancel(); }
  function speak(text) {
    if (!voiceOn || !canSpeak) return;
    stopSpeaking();
    const speech = new SpeechSynthesisUtterance(text.replace(/\n/g, ". "));
    speech.lang = "en-IN";
    speechSynthesis.speak(speech);
  }

  function addMessage(text, fromUser) {
    const p = document.createElement("p");
    p.className = "yc-msg" + (fromUser ? " yc-user" : "");
    p.textContent = text;
    $("yc-log").appendChild(p);
    $("yc-log").scrollTop = $("yc-log").scrollHeight;
  }

  function ask(question) {
    question = question.trim();
    if (!question) return;
    addMessage(question, true);
    $("yc-input").value = "";
    const reply = answer(question);
    addMessage(reply);
    speak(reply);
  }

  // 6. Voice input (speech to text)
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  if (Recognition) {
    recognition = new Recognition();
    recognition.lang = "en-IN";
    const reset = () => { $("yc-mic").classList.remove("on"); $("yc-mic").textContent = "Speak"; };
    recognition.onresult = (e) => ask(e.results[0][0].transcript);
    recognition.onend = reset;
    recognition.onerror = (e) => {
      reset();
      addMessage(e.error === "not-allowed"
        ? "Microphone is blocked. Allow it in your browser settings, then press Speak."
        : "I didn't catch that. Press Speak and try again, or type your question.");
    };
  }

  // 7. Buttons
  $("yc-open").onclick = () => {
    $("yc-box").hidden = false;
    if (!$("yc-log").children.length)
      addMessage("Hi! Ask me anything about YUGMA 2027. Type, or press Speak.");
    $("yc-input").focus();
  };
  $("yc-close").onclick = () => {
    $("yc-box").hidden = true;
    stopSpeaking();
    if (recognition) recognition.abort();
  };
  $("yc-send").onclick = () => ask($("yc-input").value);
  $("yc-input").onkeydown = (e) => { if (e.key === "Enter") ask($("yc-input").value); };
  $("yc-box").onkeydown = (e) => { if (e.key === "Escape") $("yc-close").click(); };
  $("yc-voice").onclick = () => {
    voiceOn = !voiceOn;
    $("yc-voice").textContent = voiceOn ? "Voice on" : "Voice off";
    if (!voiceOn) stopSpeaking();
  };
  $("yc-mic").onclick = () => {
    if (!recognition) {
      addMessage("This browser doesn't support voice input. Use Chrome or Edge, or type your question.");
      return;
    }
    if ($("yc-mic").classList.contains("on")) { recognition.stop(); return; }
    stopSpeaking();
    recognition.start();
    $("yc-mic").classList.add("on");
    $("yc-mic").textContent = "Stop";
  };
})();
